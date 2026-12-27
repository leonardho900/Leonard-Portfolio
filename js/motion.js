(() => {
    const gsap = window.gsap;
    if (!gsap) return;

    const names = document.querySelectorAll(".brand span, .work-hero h1");
    const choices = document.querySelectorAll(".choice");
    const pulling = document.documentElement.classList.contains("pulling");
    const media = gsap.matchMedia();

    // Stagger only the items entering together, never the entire album.
    if ("IntersectionObserver" in window) media.add("(prefers-reduced-motion: no-preference)", () => {
        let seen = new WeakSet();
        const events = new AbortController();
        const running = new Set();
        const grid = document.querySelector("#album-grid, #gallery-grid");
        const viewer = document.querySelector("#album-view");
        function animate(target, delay) {
            if (!target.isConnected || target.contains(document.activeElement)) return;
            const parts = target.matches(".photo-button, .is-list .album-card")
                ? [target] : Array.from(target.children).filter(el => !el.hidden);
            if (!parts.length) return;
            const tween = gsap.from(parts, {
                opacity: (_, el) => el.matches(".contact-sheet, .project-stage, .film-pair > *, .photo-button") ? .18 : .84,
                y: 18, duration: .55, ease: "power2.out", stagger: .09, delay,
                clearProps: "opacity,transform", overwrite: "auto",
                onComplete: () => running.delete(tween)
            });
            running.add(tween);
        }
        const reveal = new IntersectionObserver(entries => {
            let order = 0;
            for (const { target, isIntersecting } of entries) {
                if (!isIntersecting || !target.isConnected) continue;
                reveal.unobserve(target);
                if (seen.has(target) || target.contains(document.activeElement)) continue;
                seen.add(target);
                const delay = Math.min(order++, 4) * .065;
                const photo = target.querySelector(".contact-sheet img, .photo-button img");
                if (photo && !photo.complete) {
                    const batch = seen;
                    photo.addEventListener("load", () => {
                        if (batch === seen) animate(target, delay);
                    }, { once: true, signal: events.signal });
                } else {
                    animate(target, delay);
                }
            }
        }, { rootMargin: "0px 0px 36px 0px" });

        for (const section of document.querySelectorAll("[data-reveal]")) reveal.observe(section);
        const watchGrid = () => {
            if (viewer?.dataset.mode === "viewer") return;
            for (const item of grid.children) {
                if (item.matches(".album-card, .photo-button") && !seen.has(item)) reveal.observe(item);
            }
        };
        const updates = new MutationObserver(changes => {
            for (const change of changes) {
                if (change.type === "attributes") {
                    // The same buttons move from the thumbnail strip into the full gallery.
                    seen = new WeakSet();
                    for (const item of grid.children) reveal.unobserve(item);
                    for (const tween of running) tween.progress(1);
                }
                for (const node of change.removedNodes) if (node.nodeType === 1) reveal.unobserve(node);
            }
            watchGrid();
        });
        if (grid) {
            watchGrid();
            updates.observe(grid, { childList: true });
            if (viewer) updates.observe(viewer, { attributeFilter: ["data-mode"] });
        }
        return () => {
            events.abort();
            updates.disconnect();
            reveal.disconnect();
            for (const tween of running) tween.progress(1).kill();
            running.clear();
        };
    });

    media.add("(prefers-reduced-motion: no-preference)", () => {
        const abort = new AbortController();
        const { signal } = abort;
        const restoreNames = [];
        for (const name of names) {
            const text = name.textContent;
            const letters = Array.from(text, (c) => {
                const span = document.createElement("span");
                span.textContent = c === " " ? "\u00a0" : c;
                span.setAttribute("aria-hidden", "true");
                return span;
            });
            name.classList.add("animated-name");
            name.replaceChildren(...letters);
            const isTitle = name.tagName === "H1";
            const target = isTitle ? name : name.parentElement;
            const wave = () => gsap.fromTo(letters, { y: 0 }, {
                y: isTitle ? -9 : -4, duration: 0.17, stagger: { each: 0.032, repeat: 1, yoyo: true },
                ease: "sine.inOut", overwrite: true, clearProps: "transform",
            });
            target.addEventListener("pointerenter", wave, { signal });
            if (!pulling && matchMedia("(pointer: coarse)").matches) wave();
            restoreNames.push(() => {
                gsap.killTweensOf(letters);
                name.textContent = text;
                name.classList.remove("animated-name");
            });
        }

        const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
        if (!pulling && !location.hash && !document.documentElement.classList.contains("greeting")) {
            intro.from(choices.length ? choices : "[data-intro]", {
                y: 16, opacity: 0.55, duration: 0.58, stagger: 0.08, clearProps: "transform,opacity",
            });
        }

        for (const choice of choices) {
            const object = choice.querySelector(".object");
            const arrow = choice.querySelector("svg");
            const react = (active) => {
                gsap.to(object, { y: active ? -9 : 0, duration: 0.36, ease: "power2.out", overwrite: true });
                gsap.to(arrow, { x: active ? 4 : 0, y: active ? -4 : 0, duration: 0.25, overwrite: true });
            };
            const enter = () => react(true);
            const leave = () => react(false);
            choice.addEventListener("pointerenter", enter, { signal });
            choice.addEventListener("pointerleave", leave, { signal });
            choice.addEventListener("focus", enter, { signal });
            choice.addEventListener("blur", leave, { signal });
        }

        return () => {
            abort.abort();
            for (const restore of restoreNames) restore();
            gsap.killTweensOf(".object, .choice svg");
            for (const el of document.querySelectorAll(".object, .choice svg")) {
                el.style.removeProperty("transform");
            }
        };
    });
})();
