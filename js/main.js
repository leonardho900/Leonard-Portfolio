(function () {
    const navToggle = document.querySelector(".nav-toggle");
    const siteNav = document.querySelector("#site-nav");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

    if (navToggle && siteNav) {
        const header = navToggle.closest(".site-header");
        const setOpen = (open) => {
            siteNav.classList.toggle("is-open", open);
            navToggle.setAttribute("aria-expanded", String(open));
            navToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
        };
        header.classList.add("nav-ready");
        navToggle.addEventListener("click", () => setOpen(!siteNav.classList.contains("is-open")));
        siteNav.addEventListener("click", () => setOpen(false));
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
                setOpen(false);
                navToggle.focus();
            }
        });
        const closeOutside = (event) => {
            if (!header.contains(event.target)) setOpen(false);
        };
        document.addEventListener("click", closeOutside);
        document.addEventListener("focusin", closeOutside);
        matchMedia("(max-width: 43rem)").addEventListener("change", () => setOpen(false));
    }

    const albumGrid = document.querySelector("#album-grid");
    const albumPagination = document.querySelector("#album-pagination");
    const albumsPerPage = 6;
    const template = document.querySelector("#album-template");
    const params = new URLSearchParams(location.search);
    const desiredPage = Number(params.get("page"));
    const views = document.querySelectorAll(".view-switch [data-view]");
    const formats = document.querySelector("#album-formats");
    let format = ["digital", "film"].includes(params.get("format")) ? params.get("format") : "all";
    const getAlbums = () => (window.portfolioAlbums || []).filter(album =>
        format === "all" || (album.digital ? "digital" : "film") === format);
    let albumView = params.get("view") === "list" ? "list" : "grid";
    let currentAlbumPage = Number.isSafeInteger(desiredPage) && desiredPage > 0 ? desiredPage : 1;
    const albumUrl = (id, page = 1, frame = 1) => {
        const params = new URLSearchParams({ album: id });
        if (format !== "all") params.set("format", format);
        if (page > 1) params.set("page", page);
        if (albumView === "list") params.set("view", "list");
        if (frame > 1) params.set("frame", frame);
        return "album.html?" + params;
    };

    const renderAlbumGrid = () => {
        const albums = getAlbums();
        if (!albumGrid) {
            return;
        }

        const totalPages = Math.max(1, Math.ceil(albums.length / albumsPerPage));
        currentAlbumPage = Math.min(currentAlbumPage, totalPages);
        const start = (currentAlbumPage - 1) * albumsPerPage;
        const visibleAlbums = albums.slice(start, start + albumsPerPage);

        const frameTotal = albums.reduce((sum, album) => sum + album.images.length, 0);
        const count = document.querySelector("#archive-count");
        count.textContent = `${albums.length} ${albums.length === 1 ? "album" : "albums"} / ${frameTotal} ${frameTotal === 1 ? "frame" : "frames"}`;
        for (const view of views) {
            view.setAttribute("aria-pressed", String(view.dataset.view === albumView));
        }
        albumGrid.classList.toggle("is-list", albumView === "list");

        const cards = visibleAlbums.map((album, index) => {
            const card = template.content.firstElementChild.cloneNode(true);
            card.href = albumUrl(album.id, currentAlbumPage);
            const img = card.querySelector("img");
            img.loading = index < 2 ? "eager" : "lazy";
            img.fetchPriority = index === 0 ? "high" : "auto";
            const lead = albumView === "grid" && index % 3 === 0;
            const size = lead && innerWidth > 720 ? 1600 : albumView === "list" ? 320 : 900;
            window.setAlbumPreview(img, album.cover, null, size);
            card.querySelector("h2").textContent = album.title;
            card.querySelector(".album-count").textContent = `${album.images.length} ${album.images.length === 1 ? "frame" : "frames"}`;
            card.querySelector(".album-meta").textContent = album.digital ? album.camera : album.meta;
            return card;
        });
        albumGrid.replaceChildren(...cards);
        albumGrid.removeAttribute("aria-busy");

        if (!albumPagination) {
            return;
        }

        albumPagination.innerHTML = totalPages > 1
            ? Array.from({ length: totalPages }, (_, index) => {
                const page = index + 1;
                return `
                    <button class="album-page-button" type="button" data-page="${page}" aria-label="Show album page ${page}" ${page === currentAlbumPage ? 'aria-current="page"' : ""}>
                        ${page}
                    </button>
                `;
            }).join("")
            : "";
    };

    if (albumGrid) {
        // Keep the initial layout stable until the year-sorted list is ready.
        window.portfolioAlbumsReady.then(albums => {
            const mixed = albums.some(a => a.digital) && albums.some(a => !a.digital);
            if (!mixed) format = "all";
            formats.hidden = !mixed;
            for (const button of formats.querySelectorAll("button")) {
                button.setAttribute("aria-pressed", String(button.dataset.format === format));
            }
            renderAlbumGrid();
            rebuildFrames();
        });
        formats.addEventListener("click", event => {
            const button = event.target.closest("[data-format]");
            if (!button || button.dataset.format === format) return;
            format = button.dataset.format;
            for (const item of formats.querySelectorAll("button")) {
                item.setAttribute("aria-pressed", String(button === item));
            }
            currentAlbumPage = 1;
            const url = new URL(location.href);
            url.searchParams.delete("page");
            if (format === "all") url.searchParams.delete("format");
            else url.searchParams.set("format", format);
            history.replaceState(null, "", url);
            renderAlbumGrid();
            rebuildFrames();
        });
        for (const button of views) {
            button.addEventListener("click", () => {
                if (button.dataset.view === albumView || albumGrid.hasAttribute("aria-busy")) return;
                albumView = button.dataset.view;
                const url = new URL(location.href);
                if (albumView === "list") url.searchParams.set("view", albumView);
                else url.searchParams.delete("view");
                history.replaceState(null, "", url);
                renderAlbumGrid();
                if (frames.length) {
                    const { album, page, number } = frames[currentFrameIndex];
                    surpriseAlbumLink.href = albumUrl(album.id, page, number);
                }
            });
        }
    }

    albumPagination?.addEventListener("click", (event) => {
        const button = event.target.closest(".album-page-button");
        if (!button) {
            return;
        }
        currentAlbumPage = Number(button.dataset.page) || 1;
        const url = new URL(location.href);
        if (currentAlbumPage === 1) url.searchParams.delete("page");
        else url.searchParams.set("page", currentAlbumPage);
        url.hash = "album-grid";
        history.replaceState(null, "", url);
        renderAlbumGrid();
        const firstCard = albumGrid.querySelector(".album-card");
        if (firstCard) {
            firstCard.focus({ preventScroll: true });
            albumGrid.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
        }
    });

    const shuffleButton = document.querySelector("#shuffle-frame");
    const surpriseImage = document.querySelector("#surprise-image");
    const surpriseCaption = document.querySelector("#surprise-caption");
    const surpriseAlbumLink = document.querySelector("#surprise-album-link");
    let frames = [];
    let currentFrameIndex = 0;
    let nextFrameIndex = 0;
    let nextFrame = null;

    const frameIndex = (index) => (index + frames.length) % frames.length;

    const randomFrameIndex = () => {
        if (frames.length < 2) {
            return 0;
        }
        return (currentFrameIndex + 1 + Math.floor(Math.random() * (frames.length - 1))) % frames.length;
    };

    const preloadFrame = (index, retries = 2) => {
        const safeIndex = frameIndex(index);
        const frame = frames[safeIndex];
        const image = new Image();
        image.decoding = "async";

        nextFrameIndex = safeIndex;
        nextFrame = { image };

        shuffleButton.disabled = true;
        image.onload = () => {
            if (nextFrame?.image === image) shuffleButton.disabled = false;
        };
        window.setAlbumPreview(image, frame.src, () => {
            if (nextFrame?.image !== image) return;
            if (retries) preloadFrame(randomFrameIndex(), retries - 1);
            else {
                nextFrame = null;
                shuffleButton.disabled = false;
            }
        });
    };

    const showSurpriseFrame = (index, preloadedImage) => {
        if (!frames.length || !surpriseImage || !surpriseCaption || !surpriseAlbumLink) {
            return;
        }

        const safeIndex = frameIndex(index);
        const frame = frames[safeIndex];
        currentFrameIndex = safeIndex;
        if (preloadedImage) {
            surpriseImage.onerror = null;
            surpriseImage.src = preloadedImage.src;
        } else {
            window.setAlbumPreview(surpriseImage, frame.src);
        }
        surpriseImage.alt = frame.label;
        surpriseCaption.textContent = frame.label;
        surpriseAlbumLink.href = albumUrl(frame.album.id, frame.page, frame.number);
    };

    const rebuildFrames = () => {
        frames = getAlbums().flatMap((album, albumIndex) =>
            album.images.map((src, index) => ({
                album,
                page: Math.floor(albumIndex / albumsPerPage) + 1,
                src,
                number: index + 1,
                label: `${album.title} / frame ${index + 1}`,
            }))
        );
        nextFrame = null;
        if (shuffleButton && frames.length) {
            shuffleButton.hidden = frames.length < 2;
            showSurpriseFrame(Math.floor(Math.random() * frames.length));
            if (frames.length > 1) preloadFrame(randomFrameIndex());
        }
    };

    if (shuffleButton) {
        shuffleButton.addEventListener("click", () => {
            if (shuffleButton.disabled) return;
            if (!nextFrame) {
                preloadFrame(randomFrameIndex());
                return;
            }

            showSurpriseFrame(nextFrameIndex, nextFrame.image);
            if (!reducedMotion.matches) surpriseImage.animate(
                [
                    { opacity: 0.35 },
                    { opacity: 1 },
                ],
                { duration: 220, easing: "ease-out" }
            );
            preloadFrame(randomFrameIndex());
        });
    }
})();
