"use client";
// Profile photo with upload / change / remove, shared by the customer dashboard and the admin profile.
// The picked photo is cropped to a circle in the browser, then sent to /api/profile/avatar (Cloudinary).
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Cropper from "react-easy-crop";
import { Camera, ImagePlus, Loader2, RotateCw, Trash2, X, ZoomIn, ZoomOut } from "lucide-react";
import { cropImage } from "@/components/admin/ImageCropModal";
import { avatarSrc } from "@/app/lib/cloudinaryUrl";

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_PICK_BYTES = 15 * 1024 * 1024;
const OUTPUT_SIDE = 1024;

const initialsOf = (name, email) =>
    (String(name || "")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("") || String(email || "?")[0]
    ).toUpperCase();

const readError = async (res) => {
    const data = await res.json().catch(() => null);
    return data?.error || (res.status === 401 ? "Please sign in again." : "Something went wrong. Please try again.");
};

/* ---------- Round crop dialog ---------- */
function CropDialog({ src, onCancel, onSave, saving }) {
    const titleId = useId();
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [area, setArea] = useState(null);
    const onComplete = useCallback((_, pixels) => setArea(pixels), []);

    // Escape closes, page behind doesn't scroll
    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e) => e.key === "Escape" && !saving && onCancel();
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [onCancel, saving]);

    const btn = "inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none";
    const icon = "size-9 shrink-0 grid place-items-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer";

    return (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId}>
            <div className="absolute inset-0 bg-gray-950/50 backdrop-blur-[2px]" onClick={() => !saving && onCancel()} />
            <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl ring-1 ring-black/5 overflow-hidden pb-[env(safe-area-inset-bottom)]">
                <div className="flex items-center justify-between gap-3 px-5 h-14 border-b border-gray-100">
                    <h2 id={titleId} className="text-[16px] font-semibold text-gray-950">
                        Position your photo
                    </h2>
                    <button type="button" onClick={onCancel} disabled={saving} className={`${icon} -mr-2`} aria-label="Close" title="Close">
                        <X size={18} />
                    </button>
                </div>

                <div className="relative h-[min(60dvh,340px)] bg-gray-950">
                    <Cropper
                        image={src}
                        crop={crop}
                        zoom={zoom}
                        rotation={rotation}
                        aspect={1}
                        cropShape="round"
                        showGrid={false}
                        minZoom={1}
                        maxZoom={4}
                        zoomSpeed={0.2}
                        onCropChange={setCrop}
                        onZoomChange={setZoom}
                        onCropComplete={onComplete}
                    />
                </div>

                <div className="px-5 pt-4">
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(2)))} className={icon} aria-label="Zoom out" title="Zoom out">
                            <ZoomOut size={16} />
                        </button>
                        <input
                            type="range"
                            min={1}
                            max={4}
                            step={0.01}
                            value={zoom}
                            onChange={(e) => setZoom(Number(e.target.value))}
                            aria-label="Zoom"
                            className="flex-1 min-w-0 accent-gray-900 cursor-pointer"
                        />
                        <button type="button" onClick={() => setZoom((z) => Math.min(4, +(z + 0.2).toFixed(2)))} className={icon} aria-label="Zoom in" title="Zoom in">
                            <ZoomIn size={16} />
                        </button>
                        <span className="w-px h-5 bg-gray-200 mx-0.5" aria-hidden="true" />
                        <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)} className={icon} aria-label="Rotate" title="Rotate">
                            <RotateCw size={16} />
                        </button>
                    </div>
                    <p className="mt-2 text-[12.5px] text-gray-500">Drag to move · pinch or scroll to zoom.</p>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-4 mt-2">
                    <button type="button" onClick={onCancel} disabled={saving} className={`${btn} border border-gray-200 bg-white text-gray-800 hover:bg-gray-50`}>
                        Cancel
                    </button>
                    <button type="button" onClick={() => area && onSave(area, rotation)} disabled={saving || !area} className={`${btn} bg-gray-900 text-white hover:bg-gray-800`}>
                        {saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                        {saving ? "Saving…" : "Save photo"}
                    </button>
                </div>
            </div>
        </div>
    );
}

/* ---------- Avatar + menu ----------
   notify(type: "success" | "error", title, message) shows a toast; onChanged(url | null) runs after a save. */
