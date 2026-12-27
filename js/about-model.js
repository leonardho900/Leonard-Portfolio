const container = document.querySelector("#about-model");

if (container) {
    const interactive = matchMedia("(width > 45rem) and (any-hover: hover)");
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    let nearby = false;
    let loading = false;
    let portrait;
    let idle;

    function showIdle() {
        if (!idle) {
            idle = document.createElement("video");
            idle.className = "portrait-idle";
            idle.muted = true;
            idle.playsInline = true;
            idle.loop = true;
            idle.disablePictureInPicture = true;
            idle.src = container.dataset.idleSrc;
            idle.addEventListener("playing", () => idle.classList.add("playing"));
            idle.addEventListener("error", () => idle.remove());
        }
        if (!idle.isConnected) container.append(idle);
        if (idle.paused) idle.play().catch(() => idle.classList.remove("playing"));
    }

    async function updateViewer() {
        const visible = nearby && !document.hidden && motion.matches && !navigator.connection?.saveData;
        const active = interactive.matches && visible;
        if (visible && !interactive.matches && !document.documentElement.classList.contains("greeting")) {
            showIdle();
        } else if (idle?.isConnected) {
            idle.pause();
            idle.remove();
        }
        if (portrait) {
            portrait.setActive(active);
        } else if (active && !loading) {
            loading = true;
            try {
                portrait = await loadPortrait(container);
                updateViewer();
            } catch {
                // The matching still render also covers blocked modules and unavailable WebGL.
                container.classList.remove("is-live");
            }
        }
    }

    new IntersectionObserver(([entry]) => {
        nearby = entry.isIntersecting;
        updateViewer();
    }).observe(container);
    interactive.addEventListener("change", updateViewer);
    motion.addEventListener("change", updateViewer);
    navigator.connection?.addEventListener("change", updateViewer);
    window.addEventListener("greeting:end", updateViewer, { once: true });
    document.addEventListener("visibilitychange", updateViewer);
}

