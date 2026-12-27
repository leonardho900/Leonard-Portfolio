(() => {
    const gsap = window.gsap;
    if (!gsap) return;

    const names = document.querySelectorAll(".brand span, .work-hero h1");
    const choices = document.querySelectorAll(".choice");
    const pulling = document.documentElement.classList.contains("pulling");
    const media = gsap.matchMedia();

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
