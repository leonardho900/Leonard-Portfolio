(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const arrival = performance.getEntriesByType("navigation")[0]?.type;
    const returning = arrival === "back_forward" ||
        (arrival !== "reload" && document.referrer.startsWith(location.origin + "/"));
    if (motion.matches || returning || location.hash || navigator.connection?.saveData) return;

    const root = document.documentElement;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const clip = document.createElement("video");
    clip.className = "greeting-clip";
    clip.muted = true;
    clip.playsInline = true;
    clip.disablePictureInPicture = true;
    clip.poster = "assets/models/leonard-wave.webp";
    clip.src = "assets/models/leonard-wave.mp4?v=2";
    clip.preload = "auto";
    let portrait;
    let frame = 0;
    let timer = setTimeout(finish, 1500);
    root.classList.add("greeting");

    function finish() {
        if (listeners.signal.aborted) return;
        listeners.abort();
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        root.classList.remove("greeting", "revealing", "handoff");
        root.style.removeProperty("--brand-in");
        root.style.removeProperty("--choices-in");
        clip.pause();
        clip.remove();
        window.dispatchEvent(new Event("greeting:end"));
    }

    function position() {
        const rect = portrait.getBoundingClientRect();
        const stacked = rect.width > innerWidth / 2;
        const height = Math.min(innerHeight * 0.7, innerWidth * (stacked ? 0.96 : 0.62), 660);
        const x = innerWidth / 2 - rect.x - rect.width / 2 + height * 0.045;
        const y = innerHeight / 2 - rect.y - rect.height / 2;
        clip.style.setProperty("--from-x", x + "px");
        clip.style.setProperty("--from-y", y + "px");
        clip.style.setProperty("--from-scale", height / rect.height);
    }

    function ease(time, start, end) {
        const t = Math.min(1, Math.max(0, (time - start) / (end - start)));
        return t * t * (3 - 2 * t);
    }

    // Follow the video's clock, so buffering cannot separate the wave from the reveal.
    function sync() {
        const time = clip.currentTime;
        if (time >= 0.96) {
            clip.style.setProperty("--remaining", 1 - ease(time, 0.96, 1.62));
            root.style.setProperty("--brand-in", ease(time, 1.04, 1.60));
            root.style.setProperty("--choices-in", ease(time, 1.23, 1.80));
        }
        if (time >= 1.23) root.classList.add("revealing");
        if (time >= 1.69) {
            root.classList.add("handoff");
            clip.style.opacity = 1 - ease(time, 1.69, 1.85);
        }
        frame = requestAnimationFrame(sync);
    }

    function start() {
        portrait = document.querySelector(".hero-portrait");
        if (!portrait || document.hidden) return finish();
        position();
        portrait.append(clip);
        window.addEventListener("resize", position, options);
        clip.addEventListener("playing", () => {
            clearTimeout(timer);
            timer = setTimeout(finish, 2650);
            sync();
        }, { ...options, once: true });
        clip.play().catch(finish);
    }

    clip.addEventListener("ended", finish, options);
    clip.addEventListener("error", finish, options);
    document.addEventListener("readystatechange", start, { ...options, once: true });
    document.addEventListener("visibilitychange", finish, options);
    // Wait for the completed tap so a newly revealed link cannot steal the skip.
    window.addEventListener("click", finish, { ...options, capture: true });
    window.addEventListener("keydown", finish, options);
    window.addEventListener("pagehide", finish, options);
    motion.addEventListener("change", finish, options);
})();
