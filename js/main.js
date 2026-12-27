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
    let albumView = params.get("view") === "list" ? "list" : "grid";
    let currentAlbumPage = Number.isSafeInteger(desiredPage) && desiredPage > 0 ? desiredPage : 1;
    const albumUrl = (id, page = 1, frame = 1) => {
        const params = new URLSearchParams({ album: id });
        if (page > 1) params.set("page", page);
        if (albumView === "list") params.set("view", "list");
        if (frame > 1) params.set("frame", frame);
        return "album.html?" + params;
    };

    const renderAlbumGrid = () => {
        const albums = window.portfolioAlbums || [];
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
            card.setAttribute("aria-label", `Open ${album.title}`);
            const img = card.querySelector("img");
            img.loading = index < 2 ? "eager" : "lazy";
            img.fetchPriority = index === 0 ? "high" : "auto";
            window.setAlbumPreview(img, album.cover);
            if (albumView === "grid") {
                // Sample two distinct frames from the roll without changing the saved cover or order.
                const frames = [...new Set(album.images)].filter(src => src !== album.cover);
                for (const fraction of [0.28, 0.72]) {
                    if (!frames.length) break;
                    const [src] = frames.splice(Math.floor(frames.length * fraction), 1);
                    const preview = new Image();
                    preview.alt = "";
                    preview.loading = index === 0 ? "eager" : "lazy";
                    preview.decoding = "async";
                    preview.fetchPriority = index === 0 ? "auto" : "low";
                    img.parentElement.append(preview);
                    window.setAlbumPreview(preview, src, () => preview.remove());
                }
            }
            card.querySelector("h2").textContent = album.title;
            card.querySelector(".album-count").textContent = `${album.images.length} ${album.images.length === 1 ? "frame" : "frames"}`;
            card.querySelector(".album-meta").textContent = album.meta;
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
        window.portfolioAlbumsReady.then(renderAlbumGrid);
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
        frames = (window.portfolioAlbums || []).flatMap((album, albumIndex) =>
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
            preloadFrame(randomFrameIndex());
        }
    };

    if (shuffleButton) {
        window.portfolioAlbumsReady.then(rebuildFrames);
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

    const previewModal = document.querySelector("#project-preview");
    if (previewModal) {
        const scroller = previewModal.querySelector(".screenshot-scroll");
        const modes = previewModal.querySelectorAll("[data-device]");
        let project;
        const showDevice = (device) => {
            const thumbnail = project.querySelector(".project-preview img");
            const image = new Image();
            previewModal.dataset.device = device;
            for (const button of modes) {
                button.setAttribute("aria-pressed", String(device === button.dataset.device));
            }
            image.alt = thumbnail.alt;
            image.src = device === "mobile" ? project.dataset.mobile : thumbnail.src;
            scroller.replaceChildren(image);
            scroller.scrollTo(0, 0);
        };
        for (const mode of modes) {
            mode.addEventListener("click", () => showDevice(mode.dataset.device));
        }
        for (const link of document.querySelectorAll("[data-preview]")) {
            link.addEventListener("click", (event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                project = link.closest(".featured-project");
                previewModal.querySelector("h2").textContent = project.querySelector("h2").textContent;
                showDevice(matchMedia("(max-width: 45rem) and (orientation: portrait)").matches ? "mobile" : "desktop");
                previewModal.showModal();
            });
        }
        previewModal.querySelector(".preview-close").addEventListener("click", () => previewModal.close());
        previewModal.addEventListener("click", (event) => {
            if (event.target === previewModal) previewModal.close();
        });
    }

    const demoModal = document.querySelector("#reefradar-demo");
    if (demoModal) {
        const video = demoModal.querySelector("video");
        const open = (event) => {
            event.preventDefault();
            demoModal.showModal();
            video.play().catch(() => {});
        };
        document.querySelector(".project-demo-trigger").addEventListener("click", open);
        document.querySelector("[data-demo-link]").addEventListener("click", open);
        demoModal.querySelector(".demo-close").addEventListener("click", () => demoModal.close());
        demoModal.addEventListener("click", (event) => {
            if (event.target === demoModal) demoModal.close();
        });
        demoModal.addEventListener("close", () => {
            video.pause();
            video.currentTime = 0;
        });
    }
})();
