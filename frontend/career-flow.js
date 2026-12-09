(() => {
    const menu = document.querySelector(".flow-menu");
    const links = document.getElementById("flow-links");
    const compact = matchMedia("(max-width: 820px)");

    function closeMenu() {
        menu.setAttribute("aria-expanded", "false");
    }

    menu.addEventListener("click", () => {
        menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
    });
    links.addEventListener("click", event => {
        if (event.target.closest("a")) closeMenu();
    });
    compact.addEventListener("change", closeMenu);
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
            closeMenu();
            menu.focus();
        }
    });

    // Keep the existing click handler as the single submission path.
    document.querySelector(".flow-form")?.addEventListener("submit", event => event.preventDefault());

    const output = document.getElementById("result");
    if (!output) return;

    function addScoreMeter(card) {
        const label = card.querySelector("p")?.textContent.trim();
        const value = card.querySelector("h3")?.textContent.trim();
        const match = value?.match(/^(\d+(?:\.\d+)?)\s*%$/);
        if (!label || !match || Number(match[1]) > 100) return;
        const meter = document.createElement("meter");
        meter.min = 0;
        meter.max = 100;
        meter.value = Number(match[1]);
        meter.setAttribute("aria-label", label);
        card.append(meter);
        card.classList.add("flow-score-card");
    }

    function presentReport() {
        const report = output.querySelector(":scope > .result-card");
        if (!report || report.classList.contains("flow-report")) return;
        report.classList.add("flow-report");

        const directTitle = report.querySelector(":scope > h2");
        if (directTitle?.textContent.trim() === "Career AI Analysis Result") {
            directTitle.classList.add("flow-visually-hidden");
        }

        const score = report.querySelector(":scope > .score-box");
        const sections = [...report.querySelectorAll(":scope > .result-section")];
        const sectionsByName = new Map();
        for (const section of sections) {
            const heading = section.querySelector(":scope > h4");
            if (!heading) continue;
            // The template headings include decorative symbols. Report values stay intact.
            const title = heading.textContent.trim().replace(/^[^A-Za-z0-9]+/, "");
            heading.textContent = title;
            sectionsByName.set(title.toLowerCase(), section);
        }

        report.querySelectorAll(".summary-card, .score-box").forEach(addScoreMeter);
        report.querySelectorAll(".resume-card-icon").forEach(icon => { icon.hidden = true; });

        function group(title, names, className = "") {
            const items = names.map(name => sectionsByName.get(name)).filter(Boolean);
            if (!items.length) return;

            const panel = document.createElement("section");
            panel.className = "flow-result-group " + className;
            if (title) {
                const heading = document.createElement("h2");
                heading.textContent = title;
                panel.append(heading);
            }
            const grid = document.createElement("div");
            grid.className = "flow-result-items";
            items[0].before(panel);
            grid.append(...items);
            panel.append(grid);
            return grid;
        }

        const savedTitle = report.querySelector(".report-title-box h2")?.textContent.trim();
        const careerGoal = sectionsByName.get("career goal");
        if (savedTitle && careerGoal?.querySelector("p")?.textContent.trim() === savedTitle) {
            careerGoal.hidden = true;
        } else {
            const overview = group("", ["career goal"], "flow-overview");
            if (overview && score) overview.append(score);
        }
        for (const card of report.querySelectorAll(".summary-card")) {
            if (savedTitle && card.querySelector("p")?.textContent.trim().toLowerCase() === "target career"
                && card.querySelector("h3")?.textContent.trim() === savedTitle) {
                card.hidden = true;
            }
        }

        group("Your starting point", [
            "current status", "current skills", "target deadline", "daily practise hours"
        ], "flow-context");

        group("Feasibility and skill gaps", [
            "feasibility rating", "recommended skills", "missing skills"
        ], "flow-skill-gaps");

        group("Learning roadmap", [
            "suggested roadmap with time duration", "suggested roadmap", "estimated completion time"
        ], "flow-roadmap");

        group("Future outlook", [
            "ai replacement risk", "future relevance of this career"
        ], "flow-outlook");

        const roadmap = sectionsByName.get("suggested roadmap with time duration")
            || sectionsByName.get("suggested roadmap");
        const roadmapText = roadmap?.querySelector(":scope > p");
        // Visualize explicit stages only. Keep prose and markup as supplied otherwise.
        if (roadmapText && roadmapText.childElementCount === 0) {
            const pieces = roadmapText.textContent.trim().split(/\r?\n(?=\s*(?:[-*•]|\d+[.)]|(?:week|month|phase|step)s?\s+\d+))/i);
            if (pieces.length > 1) {
                const list = document.createElement("ol");
                list.className = "flow-roadmap-steps";
                for (const piece of pieces) {
                    const step = document.createElement("li");
                    step.textContent = piece.trim();
                    list.append(step);
                }
                roadmapText.after(list);
                roadmapText.hidden = true;
            }
        }

        for (const title of ["ai advisory", "final ai advisory"]) {
            sectionsByName.get(title)?.classList.add("flow-advisory");
        }
    }

    // The existing loader supplies either the freshly generated or saved report.
    new MutationObserver(presentReport).observe(output, { childList: true });
    presentReport();
})();
