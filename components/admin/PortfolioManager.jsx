"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Loader2, Globe, ExternalLink, AlertCircle, ChevronUp, ChevronDown, Layers, BookOpen, LayoutGrid } from "lucide-react";

import {
    inputClass,
    textareaClass,
    labelClass,
    primaryBtn,
    secondaryBtn,
    ghostBtn,
    iconBtn,
    iconBtnDanger,
    Snackbar,
    Modal,
    modalPanel,
    ModalHeader,
    ModalBody,
    ModalFooter,
    PageTitle,
    StatCard,
    StatGrid,
    StatGridSkeleton,
    SearchField,
    FilterPills,
    NoMatches,
    Chip,
    EmptyState,
    Skeleton,
    api,
    friendlyError,
} from "./ui";
import { usePortfolio, setList } from "./hooks";
import ImageUpload from "./ImageUpload";
import { cloudinaryImage } from "@/app/lib/cloudinaryUrl";

// Keep in sync with the limits in app/lib/portfolio.js (not imported: that file loads the DB)
const MAX_TABS = 12;
const MAX_TAB_IMAGES = 2;

const emptyForm = { name: "", url: "", image: "", tabs: [] };

// Local-only keys so tab editors keep their state (and in-flight uploads) when tabs move
let tabKeySeq = 0;
const newTab = (tab = {}) => ({
    key: `tab-${++tabKeySeq}`,
    title: tab.title || "",
    images: Array.from({ length: MAX_TAB_IMAGES }, (_, i) => tab.images?.[i] || ""),
    description: tab.description || "",
});

const Required = () => <span className="text-red-600">*</span>;
const Optional = ({ children = "optional" }) => <span className="text-stone-400 font-normal"> · {children}</span>;

// Numbered section header inside the dialog
const SectionTitle = ({ step, title, description, action }) => (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4 mb-4">
        <div className="flex items-start gap-3 min-w-0">
            <span className="size-7 shrink-0 grid place-items-center rounded-full bg-stone-900 text-white text-xs font-semibold">{step}</span>
            <div className="min-w-0 pt-0.5">
                <p className="text-[15px] font-semibold text-stone-900">{title}</p>
                {description && <p className="text-xs text-stone-500 mt-0.5 break-words">{description}</p>}
            </div>
        </div>
        {action}
    </div>
);

/* ---------- One "Read about" tab ---------- */
const TabEditor = ({ tab, index, total, onChange, onImage, onMove, onRemove, onBusyChange }) => (
    <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
        <div className="flex items-center gap-2 pl-4 pr-2 h-12 border-b border-stone-100 bg-stone-50/70">
            <span className="size-6 grid place-items-center rounded-md bg-white ring-1 ring-stone-200 text-[11px] font-semibold text-stone-600 tabular-nums">{index + 1}</span>
            <span className="min-w-0 truncate text-sm font-semibold text-stone-900">{tab.title.trim() || <span className="text-stone-400 font-medium">Untitled tab</span>}</span>
            <div className="ml-auto flex items-center">
                <button type="button" onClick={() => onMove(-1)} disabled={index === 0} className={iconBtn} aria-label="Move tab up" title="Move up">
                    <ChevronUp size={16} />
                </button>
                <button type="button" onClick={() => onMove(1)} disabled={index === total - 1} className={iconBtn} aria-label="Move tab down" title="Move down">
                    <ChevronDown size={16} />
                </button>
                <button type="button" onClick={onRemove} className={iconBtnDanger} aria-label="Delete tab" title="Delete tab">
                    <Trash2 size={15} />
                </button>
            </div>
        </div>

        <div className="p-4">
            <label className={labelClass}>
                Tab title <Required />
            </label>
            <input type="text" placeholder="The challenge" maxLength={60} className={inputClass} value={tab.title} onChange={(e) => onChange({ title: e.target.value })} />

            <div className="mt-4 grid gap-3 grid-cols-1 sm:grid-cols-2">
                {tab.images.map((img, slot) => (
                    <div key={slot} className="min-w-0">
                        <p className={labelClass}>
                            Image {slot + 1} {slot === 0 ? <Required /> : <Optional />}
                        </p>
                        <ImageUpload value={img} onChange={(url) => onImage(slot, url)} onBusyChange={onBusyChange} aspect="aspect-[16/10]" folder="portfolio" />
                    </div>
                ))}
            </div>

            <div className="mt-4">
                <label className={labelClass}>
                    Description <Optional>shown under the images</Optional>
                </label>
                <textarea
                    rows={4}
                    maxLength={4000}
                    placeholder="What we did, results, tech used…"
                    className={textareaClass}
                    value={tab.description}
                    onChange={(e) => onChange({ description: e.target.value })}
                />
            </div>
        </div>
    </div>
);

