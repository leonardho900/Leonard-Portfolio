(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const preview = document.querySelector("#project-preview");
    const scroller = preview.querySelector(".screenshot-scroll");
    const switches = preview.querySelector(".preview-modes");
    const projects = document.querySelectorAll(".featured-project[data-mobile]");
    const small = matchMedia("(max-width: 45rem) and (orientation: portrait)");
    let current;

    function setButtons(group, device) {
        for (const button of group.querySelectorAll("button")) {
            button.setAttribute("aria-pressed", String(button.dataset.device === device));
        }
    }

    function showDevice(device) {
        const image = new Image();
        preview.dataset.device = device;
        setButtons(switches, device);
        image.alt = current.querySelector(".project-preview img").alt;
        image.src = device === "mobile" ? current.dataset.mobile : current.querySelector(".project-preview").href;
        scroller.replaceChildren(image);
        scroller.scrollTo(0, 0);
    }

    for (const article of projects) {
        const stage = article.querySelector(".project-stage");
        const link = stage.querySelector(".project-preview");
        const thumbnail = link.querySelector("img");
        const group = switches.cloneNode(true);
        const title = article.querySelector("h2").textContent;
        group.setAttribute("aria-label", title + " preview size");
        stage.append(group);

        function swap(device) {
            stage.dataset.device = device;
            setButtons(group, device);
            thumbnail.src = device === "mobile" ? article.dataset.mobile : link.href;
            if (!reducedMotion.matches) {
                thumbnail.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 220 });
            }
        }
        setButtons(group, "desktop");
        group.addEventListener("click", event => {
            const button = event.target.closest("button");
            if (button && button.getAttribute("aria-pressed") !== "true") swap(button.dataset.device);
        });
        for (const trigger of article.querySelectorAll("[data-preview]")) {
            trigger.addEventListener("click", event => {
                if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                event.preventDefault();
                current = article;
                preview.querySelector("h2").textContent = title;
                showDevice(stage.dataset.device || (small.matches ? "mobile" : "desktop"));
                preview.showModal();
            });
        }
    }

    switches.addEventListener("click", event => {
        const button = event.target.closest("button");
        if (button) showDevice(button.dataset.device);
    });
    preview.querySelector(".preview-close").addEventListener("click", () => preview.close());
    preview.addEventListener("click", event => {
        if (event.target === preview) preview.close();
    });

    const demo = document.querySelector("#reefradar-demo");
    const video = demo.querySelector("video");
    const chapters = demo.querySelectorAll("[data-chapter]");
    const zoom = demo.querySelector(".demo-zoom");
    const failure = demo.querySelector(".demo-failure");
    const viewport = demo.querySelector(".demo-scroll");
    const play = () => video.play().catch(error => {
        if (error.name === "NotSupportedError") failure.hidden = false;
    });
    for (const link of document.querySelectorAll(".project-demo-trigger, [data-demo-link]")) {
        link.addEventListener("click", event => {
            if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
            event.preventDefault();
            demo.showModal();
            play();
        });
    }
    video.querySelector("source:last-of-type").addEventListener("error", () => { failure.hidden = false; });
    function highlight() {
        const active = Array.from(chapters).reverse().find(item => video.currentTime >= Number(item.dataset.chapter));
        chapters.forEach(item => item.setAttribute("aria-pressed", String(item === active)));
    }
    for (const button of chapters) {
        button.addEventListener("click", () => {
            video.currentTime = Number(button.dataset.chapter) + .12;
            viewport.scrollTo(0, 0);
            play();
        });
    }
    video.addEventListener("timeupdate", highlight);
    highlight();
    function enlarge(active) {
        viewport.classList.toggle("is-zoomed", active);
        zoom.setAttribute("aria-pressed", String(active));
        viewport.scrollTo(0, 0);
    }
    zoom.addEventListener("click", () => enlarge(!viewport.classList.contains("is-zoomed")));
    demo.querySelector(".demo-close").addEventListener("click", () => demo.close());
    demo.addEventListener("click", event => {
        if (event.target === demo) demo.close();
    });
    demo.addEventListener("close", () => {
        video.pause();
        video.currentTime = 0;
        enlarge(false);
    });

    const commands = document.querySelector(".command-bar");
    commands.hidden = false;
    commands.addEventListener("click", event => {
        const selected = event.target.closest("button");
        if (!selected) return;
        for (const button of commands.querySelectorAll("button")) {
            button.setAttribute("aria-pressed", String(button === selected));
        }
        for (const output of document.querySelectorAll("[data-output]")) {
            output.hidden = output.dataset.output !== selected.dataset.topic;
        }
    });
})();