export default function AvatarEditor({ name, email, image: rawImage, onChanged, notify, className = "size-16 sm:size-20 text-[22px] sm:text-[26px]", fallbackClass = "bg-gray-100 text-gray-600" }) {
    const image = avatarSrc(rawImage);
    const inputRef = useRef(null);
    const menuRef = useRef(null);
    const menuId = useId();
    const [menuOpen, setMenuOpen] = useState(false);
    const [src, setSrc] = useState(null); // object URL of the picked file while cropping
    const [busy, setBusy] = useState(null); // "upload" | "remove"

    // Close the menu on outside click / Escape
    useEffect(() => {
        if (!menuOpen) return;
        const onDown = (e) => !menuRef.current?.contains(e.target) && setMenuOpen(false);
        const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [menuOpen]);

    // Free the picked file's object URL when the dialog closes
    useEffect(() => () => src && URL.revokeObjectURL(src), [src]);

    const pick = () => {
        setMenuOpen(false);
        inputRef.current?.click();
    };

    const onFile = (e) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // picking the same file again still fires change
        if (!file) return;
        if (!ACCEPT.split(",").includes(file.type)) return notify("error", "Unsupported file", "Use a JPG, PNG or WebP image.");
        if (file.size > MAX_PICK_BYTES) return notify("error", "Photo too large", "Choose a photo under 15 MB.");
        setSrc(URL.createObjectURL(file));
    };

    const closeCrop = useCallback(() => setSrc(null), []);

    const save = async (area, rotation) => {
        setBusy("upload");
        try {
            const dataUrl = await cropImage(src, area, rotation, OUTPUT_SIDE);
            const blob = await (await fetch(dataUrl)).blob();
            const body = new FormData();
            body.append("file", blob, "avatar.jpg");
            const res = await fetch("/api/profile/avatar", { method: "POST", body });
            if (!res.ok) throw new Error(await readError(res));
            const data = await res.json();
            setSrc(null);
            onChanged?.(data.image);
            notify("success", image ? "Photo updated" : "Photo added", "Your new profile photo is saved.");
        } catch (err) {
            notify("error", "Photo not saved", err?.message || "Please try again.");
        } finally {
            setBusy(null);
        }
    };

    const remove = async () => {
        setMenuOpen(false);
        setBusy("remove");
        try {
            const res = await fetch("/api/profile/avatar", { method: "DELETE" });
            if (!res.ok) throw new Error(await readError(res));
            onChanged?.(null);
            notify("success", "Photo removed", "Your initials show instead.");
        } catch (err) {
            notify("error", "Photo not removed", err?.message || "Please try again.");
        } finally {
            setBusy(null);
        }
    };

    const item = "flex w-full items-center gap-2.5 px-3 h-10 rounded-md text-left text-[13.5px] font-medium cursor-pointer transition-colors";

    return (
        <div ref={menuRef} className="relative shrink-0">
            <button
                type="button"
                onClick={() => (image ? setMenuOpen((o) => !o) : pick())}
                disabled={Boolean(busy)}
                aria-haspopup={image ? "menu" : undefined}
                aria-expanded={image ? menuOpen : undefined}
                aria-controls={image && menuOpen ? menuId : undefined}
                aria-label={image ? "Change profile photo" : "Add a profile photo"}
                title={image ? "Change profile photo" : "Add a profile photo"}
                className={`group relative block rounded-full ring-4 ring-white shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-gray-900/25 disabled:cursor-wait ${className}`}
            >
                <span className="absolute inset-0 overflow-hidden rounded-full">
                    {image ? (
                        <Image src={image} alt="" fill sizes="96px" className="object-cover" />
                    ) : (
                        <span className={`grid size-full place-items-center font-bold ${fallbackClass}`}>{initialsOf(name, email)}</span>
                    )}
                    {/* Hover / busy veil */}
                    <span
                        className={`absolute inset-0 grid place-items-center bg-gray-950/45 text-white transition-opacity ${busy ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}
                        aria-hidden="true"
                    >
                        {busy ? <Loader2 size={20} className="animate-spin" /> : <Camera size={20} />}
                    </span>
                </span>
                {/* Always-visible badge so touch users know it's editable */}
                <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 grid size-7 place-items-center rounded-full bg-gray-900 text-white ring-[3px] ring-white">
                    <Camera size={13} strokeWidth={2.25} />
                </span>
            </button>

            {menuOpen && (
                <div id={menuId} role="menu" className="absolute left-0 top-full z-30 mt-2 w-48 rounded-xl border border-gray-200 bg-white p-1 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.2)]">
                    <button type="button" role="menuitem" onClick={pick} className={`${item} text-gray-800 hover:bg-gray-100`}>
                        <ImagePlus size={16} className="text-gray-500" aria-hidden="true" />
                        Change photo
                    </button>
                    <button type="button" role="menuitem" onClick={remove} className={`${item} text-red-600 hover:bg-red-50`}>
                        <Trash2 size={16} aria-hidden="true" />
                        Remove photo
                    </button>
                </div>
            )}

            <input ref={inputRef} type="file" accept={ACCEPT} onChange={onFile} className="hidden" tabIndex={-1} aria-hidden="true" />
            {src && <CropDialog src={src} saving={busy === "upload"} onCancel={closeCrop} onSave={save} />}
        </div>
    );
}