const hostnameOf = (url) => {
    try {
        return new URL(url).hostname.replace(/^www\./, "");
    } catch {
        return url;
    }
};

/* ---------- Add / edit dialog ---------- */
const PortfolioDialog = ({ initial, onClose, onSaved, onToast }) => {
    const isEdit = Boolean(initial?._id);
    const [form, setForm] = useState(() =>
        isEdit
            ? {
                  name: initial.name || "",
                  url: initial.url || "",
                  image: initial.image || "",
                  tabs: (initial.tabs || []).map(newTab),
              }
            : emptyForm
    );
    const [saving, setSaving] = useState(false);
    // Several uploaders can run at once (screenshot + tab images), so count them
    const [uploads, setUploads] = useState(0);
    const uploading = uploads > 0;
    const [error, setError] = useState("");

    const onBusyChange = useCallback((busy) => setUploads((n) => Math.max(0, n + (busy ? 1 : -1))), []);

    const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

    // Tabs are addressed by key, so an upload finishing after its tab moved/was deleted stays correct
    const updateTab = (key, patch) =>
        setForm((prev) => ({
            ...prev,
            tabs: prev.tabs.map((t) => (t.key === key ? { ...t, ...(typeof patch === "function" ? patch(t) : patch) } : t)),
        }));
    const setTabImage = (key, slot, url) =>
        updateTab(key, (t) => {
            const images = [...t.images];
            images[slot] = url;
            return { images };
        });
    const addTab = () => setForm((prev) => ({ ...prev, tabs: [...prev.tabs, newTab()] }));
    const removeTab = (key) => setForm((prev) => ({ ...prev, tabs: prev.tabs.filter((t) => t.key !== key) }));
    const moveTab = (key, dir) =>
        setForm((prev) => {
            const tabs = [...prev.tabs];
            const from = tabs.findIndex((t) => t.key === key);
            const to = from + dir;
            if (from < 0 || to < 0 || to >= tabs.length) return prev;
            [tabs[from], tabs[to]] = [tabs[to], tabs[from]];
            return { ...prev, tabs };
        });

    const busyRef = useRef(false);
    useEffect(() => {
        busyRef.current = saving || uploading;
    }, [saving, uploading]);
    // Stable so the modal's scroll lock isn't torn down on every keystroke
    const safeClose = useCallback(() => {
        if (!busyRef.current) onClose();
    }, [onClose]);

    // Shows the problem in the dialog and as a toast
    const fail = (message, title = "Almost there") => {
        setError(message);
        onToast({ type: "error", title, message });
    };

    const submit = async (e) => {
        e.preventDefault();
        if (!form.name.trim() || !form.url.trim()) return fail("Website name and URL are required.");
        if (!form.image) return fail("Upload a website screenshot.");
        const tabs = form.tabs.map(({ title, images, description }) => ({
            title: title.trim(),
            images: images.filter(Boolean),
            description: description.trim(),
        }));
        const badTab = tabs.findIndex((t) => !t.title || !t.images.length);
        if (badTab !== -1) return fail(`Tab ${badTab + 1} needs a title and at least one image.`);
        setSaving(true);
        setError("");
        try {
            const data = await api(isEdit ? `/api/portfolio/${initial._id}` : "/api/portfolio", {
                method: isEdit ? "PUT" : "POST",
                body: JSON.stringify({ name: form.name, url: form.url, image: form.image, tabs }),
            });
            onSaved(data.item, isEdit);
        } catch (err) {
            fail(friendlyError(err), "Website not saved");
            setSaving(false);
        }
    };

    const busy = saving || uploading;

    return (
        <Modal onClose={safeClose} className="w-full sm:max-w-4xl">
            <form onSubmit={submit} className={`${modalPanel} h-[92dvh] sm:h-auto`}>
                <ModalHeader title={isEdit ? `Edit “${initial.name}”` : "New portfolio website"} onClose={safeClose} disabled={busy} />

                <ModalBody className="!py-6 space-y-8">
                    {/* 1. Website */}
                    <section>
                        <SectionTitle step={1} title="Website" description="Name, link and the screenshot shown on the /website page." />
                        <div className="grid gap-5 grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                            <div className="space-y-5 min-w-0">
                                <div>
                                    <label htmlFor="pf-name" className={labelClass}>
                                        Website name <Required />
                                    </label>
                                    <input id="pf-name" type="text" placeholder="Bella Interiors" className={inputClass} value={form.name} onChange={update("name")} autoFocus required />
                                </div>
                                <div>
                                    <label htmlFor="pf-url" className={labelClass}>
                                        Website URL <Required />
                                    </label>
                                    <input id="pf-url" type="text" inputMode="url" placeholder="https://example.com" className={inputClass} value={form.url} onChange={update("url")} required />
                                    <p className="mt-1.5 text-xs text-stone-500">Opens in a new tab when the card is clicked.</p>
                                </div>
                            </div>

                            <div className="min-w-0">
                                <p className={labelClass}>
                                    Screenshot <Required />
                                </p>
                                <ImageUpload value={form.image} onChange={(image) => setForm((prev) => ({ ...prev, image }))} onBusyChange={onBusyChange} aspect="aspect-[16/10]" folder="portfolio" />
                                <p className="mt-1.5 text-xs text-stone-500">Landscape works best. Tall full-page screenshots scroll on hover.</p>
                            </div>
                        </div>
                    </section>

                    {/* 2. "Read about" tabs */}
                    <section className="pt-6 border-t border-stone-100">
                        <SectionTitle
                            step={2}
                            title={
                                <>
                                    &quot;Read about&quot; tabs <Optional>{`${form.tabs.length}/${MAX_TABS}`}</Optional>
                                </>
                            }
                            description={`Shown in the popup when visitors click "Read about ${form.name.trim() || "this website"}". Leave empty to hide the button.`}
                            action={
                                form.tabs.length > 0 && (
                                    <button type="button" onClick={addTab} disabled={form.tabs.length >= MAX_TABS} className={`${secondaryBtn} w-full sm:w-auto`}>
                                        <Plus size={16} />
                                        Add tab
                                    </button>
                                )
                            }
                        />

                        {form.tabs.length === 0 ? (
                            <button
                                type="button"
                                onClick={addTab}
                                className="w-full flex flex-col items-center gap-2 py-8 rounded-xl border border-dashed border-stone-300 text-sm text-stone-500 hover:border-stone-400 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20"
                            >
                                <span className="size-10 grid place-items-center rounded-full bg-stone-100 text-stone-500">
                                    <Plus size={18} />
                                </span>
                                <span>
                                    No tabs yet. <span className="text-stone-900 font-semibold">Add the first tab</span>
                                </span>
                            </button>
                        ) : (
                            <div className="space-y-4">
                                {form.tabs.map((tab, index) => (
                                    <TabEditor
                                        key={tab.key}
                                        tab={tab}
                                        index={index}
                                        total={form.tabs.length}
                                        onChange={(patch) => updateTab(tab.key, patch)}
                                        onImage={(slot, url) => setTabImage(tab.key, slot, url)}
                                        onMove={(dir) => moveTab(tab.key, dir)}
                                        onRemove={() => removeTab(tab.key)}
                                        onBusyChange={onBusyChange}
                                    />
                                ))}
                                {form.tabs.length < MAX_TABS && (
                                    <button
                                        type="button"
                                        onClick={addTab}
                                        className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-sm font-semibold text-stone-600 hover:border-stone-400 hover:bg-stone-50 hover:text-stone-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20"
                                    >
                                        <Plus size={16} />
                                        Add another tab
                                    </button>
                                )}
                            </div>
                        )}
                    </section>

                    {error && (
                        <p className="flex items-start gap-2 px-3 py-2.5 rounded-lg text-sm bg-red-50 text-red-700 border border-red-200" role="alert">
                            <AlertCircle size={16} className="mt-0.5 shrink-0" />
                            <span className="min-w-0 break-words">{error}</span>
                        </p>
                    )}
                </ModalBody>

                <ModalFooter>
                    {uploading && (
                        <p className="sm:mr-auto flex items-center justify-center gap-2 text-sm text-stone-500">
                            <Loader2 size={14} className="animate-spin" />
                            Waiting for uploads…
                        </p>
                    )}
                    <button type="button" onClick={safeClose} disabled={busy} className={ghostBtn}>
                        Cancel
                    </button>
                    <button type="submit" disabled={busy} className={primaryBtn}>
                        {busy && <Loader2 size={16} className="animate-spin" />}
                        {uploading ? "Uploading…" : saving ? "Saving…" : isEdit ? "Save changes" : "Add website"}
                    </button>
                </ModalFooter>
            </form>
        </Modal>
    );
};

