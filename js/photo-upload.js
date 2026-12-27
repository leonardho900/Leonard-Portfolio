const maxEdge = 2560;
const targetBytes = 800 * 1024;
const extensions = { "image/jpeg": "jpg", "image/webp": "webp", "image/png": "png" };

function encode(canvas, mime, quality) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            if (blob) resolve(blob);
            else reject(new Error("The browser couldn't prepare this photo. Try a smaller JPEG."));
        }, mime, quality);
    });
}

// Decode one photo at a time. The browser applies EXIF rotation before drawing.
export async function preparePhoto(file) {
    const url = URL.createObjectURL(file);
    const image = new Image();
    const canvas = document.createElement("canvas");
    try {
        image.src = url;
        try {
            await image.decode();
        } catch {
            throw new Error("Export this photo as a JPEG, then choose it again.");
        }
        const longEdge = Math.max(image.naturalWidth, image.naturalHeight);
        if (!longEdge) throw new Error("This photo has no readable dimensions.");
        const scale = Math.min(1, maxEdge / longEdge);
        const width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = Math.max(1, Math.round(image.naturalHeight * scale));
        const reusable = scale === 1 && Object.hasOwn(extensions, file.type);
        let blob = file;

        if (!reusable || file.size > targetBytes) {
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("Not enough memory. Try fewer photos.");
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(image, 0, 0, width, height);
            // Keep transparency for PNG/WebP. Safari can return PNG when WebP encoding is unavailable.
            const transparent = ["image/png", "image/webp", "image/gif"].includes(file.type);
            const mime = transparent ? "image/webp" : "image/jpeg";
            const result = await encode(canvas, mime, 0.89);
            if (!reusable || result.size < file.size) blob = result;
        }
        return { blob, width, height, extension: extensions[blob.type] };
    } finally {
        canvas.width = canvas.height = 0;
        image.removeAttribute("src");
        URL.revokeObjectURL(url);
    }
}
