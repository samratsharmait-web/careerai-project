const { parentPort, workerData } = require("node:worker_threads");
const path = require("node:path");
const yauzl = require("yauzl");

const MAX_DECOMPRESSED = 24 * 1024 * 1024;
const MAX_OUTPUT = 100 * 1024;
const MAX_PDF_PAGES = 25;

function validateDocx(buffer) {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true }, (error, zip) => {
      if (error) return reject(error);
      let expanded = 0;
      const entries = new Set();
      const fail = cause => {
        zip.close();
        reject(cause);
      };

      zip.on("error", fail);
      zip.on("end", () => {
        if (!entries.has("[Content_Types].xml") || !entries.has("word/document.xml")) {
          return fail(new Error("Not a Word document"));
        }
        resolve();
      });
      zip.on("entry", entry => {
        const name = entry.fileName;
        if (entries.has(name) || entries.size >= 256 || entry.isEncrypted() || expanded + entry.uncompressedSize > MAX_DECOMPRESSED) {
          return fail(new Error("Unsupported archive contents"));
        }
        entries.add(name);
        if (name.endsWith("/")) return zip.readEntry();
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError) return fail(streamError);
          stream.on("error", fail);
          stream.on("data", chunk => {
            expanded += chunk.length;
            if (expanded > MAX_DECOMPRESSED) stream.destroy(new Error("Archive expands beyond limit"));
          });
          stream.on("end", () => zip.readEntry());
        });
      });
      zip.readEntry();
    });
  });
}

async function readResume(buffer, format) {
  if (format === "txt") {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(text)) throw new Error("Not a text document");
    return text;
  }
  if (format === "pdf") {
    if (!buffer.subarray(0, 5).equals(Buffer.from("%PDF-")) || !buffer.subarray(-1024).includes("%%EOF")) {
      throw new Error("Not a PDF");
    }
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const pdfAssets = path.dirname(require.resolve("pdfjs-dist/package.json"));
    const task = getDocument({
      data: Uint8Array.from(buffer),
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
      standardFontDataUrl: path.join(pdfAssets, "standard_fonts").replaceAll("\\", "/") + "/",
      stopAtErrors: true
    });
    try {
      const pdf = await task.promise;
      if (pdf.numPages > MAX_PDF_PAGES) throw new Error("PDF exceeds page limit");
      let output = "";
      for (let index = 1; index <= pdf.numPages; index++) {
        const page = await pdf.getPage(index);
        const content = await page.getTextContent();
        output += content.items.map(item => item.str + (item.hasEOL ? "\n" : " ")).join("") + "\n";
        if (Buffer.byteLength(output) > MAX_OUTPUT) throw new Error("Extracted resume text exceeds limit");
        page.cleanup();
      }
      return output;
    } finally {
      await task.destroy();
    }
  }
  if (format === "docx") {
    await validateDocx(buffer);
    const result = await require("mammoth").extractRawText({ buffer }, { externalFileAccess: false });
    return result.value;
  }
  if (format === "jpg" || format === "png") {
    const { type, width, height } = require("image-size").imageSize(buffer);
    if (type !== format || !width || !height || width > 4096 || height > 4096 || width * height > 8000000) {
      throw new Error("Invalid or oversized image");
    }
    const worker = await require("tesseract.js").createWorker("eng", 1, {
      langPath: __dirname,
      gzip: false,
      cacheMethod: "none"
    });
    try {
      const result = await worker.recognize(buffer);
      return result.data.text;
    } finally {
      await worker.terminate();
    }
  }
  throw new Error("Unsupported resume format");
}

readResume(Buffer.from(workerData.buffer), workerData.format)
  .then(text => {
    if (Buffer.byteLength(text) > MAX_OUTPUT) throw new Error("Extracted resume text exceeds limit");
    parentPort.postMessage({ success: true, text });
  })
  .catch(() => parentPort.postMessage({ success: false }));
