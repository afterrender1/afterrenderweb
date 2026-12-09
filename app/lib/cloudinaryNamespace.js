// Keeps development uploads away from production assets in the shared Cloudinary account. Server only.
//
// Outside production (and wherever CLOUDINARY_NAMESPACE is set) every upload goes under one top-level folder
// (default "afterrender-dev"), and only assets inside it may be deleted or overwritten. Production, with
// NODE_ENV=production and no CLOUDINARY_NAMESPACE, keeps its folders and behaviour exactly as before.
const DEFAULT_DEV_NAMESPACE = "afterrender-dev";

export function cloudinaryNamespace() {
    const configured = (process.env.CLOUDINARY_NAMESPACE || "").trim().replace(/^\/+|\/+$/g, "");
    if (configured) {
        if (!/^[A-Za-z0-9_-]+$/.test(configured)) throw new Error("CLOUDINARY_NAMESPACE may only contain letters, digits, - and _");
        return configured;
    }
    return process.env.NODE_ENV === "production" ? "" : DEFAULT_DEV_NAMESPACE;
}

// The folder to upload into: "blogs" stays "blogs" in production, becomes "afterrender-dev/blogs" in development
export function uploadFolder(folder) {
    const namespace = cloudinaryNamespace();
    return namespace ? `${namespace}/${folder}` : folder;
}

// May this public ID be deleted or overwritten from here? Always in production; in development only inside the namespace
export function canModifyPublicId(publicId) {
    const namespace = cloudinaryNamespace();
    return !namespace || String(publicId || "").startsWith(`${namespace}/`);
}
