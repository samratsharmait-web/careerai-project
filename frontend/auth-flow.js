(() => {
    // Sign-in and registration already submit through their click and Enter handlers.
    document.querySelector("form.auth-fields[novalidate]")?.addEventListener("submit", event => event.preventDefault());

    const recovery = document.querySelector(".auth-recovery");
    if (!recovery) return;

    const emailForm = document.getElementById("forgotPasswordForm");
    const codeForm = document.getElementById("resetPasswordForm");
    const email = document.getElementById("forgotEmail");
    const code = document.getElementById("resetOtp");

    function updateStage() {
        const stage = codeForm.style.display === "none" ? "email" : "code";
        if (recovery.dataset.step === stage) return;

        recovery.dataset.step = stage;
        for (const marker of recovery.querySelectorAll("[data-recovery-step]")) {
            if (marker.dataset.recoveryStep === stage) marker.setAttribute("aria-current", "step");
            else marker.removeAttribute("aria-current");
        }
        document.getElementById("auth-reset-address").textContent = stage === "code" ? email.value.trim() : "";
        (stage === "code" ? code : email).focus();
    }

    document.querySelector(".auth-request-again").addEventListener("click", () => {
        codeForm.reset();
        // Form reset clears values but browsers keep the visibility toggle state.
        for (const button of codeForm.querySelectorAll(".auth-password-toggle")) {
            const input = document.getElementById(button.getAttribute("aria-controls"));
            if (input.type === "text") togglePasswordVisibility(input.id, button);
        }
        codeForm.style.display = "none";
        emailForm.style.display = "block";
        showAuthMessage("");
    });

    new MutationObserver(updateStage).observe(codeForm, { attributes: true, attributeFilter: ["style"] });
})();
