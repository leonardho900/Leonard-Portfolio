(() => {
    const panel = document.currentScript.dataset.panel;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const key = "leonard:page-pull";
    const source = id => "assets/models/leonard-pull-" + id + ".mp4?v=1";

    // Warm the same HTTP cache the next document reads. Avoid competing with the wave.
    function warmClips() {
        if (motion.matches || navigator.connection?.saveData || document.hidden || location.hash) return;
        for (const id of ["work", "about"]) {
            fetch(source(id), { cache: "force-cache", priority: "low" })
                .then(response => response.blob()).catch(() => {});
        }
    }

    // Keep the links native. Only an ordinary same-tab choice hands over a portrait.
    if (!panel) {
        const portrait = document.querySelector(".hero-portrait");
        if (document.documentElement.classList.contains("greeting")) {
            document.addEventListener("playing", warmClips, { capture: true, once: true });
        } else {
            window.addEventListener("load", warmClips, { once: true });
        }
        document.querySelector(".choices").addEventListener("click", event => {
            const link = event.target.closest(".choice");
            if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey ||
                event.shiftKey || event.altKey || motion.matches || navigator.connection?.saveData) return;
            const { top, height } = portrait.getBoundingClientRect();
            try {
                sessionStorage.setItem(key, JSON.stringify({
                    panel: link.id, top, height, width: innerWidth, time: Date.now()
                }));
            } catch { /* Private browsing may disable storage. */ }
        });
        return;
    }

    // Only the chooser hands off a portrait. Don't request a second cross-document
    // transition when leaving Work or About for the gallery.
    const pullStyle = document.querySelector('link[href^="css/page-pull.css"]');
    const releaseStyle = () => { if (pullStyle) pullStyle.disabled = true; };
    window.addEventListener("pageshow", () => {
        if (!document.documentElement.classList.contains("pulling")) releaseStyle();
    }, { once: true });
    let origin;
    try {
        origin = JSON.parse(sessionStorage.getItem(key));
        sessionStorage.removeItem(key);
    } catch { return; }
    if (origin?.panel !== panel || Date.now() - origin.time > 15000 || !origin.height ||
        motion.matches || navigator.connection?.saveData || location.hash || document.hidden ||
        performance.getEntriesByType("navigation")[0]?.type === "back_forward") return;

    const root = document.documentElement;
    const listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true };
    const stage = document.createElement("div");
    stage.className = "pull-stage";
    stage.setAttribute("aria-hidden", "true");
    const clip = document.createElement("video");
    clip.defaultMuted = true;
    clip.muted = true;
    clip.playsInline = true;
    clip.disablePictureInPicture = true;
    clip.poster = "assets/models/leonard-portrait.webp";
    stage.append(clip);

    // One complete response avoids WebKit's extra range requests on a cold visit.
    const media = fetch(source(panel), { cache: "force-cache", signal: listeners.signal })
        .then(response => response.ok ? response.blob() : null).catch(() => null);

    const direction = panel === "work" ? -1 : 1;
    // Horizontal edge positions measured against the square render at 60 fps.
    // The handle unfolds at frame 13, moves with the grip, then folds away at 42.
    const contact = [
        .025, .0263, .0272, .0276, .0292, .0325, .0389, .0485, .0608, .0758, .093,
        .1123, .1334, .156, .18, .205, .2308, .2584, .2888, .3215, .3568, .3945
    ];
    let width, size, slide, videoFrame, clipUrl, timeout;
    root.classList.add("pulling");

    function finish() {
        if (listeners.signal.aborted) return;
        listeners.abort();
        clearTimeout(timeout);
        if (videoFrame) clip.cancelVideoFrameCallback(videoFrame);
        slide?.cancel();
        clip.pause();
        if (clipUrl) URL.revokeObjectURL(clipUrl);
        stage.remove();
        root.classList.remove("pulling");
        releaseStyle();
    }

    function progress(f) {
        const start = (width - size) / 2;
        if (f < 13) {
            const t = f / 13;
            return (start + size * contact[0]) * t * t * (3 - 2 * t);
        }
        if (f <= 42) return start + size * contact[Math.max(0, f - 21)];
        // Match the hand's release velocity, then coast to rest at the far edge.
        const t = Math.min(1, (f - 42) / 18);
        const release = start + size * contact.at(-1);
        return release + (width - release) * t * t * (3 - 2 * t) +
            size * .039 * 18 * t * (1 - t) ** 2;
    }

    // Keep the compositor animation on the same clock as the visible grip.
    function align(_, { mediaTime, expectedDisplayTime }) {
        if (listeners.signal.aborted || mediaTime > .72) return;
        const start = expectedDisplayTime - mediaTime * 1000;
        if (!clip.paused && slide.startTime !== null && Math.abs(slide.startTime - start) > 12) {
            slide.startTime = start;
        }
        videoFrame = clip.requestVideoFrameCallback(align);
    }

    async function start() {
        const sheet = document.querySelector(".page-sheet");
        width = root.clientWidth;
        if (!sheet?.animate || document.hidden || Math.abs(innerWidth - origin.width) > 32) return finish();
        size = Math.min(origin.height, width);
        clip.style.width = size + "px";
        clip.style.top = origin.top + (origin.height - size) / 2 + "px";
        document.body.prepend(stage);

        // Start just once, even if playback catches up after the fallback starts.
        function reveal(withVideo) {
            if (listeners.signal.aborted || slide) return;
            clearTimeout(timeout);
            const duration = withVideo ? 1000 : 440;
            timeout = setTimeout(finish, duration + 400);
            if (withVideo) {
                stage.classList.add("in-motion");
                const path = Array.from({ length: 61 }, (_, f) => ({
                    transform: "translate3d(" + direction * (width - progress(f)) + "px,0,0)"
                }));
                slide = sheet.animate(path, { duration, fill: "both" });
                slide.startTime = document.timeline.currentTime - clip.currentTime * 1000;
                if (clip.requestVideoFrameCallback) videoFrame = clip.requestVideoFrameCallback(align);
            } else {
                clip.pause();
                clip.removeAttribute("src");
                slide = sheet.animate([
                    { transform: "translateX(" + direction * 100 + "%)" },
                    { transform: "translateX(0)" }
                ], { duration, easing: "cubic-bezier(.3,0,.2,1)", fill: "both" });
            }
            slide.onfinish = finish;
        }

        const slideOnly = () => reveal(false);
        timeout = setTimeout(slideOnly, 1200);
        const data = await media;
        if (listeners.signal.aborted || slide) return;
        if (!data?.size) return slideOnly();
        clipUrl = URL.createObjectURL(data);
        clip.addEventListener("error", slideOnly, options);
        clip.addEventListener("playing", () => reveal(true), { ...options, once: true });
        clip.src = clipUrl;
        // iOS may not emit canplay until inline playback is explicitly requested.
        clip.play().catch(slideOnly);
    }

    // Mobile browsers fire resize while applying the page's initial viewport.
    window.addEventListener("resize", () => {
        if (width && Math.abs(innerWidth - origin.width) > 32) finish();
    }, options);
    for (const event of ["pagehide", "keydown", "click", "wheel", "touchmove"]) {
        window.addEventListener(event, finish, options);
    }
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) finish();
    }, options);
    motion.addEventListener("change", finish, options);
    document.addEventListener("readystatechange", start, { ...options, once: true });
})();
