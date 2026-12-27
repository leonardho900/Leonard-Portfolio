(() => {
    const frame = document.querySelector(".mirror-frame");
    const image = frame.querySelector("img");
    const toggle = frame.querySelector(".lens-toggle");
    const lens = frame.querySelector(".photo-lens");
    toggle.hidden = false;
    const placeLens = (x, y) => {
        const width = image.clientWidth;
        const height = image.clientHeight;
        const radius = lens.offsetWidth / 2;
        // Move the lens inside the print at the edges, keeping its entire view on the photograph.
        const cx = Math.max(radius, Math.min(width - radius, x));
        const cy = Math.max(radius, Math.min(height - radius, y));
        lens.style.transform = `translate3d(${cx - radius}px, ${cy - radius}px, 0)`;
        lens.style.backgroundSize = `${width * 2}px ${height * 2}px`;
        lens.style.backgroundPosition = `${radius - cx - x}px ${radius - cy - y}px`;
    };
    const focusMirrors = () => placeLens(image.clientWidth * .315, image.clientHeight * .205);
    function setZoom(active) {
        toggle.setAttribute("aria-pressed", String(active));
        lens.hidden = !active;
        if (active) {
            lens.style.backgroundImage = `url("${image.currentSrc || image.src}")`;
            focusMirrors();
        }
    }
    toggle.addEventListener("click", () => setZoom(lens.hidden));
    image.addEventListener("pointermove", event => {
        if (lens.hidden || event.pointerType === "touch") return;
        const rect = image.getBoundingClientRect();
        placeLens(event.clientX - rect.left, event.clientY - rect.top);
    });
    image.addEventListener("pointerleave", () => {
        if (!lens.hidden) focusMirrors();
    });
    frame.addEventListener("keydown", event => {
        if (event.key === "Escape") setZoom(false);
    });
    new ResizeObserver(() => {
        if (!lens.hidden) focusMirrors();
    }).observe(image);

    const atlas = document.querySelector("#places");
    const countries = {
        japan: /\b(japan|okinawa|kyoto|osaka|tokyo)\b/i,
        vietnam: /\b(vietnam|hanoi|saigon)\b/i,
        indonesia: /\b(indonesia|bali|east java)\b/i,
        greece: /\b(greece|athens|santorini)\b/i,
    };
    const buttons = atlas.querySelectorAll("[data-country]");
    const notes = atlas.querySelector(".atlas-albums");

    function renderAtlas(albums) {
        const places = new Map();
        for (const pin of buttons) {
            const match = countries[pin.dataset.country];
            const trips = albums.filter(album => match.test(album.title + " " + album.meta));
            pin.hidden = !trips.length;
            if (trips.length) places.set(pin, trips);
        }
        function select(pin) {
            for (const button of buttons) button.setAttribute("aria-pressed", String(pin === button));
            atlas.querySelector("h3").textContent = pin.textContent;
            notes.replaceChildren(...places.get(pin).map(album => {
                const link = document.createElement("a");
                link.href = "album.html?album=" + encodeURIComponent(album.id);
                const name = document.createElement("span");
                name.textContent = album.title;
                const count = document.createElement("span");
                count.textContent = album.images.length + (album.images.length === 1 ? " frame" : " frames");
                link.append(name, count);
                return link;
            }));
        }
        if (!places.size) return;
        for (const pin of places.keys()) pin.addEventListener("click", () => select(pin));
        select([...places.keys()].find(pin => pin.dataset.country === "japan") || places.keys().next().value);
        atlas.hidden = false;
    }
    window.portfolioAlbumsReady.then(renderAtlas);
})();
