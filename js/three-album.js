const container = document.querySelector("#album-three");
const control = document.querySelector(".album-motion");
const albumId = new URLSearchParams(location.search).get("album") || "japan23";
const albums = await window.portfolioAlbumsReady;
const album = albums.find((item) => item.id === albumId);

if (container && album?.images.length > 1) {
    try {
        const THREE = await import("three");
        initPreview(THREE, album);
    } catch {
        // Keep the album cover when Three.js or WebGL is unavailable.
        control.hidden = true;
    }
}

function initPreview(THREE, album) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0, 0.6, 9);
    camera.lookAt(0, 0, 0);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    container.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);
    const shortReel = album.images.length < 4;
    const prints = [];
    const state = window.albumThreeState = { frames: 0, rotationY: 0 };
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let paused = preference.matches;
    let frameId = 0;
    let lastTime = 0;
    let loaded = 0;

    const paint = () => {
        group.rotation.y = state.rotationY;
        // Two or three outward-facing photos can all turn edge-on at once.
        if (shortReel) {
            for (const print of prints) print.rotation.y = -state.rotationY;
        }
        renderer.render(scene, camera);
        state.frames++;
    };
    const animate = (now) => {
        state.rotationY += Math.min(now - lastTime, 50) * 0.00024;
        lastTime = now;
        paint();
        frameId = requestAnimationFrame(animate);
    };
    const updatePlayback = () => {
        const label = paused ? "Play album preview" : "Pause album preview";
        control.setAttribute("aria-label", label);
        control.title = label;
        control.classList.toggle("paused", paused);
        cancelAnimationFrame(frameId);
        if (loaded && visible && !paused && !document.hidden && !document.querySelector("dialog[open]")) {
            lastTime = performance.now();
            frameId = requestAnimationFrame(animate);
        }
    };
    const resize = () => {
        const { clientWidth: width, clientHeight: height } = container;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        group.scale.setScalar(Math.min(1, camera.aspect / 1.6));
        paint();
    };

    const images = album.images.slice(0, 7);
    // Only show outward-facing prints. The far side of the reel should stay clear.
    const paper = new THREE.MeshBasicMaterial({ color: 0xe2e1dc });
    const plane = new THREE.PlaneGeometry(1, 1);
    images.forEach((src, index) => {
        const angle = (index / images.length) * Math.PI * 2;
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => {
            const texture = new THREE.Texture(image);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.needsUpdate = true;
            const ratio = texture.image.width / texture.image.height;
            const w = Math.min(2.35, 1.95 * ratio);
            const h = w / ratio;
            const holder = new THREE.Group();
            holder.position.set(Math.sin(angle) * 3.1, Math.sin(angle * 2) * 0.32, Math.cos(angle) * 3.1);
            holder.rotation.y = shortReel ? -state.rotationY : angle;
            holder.rotation.z = Math.sin(angle) * 0.08;
            const print = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: texture }));
            print.scale.set(w, h, 1);
            const backing = new THREE.Mesh(plane, paper);
            backing.position.z = -0.01;
            backing.scale.set(w + 0.16, h + 0.16, 1);
            holder.add(backing, print);
            prints.push(holder);
            group.add(holder);
            loaded++;
            container.classList.add("has-frames");
            control.hidden = false;
            paint();
            updatePlayback();
        };
        window.setAlbumPreview(image, src);
    });

    control.addEventListener("click", () => {
        paused = !paused;
        updatePlayback();
    });
    preference.addEventListener("change", () => {
        paused = preference.matches;
        updatePlayback();
    });
    document.addEventListener("visibilitychange", updatePlayback);
    new MutationObserver(updatePlayback).observe(document.querySelector("#lightbox"), { attributeFilter: ["open"] });
    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        updatePlayback();
    }).observe(container);
    resize();
}
