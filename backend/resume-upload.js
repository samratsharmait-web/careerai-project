const multer = require("multer");
const { Worker } = require("node:worker_threads");
const path = require("node:path");

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_BYTES = 100 * 1024;
const formats = new Map([
  [".pdf", "pdf"], [".docx", "docx"], [".txt", "txt"],
  [".png", "png"], [".jpg", "jpg"], [".jpeg", "jpg"]
]);
const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 4, fieldSize: MAX_TEXT_BYTES, parts: 6 },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!formats.has(extension)) return callback(new Error("Unsupported resume file type."));
    file.resumeFormat = formats.get(extension);
    callback(null, true);
  }
}).single("resumeFile");

let activeUploads = 0;
function receiveResume(req, res, next) {
  if (activeUploads >= 3) {
    return res.status(503).json({ success: false, message: "Resume analysis is busy. Try again shortly." });
  }
  activeUploads++;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    activeUploads--;
  };
  res.once("finish", release);
  res.once("close", release);
  uploader(req, res, error => {
    if (!error) return next();
    const size = error.code === "LIMIT_FILE_SIZE";
    const message = size ? "Upload a resume of 8 MB or less." : error.message === "Unsupported resume file type."
      ? "Unsupported file type. Upload PDF, DOCX, TXT, PNG, JPG, or JPEG."
      : "Invalid resume upload. Submit one supported file or paste resume text.";
    res.status(size ? 413 : 400).json({ success: false, message });
  });
}

async function parseResume(file, res) {
  const worker = new Worker(path.join(__dirname, "resume-parser-worker.js"), {
    workerData: { buffer: file.buffer, format: file.resumeFormat },
    resourceLimits: { maxOldGenerationSizeMb: 128, maxYoungGenerationSizeMb: 24, stackSizeMb: 4 }
  });

  let timer;
  let disconnect;
  try {
    return await new Promise((resolve, reject) => {
      disconnect = () => reject(new Error("Resume upload disconnected"));
      res.once("close", disconnect);
      if (res.destroyed) return disconnect();
      timer = setTimeout(() => reject(new Error("Resume parsing timed out")), 20000);
      worker.once("error", reject);
      worker.once("exit", code => reject(new Error("Resume parser exited with code " + code)));
      worker.once("message", result => {
        if (result.success) resolve(result.text);
        else reject(new Error("Resume could not be parsed"));
      });
    });
  } finally {
    clearTimeout(timer);
    if (disconnect) res.off("close", disconnect);
    await worker.terminate();
  }
}

module.exports = { receiveResume, parseResume, MAX_TEXT_BYTES };
