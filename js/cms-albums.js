(function () {
    const localAlbums = Array.isArray(window.portfolioAlbums) ? window.portfolioAlbums : [];
    const stored = (key, fallback = "") => {
        try {
            return window.localStorage?.getItem(key) || fallback;
        } catch {
            return fallback;
        }
    };
    const config = window.SUPABASE_CONFIG || {
        url: stored("portfolio.supabaseUrl"),
        anonKey: stored("portfolio.supabaseAnonKey"),
        photoBucket: stored("portfolio.supabasePhotoBucket", "album-photos"),
    };

    const cleanUrl = (value) => String(value || "").replace(/\/+$/, "");
    const hasSupabaseConfig = Boolean(config.url && config.anonKey);
    const extractYear = (title) => {
        const match = String(title || "").match(/\b(20\d{2})\b/);
        return match ? Number(match[1]) : null;
    };
    const normalizeLocalAlbum = (album, index) => ({
        ...album,
        year: album.year ?? extractYear(album.title),
        sortOrder: album.sortOrder ?? index + 1,
        source: album.source || "local",
    });
    const sortAlbums = (albums) => [...albums].sort((a, b) => {
        const yearA = a.year ?? -Infinity;
        const yearB = b.year ?? -Infinity;
        if (yearA !== yearB) {
            return yearB - yearA;
        }
        const sortA = a.sortOrder ?? 100;
        const sortB = b.sortOrder ?? 100;
        if (sortA !== sortB) {
            return sortA - sortB;
        }
        // Preserve the database's created_at order (or the existing local order) on ties.
        return 0;
    });
    const normalizedLocalAlbums = sortAlbums(localAlbums.map(normalizeLocalAlbum));

    window.portfolioAlbums = normalizedLocalAlbums;

    // Migrated photos kept their original frame number in the storage key.
    // Reordering one in the CMS must not reorder its thumbnail mapping.
    const localPreviews = new Map();
    const thumbnail = (src) => src.replace(/^img\//, "img/thumbs/");
    for (const album of localAlbums) {
        localPreviews.set(`${album.id}/cover.jpg`, thumbnail(album.cover));
        album.images.forEach((src, index) => {
            const frame = String(index + 1).padStart(3, "0");
            localPreviews.set(`${album.id}/${frame}.jpg`, thumbnail(src));
        });
    }

    const bucket = `${cleanUrl(config.url)}/storage/v1/object/public/${config.photoBucket}/`;
    window.albumPreview = (src, edge = 900) => {
        if (src.startsWith("img/")) return thumbnail(src);
        if (!src.startsWith(bucket)) return src;
        const local = localPreviews.get(src.slice(bucket.length));
        if (local) return local;

        const url = new URL(src);
        url.pathname = url.pathname.replace("/object/public/", "/render/image/public/");
        url.searchParams.set("width", String(edge));
        url.searchParams.set("height", String(edge));
        url.searchParams.set("resize", "contain");
        url.searchParams.set("quality", "83");
        return url.href;
    };

    window.setAlbumPreview = (img, src, onFailure = null, edge) => {
        const preview = window.albumPreview(src, edge);
        img.onerror = preview === src ? onFailure : () => {
            img.onerror = onFailure;
            img.src = src;
        };
        img.src = preview;
    };

    const notify = () => {
        window.dispatchEvent(new CustomEvent("portfolio-albums:updated", {
            detail: { albums: window.portfolioAlbums || [] },
        }));
    };

    const publicStorageUrl = (path) => {
        if (!path) {
            return "";
        }

        if (/^https?:\/\//i.test(path)) {
            return path;
        }

        return `${cleanUrl(config.url)}/storage/v1/object/public/${config.photoBucket}/${path}`;
    };

    const request = async (path) => {
        const response = await fetch(`${cleanUrl(config.url)}${path}`, {
            signal: AbortSignal.timeout?.(12000),
            headers: {
                apikey: config.anonKey,
                Authorization: `Bearer ${config.anonKey}`,
            },
        });

        if (!response.ok) {
            throw new Error(`Supabase request failed: ${response.status}`);
        }

        return response.json();
    };

    const normalizeAlbum = (album, photos) => {
        const orderedPhotos = photos
            .filter((photo) => photo.album_id === album.id)
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
        const imageUrls = orderedPhotos.map((photo) => publicStorageUrl(photo.public_url || photo.storage_path));

        return {
            id: album.slug,
            title: album.title,
            meta: album.location || album.meta || "Photography",
            description: album.description || "Film gallery.",
            cover: publicStorageUrl(album.cover_url || orderedPhotos[0]?.public_url || orderedPhotos[0]?.storage_path),
            camera: album.camera || "Camera details coming soon",
            film: album.film || "Film stock coming soon",
            digital: album.film === "Digital",
            date: album.album_date || "",
            year: album.year ?? extractYear(album.title),
            sortOrder: album.sort_order ?? 100,
            source: "supabase",
            images: imageUrls,
            photoInfo: orderedPhotos.map(({ width, height, alt_text }) => ({ width, height, alt: alt_text })),
        };
    };

    const loadSupabaseAlbums = async () => {
        if (!hasSupabaseConfig) {
            window.portfolioAlbums = normalizedLocalAlbums;
            notify();
            return normalizedLocalAlbums;
        }

        try {
            const [albums, photos] = await Promise.all([
                request("/rest/v1/albums?select=*&published=eq.true&order=year.desc.nullslast,sort_order.asc,created_at.asc"),
                request("/rest/v1/photos?select=album_id,storage_path,public_url,sort_order,width,height,alt_text&order=sort_order.asc"),
            ]);
            const remoteAlbums = albums
                .map((album) => normalizeAlbum(album, photos))
                .filter((album) => album.images.length > 0);
            const remoteIds = new Set(remoteAlbums.map((album) => album.id));
            window.portfolioAlbums = sortAlbums([
                ...remoteAlbums,
                ...normalizedLocalAlbums.filter((album) => !remoteIds.has(album.id)),
            ]);
        } catch (error) {
            console.warn("Supabase albums unavailable. Showing local albums only.", error);
            window.portfolioAlbums = normalizedLocalAlbums;
        }

        notify();
        return window.portfolioAlbums;
    };

    window.portfolioAlbumsReady = loadSupabaseAlbums();
})();