/* ---------- Portfolio card ---------- */
const PortfolioCard = ({ item, onEdit, onDelete }) => {
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [broken, setBroken] = useState(false);
    const tabCount = item.tabs?.length || 0;

    const handleDelete = async () => {
        setDeleting(true);
        const ok = await onDelete(item);
        if (!ok) {
            setDeleting(false);
            setConfirming(false);
        }
    };

    return (
        <li className="group min-w-0 flex flex-col bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(28,25,23,0.04)] hover:border-stone-300 hover:shadow-[0_8px_24px_-12px_rgba(28,25,23,0.18)] transition-[border-color,box-shadow]">
            <button
                type="button"
                onClick={() => onEdit(item)}
                className="relative block aspect-[16/10] bg-stone-100 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stone-900/30"
                aria-label={`Edit ${item.name}`}
            >
                {broken ? (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-stone-400">
                        <AlertCircle size={20} />
                        <span className="text-xs">Image couldn&apos;t be loaded</span>
                    </span>
                ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={cloudinaryImage(item.image, { width: 640 })}
                        alt={item.name}
                        loading="lazy"
                        onError={() => setBroken(true)}
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                )}
                <span className="absolute top-3 left-3 inline-flex items-center gap-1 h-6 px-2 rounded-md bg-white/95 backdrop-blur text-[11px] font-semibold text-stone-800 shadow-sm">
                    <Layers size={11} aria-hidden="true" />
                    {tabCount ? `${tabCount} ${tabCount === 1 ? "tab" : "tabs"}` : "No tabs"}
                </span>
                <span className="absolute inset-0 grid place-items-center bg-black/0 opacity-0 group-hover:bg-black/25 group-hover:opacity-100 transition">
                    <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white text-xs font-semibold text-stone-900 shadow-sm">
                        <Pencil size={13} />
                        Edit website
                    </span>
                </span>
            </button>

            <div className="p-4 flex-1 flex flex-col">
                {confirming ? (
                    <div className="space-y-3">
                        <div>
                            <p className="text-sm font-semibold text-stone-900 break-words">Delete “{item.name}”?</p>
                            <p className="text-xs text-stone-500 mt-0.5">It disappears from the /website page right away.</p>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setConfirming(false)}
                                disabled={deleting}
                                className="flex-1 h-9 rounded-lg text-xs font-semibold text-stone-700 border border-stone-200 hover:bg-stone-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDelete}
                                disabled={deleting}
                                className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                            >
                                {deleting && <Loader2 size={12} className="animate-spin" />}
                                Delete
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="min-w-0">
                            <p className="text-[15px] font-semibold text-stone-900 truncate" title={item.name}>
                                {item.name}
                            </p>
                            <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 max-w-full text-xs text-stone-500 hover:text-stone-900 hover:underline mt-0.5"
                            >
                                <span className="truncate">{hostnameOf(item.url)}</span>
                                <ExternalLink size={11} className="shrink-0" />
                            </a>
                        </div>
                        <div className="mt-3">
                            {tabCount ? <Chip dot="bg-emerald-500">Read about · {tabCount}</Chip> : <Chip dot="bg-stone-300">Read about hidden</Chip>}
                        </div>
                        <div className="mt-auto pt-4 flex items-center gap-2">
                            <button onClick={() => onEdit(item)} className={`${secondaryBtn} !h-9 flex-1`}>
                                <Pencil size={14} />
                                Edit
                            </button>
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className={iconBtn} aria-label={`Visit ${item.name}`} title="Visit website">
                                <ExternalLink size={15} />
                            </a>
                            <button onClick={() => setConfirming(true)} className={iconBtnDanger} aria-label="Delete" title="Delete">
                                <Trash2 size={15} />
                            </button>
                        </div>
                    </>
                )}
            </div>
        </li>
    );
};

