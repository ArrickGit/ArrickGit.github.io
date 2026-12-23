"use strict";

/* Dialogs that fly out of whatever opened them and shrink back into it when they close. */
const Popup = (() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
    const SPRING = "cubic-bezier(0.34, 1.35, 0.64, 1)"; // a small overshoot, to match the bouncy street
    const origins = new WeakMap();
    const leaving = new WeakSet();

    // Where the dialog would sit if it were squeezed down to the size of its trigger
    const squeezed = (dialog, rect) => {
        if (calm.matches) return "none";
        if (!rect) return "translateY(3rem) scale(0.92)";
        const w = innerWidth / 2, h = innerHeight / 2;
        const s = Math.min(0.9, Math.max(0.15, rect.width / Math.max(dialog.offsetWidth, 1)));
        return `translate(${rect.left + rect.width / 2 - w}px, ${rect.top + rect.height / 2 - h}px) scale(${s})`;
    };

    const open = (dialog, rect) => {
        if (dialog.open && !leaving.has(dialog)) return;
        leaving.delete(dialog);
        if (!dialog.open) dialog.showModal();
        for (const a of dialog.getAnimations()) a.cancel();
        dialog.scrollTop = 0;
        origins.set(dialog, rect);
        dialog.animate([{ transform: squeezed(dialog, rect), opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: "none", opacity: 1 }], { duration: calm.matches ? 150 : 420, easing: calm.matches ? "ease" : SPRING });
        dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: OUT, pseudoElement: "::backdrop" });
    };

    const close = (dialog) => {
        if (!dialog.open || leaving.has(dialog)) return;
        leaving.add(dialog);
        // Start from wherever the opening animation has got to, so closing early never jumps.
        const now = getComputedStyle(dialog);
        const from = { transform: now.transform, opacity: now.opacity };
        const options = { duration: calm.matches ? 120 : 220, easing: OUT, fill: "forwards" };
        for (const a of dialog.getAnimations()) a.cancel();
        const fade = dialog.animate([{ opacity: 1 }, { opacity: 0 }], { ...options, pseudoElement: "::backdrop" });
        const shrink = dialog.animate([from, { transform: squeezed(dialog, origins.get(dialog)), opacity: 0 }], options);
        shrink.finished.then(() => {
            if (!leaving.has(dialog)) return;
            dialog.close();
            leaving.delete(dialog);
            shrink.cancel(); fade.cancel();
        }, () => {}); // cancelled because it was opened again
    };

    const wire = (dialog) => {
        dialog.addEventListener("cancel", (e) => { if (e.target === dialog) { e.preventDefault(); close(dialog); } });
        dialog.addEventListener("click", (e) => { if (e.target === dialog || e.target.closest("[data-close]")) close(dialog); });
        dialog.addEventListener("close", () => leaving.delete(dialog));
    };

    /* "See a screenshot", "Play it here" and so on. Without JavaScript these are ordinary <details>. */
    const pop = document.getElementById("pop");
    const body = document.getElementById("pop-body");
    let source = null;
    const putBack = () => { if (source) { source.append(...body.childNodes); source = null; } };
    wire(pop);
    pop.addEventListener("close", () => { const from = source; putBack(); from?.querySelector("summary")?.focus({ preventScroll: true }); });

    for (const summary of document.querySelectorAll("details > summary")) {
        summary.setAttribute("aria-haspopup", "dialog");
        summary.addEventListener("click", (e) => {
            e.preventDefault();
            putBack();
            source = summary.parentElement;
            body.append(...[...source.childNodes].filter((n) => n !== summary));
            pop.classList.toggle("shot", body.querySelector(":scope > img") !== null);
            pop.setAttribute("aria-label", summary.textContent);
            for (const img of body.querySelectorAll("img")) img.loading = "eager";
            open(pop, summary.getBoundingClientRect());
        });
    }
    // Links inside a pop-up lead to another project: the street swaps rooms, the page scrolls.
    pop.addEventListener("click", (e) => {
        const link = e.target.closest('a[href^="#"]');
        if (!link) return;
        e.preventDefault();
        const id = link.hash.slice(1);
        pop.close();
        if (document.dispatchEvent(new CustomEvent("visit", { detail: id, cancelable: true }))) document.getElementById(id).scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
    });

    /* The one-page summary. arrickgit.github.io/#summary opens it directly, so the link can be shared. */
    const summary = document.getElementById("summary");
    const showSummary = (rect) => { open(summary, rect); history.replaceState(null, "", "#summary"); };
    wire(summary);
    summary.addEventListener("close", () => history.replaceState(null, "", location.pathname + location.search));
    for (const link of document.querySelectorAll('a[href="#summary"]')) link.addEventListener("click", (e) => { e.preventDefault(); showSummary(link.getBoundingClientRect()); });
    summary.addEventListener("click", (e) => {
        const link = e.target.closest('a[href^="#"]');
        if (!link) return;
        e.preventDefault();
        summary.close();
        document.getElementById(link.hash.slice(1)).scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
    });
    document.getElementById("save-pdf").addEventListener("click", () => print());
    if (location.hash === "#summary") showSummary();
    addEventListener("hashchange", () => { if (location.hash === "#summary") showSummary(); });

    return { open, close, wire };
})();

/* GitHub Pages stamps the page with the time of the latest push, so this date keeps itself current. */
{
    const updated = document.getElementById("updated");
    updated.textContent = `Last updated ${new Date(document.lastModified).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })}.`;
    updated.hidden = false;
}
