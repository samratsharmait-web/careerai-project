(() => {
    const fileInput = document.getElementById("resumeFileInput");
    if (fileInput) {
        const clear = document.querySelector(".resume-remove");
        const error = document.getElementById("resume-file-error");
        const analyze = document.getElementById("resumeAnalyzeBtn");
        const status = document.getElementById("resume-submit-status");

        function checkFile() {
            const file = fileInput.files[0];
            const valid = !file || /\.(pdf|docx|txt|png|jpe?g)$/i.test(file.name);
            clear.hidden = !file;
            error.hidden = valid;
            error.textContent = valid ? "" : "Choose a PDF, DOCX, TXT, PNG, JPG, or JPEG file, or clear the selection and paste text.";
            fileInput.setAttribute("aria-invalid", String(!valid));
            return valid;
        }

        fileInput.addEventListener("change", checkFile);
        clear.addEventListener("click", () => {
            fileInput.value = "";
            checkFile();
            fileInput.focus();
        });
        analyze.addEventListener("click", event => {
            if (checkFile()) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            fileInput.focus();
        }, { capture: true });
        new MutationObserver(() => {
            status.textContent = analyze.disabled ? "Preparing your report…" : "";
        }).observe(analyze, { attributes: true, attributeFilter: ["disabled"] });
        checkFile();
    }

    const output = document.getElementById("resumeFullResult");
    if (!output) return;

    function presentResumeReport() {
        const report = output.querySelector(":scope > .result-card");
        if (!report) {
            const loading = output.querySelector(":scope > .loading-box");
            if (loading) loading.setAttribute("role", "status");
            if (!loading && output.textContent.trim() && !output.querySelector(".resume-report-message")) {
                const message = document.createElement("div");
                message.className = "flow-panel resume-report-message";
                message.setAttribute("role", "status");
                message.append(...output.childNodes);
                const back = document.createElement("a");
                back.className = "flow-back";
                back.href = "resume.html";
                back.textContent = "Return to resume analyzer";
                message.append(back);
                output.append(message);
            }
            return;
        }
        if (report.classList.contains("flow-report")) return;
        report.classList.add("flow-report");

        const heading = report.querySelector(":scope > h2");
        if (heading?.textContent.trim() === "Career Analysis From Resume") {
            heading.classList.add("flow-visually-hidden");
        }
        for (const card of report.querySelectorAll(".summary-card")) {
            const label = card.querySelector("p")?.textContent.trim();
            const match = card.querySelector("h3")?.textContent.trim().match(/^(\d+(?:\.\d+)?)\s*(%|\/\s*10)$/);
            card.querySelector(".resume-card-icon")?.setAttribute("hidden", "");
            if (!label || !match) continue;
            const max = match[2] === "%" ? 100 : 10;
            const value = Number(match[1]);
            if (value > max) continue;
            const meter = document.createElement("meter");
            meter.min = 0;
            meter.max = max;
            meter.value = value;
            meter.setAttribute("aria-label", label);
            card.classList.add("flow-score-card");
            card.append(meter);
        }

        const fields = new Map();
        for (const section of report.querySelectorAll(":scope > .result-section")) {
            const title = section.querySelector(":scope > h4");
            if (!title) continue;
            title.textContent = title.textContent.trim().replace(/^[^A-Za-z0-9]+/, "");
            fields.set(title.textContent.toLowerCase(), section);
        }

        function group(title, keys, className) {
            const items = keys.map(key => fields.get(key)).filter(Boolean);
            if (!items.length) return;
            const panel = document.createElement("section");
            panel.className = "flow-result-group " + className;
            if (title) {
                const label = document.createElement("h2");
                label.textContent = title;
                panel.append(label);
            }
            const grid = document.createElement("div");
            grid.className = "flow-result-items";
            items[0].before(panel);
            grid.append(...items);
            panel.append(grid);
            return panel;
        }

        const overview = group("", ["career goal", "extracted current status"], "flow-overview");
        const scores = report.querySelector(":scope > .report-summary-grid");
        if (overview && scores) scores.before(overview);
        group("Skills and feasibility", [
            "extracted skills from resume", "missing skills", "recommended skills", "feasibility rating"
        ], "resume-skill-group");
        group("Learning roadmap", [
            "suggested roadmap with time duration", "estimated completion time"
        ], "flow-roadmap");
        group("Future outlook", [
            "ai replacement risk", "future relevance of this career"
        ], "flow-outlook");
        fields.get("resume improvement suggestions")?.classList.add("flow-advisory");
        fields.get("ai advisory")?.classList.add("resume-advisory");
    }

    new MutationObserver(presentResumeReport).observe(output, { childList: true });
    presentResumeReport();
})();
