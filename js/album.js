(() => {
    const params = new URLSearchParams(location.search);
    const albumId = params.get("album") || "japan23";
    const hero = document.querySelector("#album-hero");
    const grid = document.querySelector("#gallery-grid");
    const view = document.querySelector("#album-view");
    const controls = document.querySelector(".album-toolbar .view-switch");
    const stage = view.querySelector(".frame-stage");
    const frame = stage.querySelector("img");
    const caption = view.querySelector(".frame-caption");
    const reel = view.querySelector(".reel-stage");
    const lightbox = document.querySelector("#lightbox");
    const enlarged = new Image();
    lightbox.append(enlarged);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const page = Number(params.get("page"));
    const back = new URL("photography.html", location.href);
    const format = params.get("format");
    if (["film", "digital"].includes(format)) back.searchParams.set("format", format);
    if (Number.isSafeInteger(page) && page > 1) back.searchParams.set("page", page);
    if (params.get("view") === "list") back.searchParams.set("view", "list");
    back.hash = "album-grid";
    for (const link of document.querySelectorAll(".back-link")) link.href = back.href;

    let album;
    let active = 0;
    let previous;
    const number = index => String(index + 1).padStart(2, "0");
    const counter = () => `${number(active)} / ${String(album.images.length).padStart(2, "0")}`;
    const label = index => album.photoInfo?.[index]?.alt || `${album.title} frame ${index + 1}`;

    function centerThumbnail(button) {
        const offset = button.offsetLeft - (grid.clientWidth - button.offsetWidth) / 2;
        grid.scrollTo({ left: offset, behavior: motion.matches ? "instant" : "smooth" });
    }

    function showOriginal() {
        const src = album.images[active];
        enlarged.alt = label(active);
        lightbox.querySelector(".lightbox-count").textContent = counter();
        // Keep the fast preview until the full scan arrives, even when paging quickly.
        const thumbnail = grid.children[active].querySelector("img");
        const preview = view.dataset.mode === "viewer" ? frame : thumbnail;
        enlarged.src = preview.src;
        const full = new Image();
        full.onload = () => {
            if (lightbox.open && album.images[active] === src) enlarged.src = src;
        };
        full.src = src;
    }

    function selectFrame(index) {
        const last = active;
        active = (index + album.images.length) % album.images.length;
        if (last !== active) {
            const url = new URL(location.href);
            if (active === 0) url.searchParams.delete("frame");
            else url.searchParams.set("frame", active + 1);
            history.replaceState(history.state, "", url);
        }
        const thumb = grid.children[active];
        previous?.removeAttribute("aria-current");
        thumb.setAttribute("aria-current", "true");
        previous = thumb;
        if (view.dataset.mode === "viewer") {
            frame.alt = label(active);
            if (last !== active || !frame.getAttribute("src")) {
                window.setAlbumPreview(frame, album.images[active], null, innerWidth > 720 ? 1600 : 900);
            }
            caption.querySelector(".frame-counter").textContent = `Frame ${counter()}`;
            centerThumbnail(thumb);
        }
        if (lightbox.open) showOriginal();
    }

    function openFrame(index) {
        lightbox.showModal();
        selectFrame(index);
    }

    function switchMode(mode) {
        // Use small previews in the thumbnail strip, then upgrade only when viewing the grid.
        if (mode !== "viewer" && grid.dataset.size !== "large") {
            const size = innerWidth > 720 ? 900 : 540;
            album.images.forEach((src, index) => {
                const thumb = grid.children[index].querySelector("img");
                if (window.albumPreview(src, size) !== window.albumPreview(src, 320)) {
                    window.setAlbumPreview(thumb, src, null, size);
                }
            });
            grid.dataset.size = "large";
        }
        if (view.dataset.mode !== "viewer" && mode === "viewer") frame.removeAttribute("src");
        view.dataset.mode = mode;
        stage.hidden = caption.hidden = mode !== "viewer";
        reel.hidden = mode !== "reel";
        for (const button of controls.querySelectorAll("button")) {
            button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
        }
        if (mode === "reel" && !reel.querySelector("img")) {
            const cover = new Image();
            cover.alt = "";
            cover.className = "album-poster";
            window.setAlbumPreview(cover, album.cover);
            reel.querySelector("#album-three").prepend(cover);
            import("./three-album.js?v=7").catch(() => {
                // Keep the still cover if the preview module isn't available.
                reel.querySelector(".album-motion").hidden = true;
            });
        }
        grid.scrollLeft = 0;
        selectFrame(active);
    }

    function displayAlbum(item) {
        album = item;
        hero.parentElement.removeAttribute("aria-busy");
        if (!album?.images.length) {
            document.title = "Album Not Found | Leonard Ho";
            hero.innerHTML = "<h1>Album not found</h1><p>The album link does not match an available gallery.</p>";
            view.hidden = true;
            return;
        }

        document.title = `${album.title} | Leonard Ho`;
        hero.innerHTML = `
            <div><h1></h1><p class="album-location"></p><p class="album-description"></p></div>
            <dl>
                <div><dt>Camera</dt><dd></dd></div>
                <div><dt>Film</dt><dd></dd></div>
            </dl>`;
        hero.querySelector("h1").textContent = album.title;
        hero.querySelector(".album-location").textContent = album.meta;
        const description = hero.querySelector(".album-description");
        description.textContent = album.description;
        description.hidden = !album.description || album.description === "Film gallery.";
        const [camera, film] = hero.querySelectorAll("dd");
        camera.textContent = album.camera;
        if (album.digital) film.previousElementSibling.textContent = "Format";
        film.textContent = album.film;

        const buttons = album.images.map((src, index) => {
            const button = document.createElement("button");
            button.className = "photo-button";
            button.type = "button";
            button.dataset.index = index;
            button.setAttribute("aria-label", `View ${album.title} frame ${number(index)}`);
            const img = new Image();
            const info = album.photoInfo?.[index];
            img.alt = label(index);
            if (info?.width && info?.height) {
                img.width = info.width;
                img.height = info.height;
            }
            img.loading = index < 2 ? "eager" : "lazy";
            img.decoding = "async";
            window.setAlbumPreview(img, src, null, 320);
            const tag = document.createElement("span");
            tag.textContent = number(index);
            button.append(img, tag);
            return button;
        });
        grid.replaceChildren(...buttons);
        const portraits = album.photoInfo?.filter(photo => photo.height > photo.width).length || 0;
        stage.classList.toggle("is-portrait", portraits > buttons.length / 2);
        const single = buttons.length === 1;
        controls.hidden = single;
        grid.hidden = single;
        for (const button of document.querySelectorAll(".frame-prev, .frame-next, .lightbox-nav")) {
            button.hidden = single;
        }
        const initial = Number(params.get("frame"));
        if (Number.isInteger(initial) && initial >= 1 && initial <= buttons.length) active = initial - 1;
        switchMode("viewer");
    }

    controls.addEventListener("click", event => {
        const button = event.target.closest("[data-mode]");
        if (button) switchMode(button.dataset.mode);
    });
    grid.addEventListener("click", event => {
        const button = event.target.closest(".photo-button");
        if (!button) return;
        const index = Number(button.dataset.index);
        if (view.dataset.mode === "viewer") selectFrame(index);
        else openFrame(index);
    });

    for (const button of view.querySelectorAll(".frame-expand, .frame-open")) {
        button.addEventListener("click", () => openFrame(active));
    }
    for (const button of document.querySelectorAll(".frame-prev, .lightbox-prev")) {
        button.addEventListener("click", () => selectFrame(active - 1));
    }
    for (const button of document.querySelectorAll(".frame-next, .lightbox-next")) {
        button.addEventListener("click", () => selectFrame(active + 1));
    }
    lightbox.querySelector(".lightbox-close").addEventListener("click", () => lightbox.close());
    lightbox.addEventListener("click", event => {
        if (event.target === lightbox) lightbox.close();
    });
    lightbox.addEventListener("close", () => enlarged.removeAttribute("src"));
    document.addEventListener("keydown", event => {
        if (!album?.images.length || event.altKey || event.metaKey || event.ctrlKey) return;
        if (!lightbox.open && (view.dataset.mode !== "viewer" || stage.getBoundingClientRect().bottom <= 0)) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        selectFrame(active + (event.key === "ArrowLeft" ? -1 : 1));
        if (!lightbox.open && grid.contains(document.activeElement)) {
            grid.children[active].focus({ preventScroll: true });
        }
    });

    for (const surface of [stage, lightbox]) {
        let start;
        surface.addEventListener("touchstart", event => {
            start = event.touches.length === 1 ? event.touches[0] : null;
        }, { passive: true });
        surface.addEventListener("touchend", event => {
            if (!start || event.touches.length) return;
            const end = event.changedTouches[0];
            const dx = end.clientX - start.clientX;
            const dy = end.clientY - start.clientY;
            start = null;
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                if (event.cancelable) event.preventDefault();
                selectFrame(active + (dx > 0 ? -1 : 1));
            }
        }, { passive: false });
    }

    window.portfolioAlbumsReady.then(albums => displayAlbum(albums.find(item => item.id === albumId)));
})();