async function loadPortrait(element) {
    const choices = element.closest(".choices");
    const [THREE, { GLTFLoader }, data] = await Promise.all([
        import("three"),
        import("three/addons/loaders/GLTFLoader.js"),
        fetch(element.dataset.modelSrc).then(response => {
            if (!response.ok) throw new Error("Portrait unavailable");
            return response.arrayBuffer();
        })
    ]);
    // Fetch during the wave, but keep the first WebGL render off its animation frames.
    if (document.documentElement.classList.contains("greeting")) {
        await new Promise(resolve => window.addEventListener("greeting:end", resolve, { once: true }));
    }
    const { scene: model } = await new GLTFLoader().parseAsync(data, "");
    const pose = createRig(model);
    const scene = new THREE.Scene();
    scene.add(model, new THREE.HemisphereLight(0xfff5ee, 0xa4afc7, 1.65));
    function light(color, intensity, x, y, z) {
        const lamp = new THREE.DirectionalLight(color, intensity);
        lamp.position.set(x, y, z);
        scene.add(lamp);
    }
    light(0xfff3e5, 2.42, -3, 5, 4);
    light(0xcbdffd, 1.08, 4, 2, 3);
    light(0xf8ede5, 4.1, 2, 3, -4);

    const camera = new THREE.PerspectiveCamera(26.5, 1, 0.1, 10);
    camera.position.set(0, 1.19, 4.37);
    camera.lookAt(0, 0.845, 0);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = renderer.domElement;
    const target = new THREE.Vector2();
    const gaze = new THREE.Vector2();
    const head = new THREE.Vector2();
    const neck = new THREE.Vector2();
    const body = new THREE.Vector2();
    let active = false;
    let frame = 0;
    let lastFrame = 0;
    let blinkStart = -Infinity;
    let nextBlink = 0;

    function schedule() {
        if (active && !frame && !renderer.getContext().isContextLost()) {
            frame = requestAnimationFrame(draw);
        }
    }

    function draw(now) {
        frame = 0;
        const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 1 / 60;
        lastFrame = now;
        // Use elapsed time so the eyes lead the turn equally on 60 and 120 Hz displays.
        gaze.lerp(target, 1 - Math.exp(-32 * dt));
        head.lerp(target, 1 - Math.exp(-13 * dt));
        neck.lerp(target, 1 - Math.exp(-9 * dt));
        body.lerp(target, 1 - Math.exp(-5.5 * dt));
        const elapsed = now - blinkStart;
        const blink = Math.max(0, Math.min(1, elapsed / 80, (255 - elapsed) / 135));
        pose(gaze, head, neck, body, blink);
        renderer.render(scene, camera);
        if (!element.classList.contains("is-live")) element.classList.add("is-live");

        if (elapsed < 255 || body.distanceToSquared(target) + head.distanceToSquared(target) > 0.000002) {
            schedule();
        } else {
            lastFrame = 0;
        }
    }

    function aim(event) {
        if (event.pointerType === "touch") return;
        const rect = element.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
        const dx = event.clientX - rect.left - rect.width / 2;
        const dy = event.clientY - rect.top - rect.height * 0.235;
        const x = Math.tanh(dx / (rect.width * 0.55));
        // A distant choice needs a sideways glance, not a deep nod toward its label.
        const y = Math.tanh(dy / (rect.height * 0.37 + Math.abs(dx) * 1.3));
        const now = performance.now();
        if (!nextBlink) nextBlink = now + 3200;
        if (now >= nextBlink && (Math.abs(x - head.x) > 0.55 || now > nextBlink + 1300)) {
            blinkStart = now;
            nextBlink = now + 3200 + Math.random() * 1800;
        }
        target.set(x, y);
        schedule();
    }

    function center() {
        target.set(0, 0);
        schedule();
    }

    function lookAtChoice(choice) {
        if (!choice) return;
        target.set(choice.id === "work" ? -0.94 : 0.94, 0.16);
        schedule();
    }

    function onFocus(event) {
        lookAtChoice(event.target.closest(".choice"));
    }

    function syncChoice() {
        lookAtChoice(choices.querySelector(".choice:focus-visible") || choices.querySelector(".choice:hover"));
    }

    function resize() {
        const { clientWidth: width, clientHeight: height } = element;
        if (!active || !width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        schedule();
    }

    const sizes = new ResizeObserver(resize);
    canvas.addEventListener("webglcontextlost", () => {
        cancelAnimationFrame(frame);
        frame = lastFrame = 0;
        element.classList.remove("is-live");
    });
    canvas.addEventListener("webglcontextrestored", resize);
    function setActive(enable) {
        if (active === enable) return;
        active = enable;
        if (active) {
            element.append(canvas);
            resize();
            sizes.observe(element);
            syncChoice();
            choices.addEventListener("focusin", onFocus);
            choices.addEventListener("focusout", center);
            window.addEventListener("pointermove", aim, { passive: true });
            window.addEventListener("blur", center);
            window.addEventListener("scroll", center, { passive: true });
            document.documentElement.addEventListener("pointerleave", center);
        } else {
            cancelAnimationFrame(frame);
            frame = lastFrame = nextBlink = 0;
            blinkStart = -Infinity;
            for (const part of [target, gaze, head, neck, body]) part.set(0, 0);
            element.classList.remove("is-live");
            canvas.remove();
            sizes.disconnect();
            choices.removeEventListener("focusin", onFocus);
            choices.removeEventListener("focusout", center);
            window.removeEventListener("pointermove", aim);
            window.removeEventListener("blur", center);
            window.removeEventListener("scroll", center);
            document.documentElement.removeEventListener("pointerleave", center);
        }
    }
    return { setActive };
}

function createRig(model) {
    const part = name => model.getObjectByName(name);
    const head = part("Head");
    const neck = part("Neck");
    const chest = part("Chest");
    const torso = part("Torso");
    const camera = part("Camera");
    const face = part("Portrait");
    const sides = ["L", "R"].map((suffix, index) => ({
        sign: index === 0 ? 1 : -1,
        eye: part("Eye_" + suffix),
        lids: part("Lids_" + suffix).morphTargetInfluences,
        shoulder: part("Shoulder_" + suffix),
        brow: face.morphTargetDictionary["Brow_" + suffix]
    }));

    return (gaze, look, lean, body, blink) => {
        const followThrough = lean.x - body.x;
        torso.rotation.set(0.009 * body.y, 0.068 * body.x, -0.026 * body.x, "YXZ");
        chest.rotation.set(0.022 * body.y, 0.094 * body.x, -0.016 * body.x, "YXZ");
        neck.rotation.set(0.06 * lean.y, 0.106 * lean.x, 0, "YXZ");
        head.rotation.set(0.17 * look.y, 0.30 * look.x, 0.038 * look.x, "YXZ");
        camera.rotation.z = 0.038 * body.x + 0.095 * followThrough;
        face.morphTargetInfluences[face.morphTargetDictionary.Smile] = 0.36 * look.length();

        for (const { sign, eye, lids, shoulder, brow } of sides) {
            eye.rotation.set(0.084 * gaze.y, 0.14 * gaze.x + 0.037 * (gaze.x - look.x), 0, "YXZ");
            shoulder.rotation.x = -sign * 0.064 * body.x;
            shoulder.rotation.z = 0.062 * followThrough - sign * 0.032 * body.y;
            face.morphTargetInfluences[brow] = Math.max(0, 0.35 * sign * look.x - 0.43 * look.y);
            // Three intermediate lid shapes keep the lashes on the curved eyeball.
            for (let i = 0; i < lids.length; i++) {
                lids[i] = Math.max(0, 1 - Math.abs(blink * lids.length - (i + 1)));
            }
        }
    };
}