const GRID = "grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";

const FILTERS = [
    { id: "all", label: "All" },
    { id: "tabs", label: "With tabs" },
    { id: "noTabs", label: "No tabs" },
];

/* ---------- Page ---------- */
const PortfolioManager = () => {
    const [toast, setToast] = useState(null);
    const { list: items, isLoading: loading, mutate } = usePortfolio({
        onError: () => setToast({ type: "error", title: "Couldn't load portfolio", message: "Check your connection and refresh the page." }),
    });
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("all");
    // null = closed, {} = new, item = editing
    const [editing, setEditing] = useState(null);

    const closeToast = useCallback(() => setToast(null), []);
    const closeDialog = useCallback(() => setEditing(null), []);

    const handleSaved = (item, isEdit) => {
        setList(mutate, "items", (prev) => (isEdit ? prev.map((i) => (i._id === item._id ? item : i)) : [item, ...prev]));
        setEditing(null);
        setToast(
            isEdit
                ? { type: "success", title: "Website updated", message: `Changes to “${item.name}” are live on the /website page.` }
                : { type: "success", title: "Website added", message: `“${item.name}” now shows on the /website page.`, action: { label: "View page", href: "/website" } }
        );
    };

    const handleDelete = async (item) => {
        try {
            await api(`/api/portfolio/${item._id}`, { method: "DELETE" });
            setList(mutate, "items", (prev) => prev.filter((i) => i._id !== item._id));
            setToast({ type: "success", title: "Website deleted", message: `“${item.name}” was removed from the portfolio.` });
            return true;
        } catch (err) {
            setToast({ type: "error", title: "Website not deleted", message: friendlyError(err, "Couldn't delete website.") });
            return false;
        }
    };

    const counts = useMemo(() => {
        const withTabs = items.filter((i) => i.tabs?.length).length;
        return { all: items.length, tabs: withTabs, noTabs: items.length - withTabs, totalTabs: items.reduce((sum, i) => sum + (i.tabs?.length || 0), 0) };
    }, [items]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return items.filter((i) => {
            if (filter === "tabs" && !i.tabs?.length) return false;
            if (filter === "noTabs" && i.tabs?.length) return false;
            if (!q) return true;
            return i.name?.toLowerCase().includes(q) || i.url?.toLowerCase().includes(q);
        });
    }, [items, query, filter]);

    // Stat cards double as quick filters (click again to clear)
    const toggleFilter = (id) => setFilter((f) => (f === id ? "all" : id));

    const newButton = (
        <button onClick={() => setEditing({})} className={primaryBtn}>
            <Plus size={16} />
            New website
        </button>
    );

    return (
        <div>
            <PageTitle
                title="Portfolio"
                description={loading ? "Loading…" : `${items.length} ${items.length === 1 ? "website" : "websites"} · shown on the /website page`}
                actions={newButton}
            />

            {loading ? (
                <StatGridSkeleton />
            ) : (
                items.length > 0 && (
                    <StatGrid>
                        <StatCard icon={Globe} label="Websites" value={counts.all} note="Show all websites" active={filter === "all"} onClick={() => setFilter("all")} />
                        <StatCard
                            icon={BookOpen}
                            label="With Read about"
                            value={counts.tabs}
                            note="Popup with case-study tabs"
                            active={filter === "tabs"}
                            onClick={() => toggleFilter("tabs")}
                        />
                        <StatCard
                            icon={LayoutGrid}
                            label="Without tabs"
                            value={counts.noTabs}
                            note={counts.noTabs ? "Read about button is hidden" : "All have tabs"}
                            active={filter === "noTabs"}
                            onClick={() => toggleFilter("noTabs")}
                        />
                        <StatCard icon={Layers} label="Total tabs" value={counts.totalTabs} note={`Up to ${MAX_TABS} per website`} />
                    </StatGrid>
                )
            )}

            {/* Toolbar */}
            {items.length > 0 && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="w-full sm:max-w-sm">
                        <SearchField value={query} onChange={setQuery} placeholder="Search by name or URL" label="Search portfolio" />
                    </div>
                    <div className="[&>div]:mt-0">
                        <FilterPills filters={FILTERS} active={filter} counts={counts} onChange={setFilter} label="Filter portfolio" />
                    </div>
                </div>
            )}

            {/* Content */}
            <div className="mt-5">
                {loading ? (
                    <ul className={GRID}>
                        {Array.from({ length: 3 }).map((_, i) => (
                            <li key={i} className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
                                <Skeleton className="aspect-[16/10] rounded-none" />
                                <div className="p-4 space-y-2">
                                    <Skeleton className="h-4 w-2/3" />
                                    <Skeleton className="h-3 w-1/2" />
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : items.length === 0 ? (
                    <EmptyState icon={Globe} title="No websites yet" description="Add your first website to show the portfolio section." action={newButton} />
                ) : filtered.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-stone-300">
                        <NoMatches
                            hint={query ? `No websites match “${query}”.` : "No websites in this group."}
                            onClear={() => {
                                setQuery("");
                                setFilter("all");
                            }}
                        />
                    </div>
                ) : (
                    <ul className={GRID}>
                        {filtered.map((item) => (
                            <PortfolioCard key={item._id} item={item} onEdit={setEditing} onDelete={handleDelete} />
                        ))}
                    </ul>
                )}
            </div>

            {editing && <PortfolioDialog initial={editing} onClose={closeDialog} onSaved={handleSaved} onToast={setToast} />}
            <Snackbar toast={toast} onClose={closeToast} />
        </div>
    );
};

export default PortfolioManager;
