"use client";
import React, { useState, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { Loader2, Pencil, Trash2, Settings2, AlertCircle, ExternalLink, FileText } from "lucide-react";
import {
    Modal,
    ModalHeader,
    ModalBody,
    ModalFooter,
    modalPanel,
    Skeleton,
    SearchField,
    Chip,
    inputClass,
    labelClass,
    primaryBtn,
    secondaryBtn,
    ghostBtn,
    iconBtn,
    iconBtnDanger,
} from "./admin/ui";
import { useBlogs, setList } from "./admin/hooks";

// Loaded on demand so the editor never ships in a public bundle
const RichTextEditor = dynamic(() => import("./admin/RichTextEditor"), {
    ssr: false,
    loading: () => <div className="min-h-[360px] rounded-lg bg-stone-100 animate-pulse" />,
});

const escapeHtml = (str) =>
    str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Old posts are Markdown; load them as plain paragraphs so they can be re-saved as html
const markdownToParagraphs = (md) =>
    md
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter(Boolean)
        .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
        .join("");

// Card/list preview: html posts store an excerpt, old posts fall back to stripped text
const previewText = (blog) =>
    blog.excerpt || String(blog.content || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const formatDate = (value) => (value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const dangerSolidBtn = primaryBtn.replace("bg-stone-900 text-stone-50 hover:bg-stone-800", "bg-red-600 text-white hover:bg-red-700");

// `onToast` shows results in the page's bottom-right toast
const DeleteBlogPostModel = ({ onToast = () => {} }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    // Cached by SWR; only fetched while the manage modal is open
    const { list: blogs, isLoading: loading, mutate } = useBlogs(isOpen);
    const [updating, setUpdating] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [confirmBlog, setConfirmBlog] = useState(null);
    const [query, setQuery] = useState("");

    const [selectedBlog, setSelectedBlog] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [editContent, setEditContent] = useState("");
    const [converted, setConverted] = useState(false);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return blogs;
        return blogs.filter((b) => [b.title, b.category, ...(b.tags || [])].some((v) => String(v || "").toLowerCase().includes(q)));
    }, [blogs, query]);

    const handleDelete = async (blog) => {
        const id = blog._id;
        setDeletingId(id);
        try {
            const res = await fetch(`/api/blog/delete-blog/${id}`, { method: "DELETE" });
            if (res.ok) {
                setList(mutate, "blogs", (prev) => prev.filter((b) => b._id !== id));
                onToast({ type: "success", title: "Post deleted", message: `“${blog.title}” was removed from the blog.` });
                setConfirmBlog(null);
            } else {
                onToast({ type: "error", title: "Post not deleted", message: res.status === 401 ? "Your session expired — please log in again." : `The server refused the request (${res.status}).` });
            }
        } catch {
            onToast({ type: "error", title: "Post not deleted", message: "Network error — check your connection and try again." });
        } finally {
            setDeletingId(null);
        }
    };

    const openEditModal = (blog) => {
        setSelectedBlog(blog);
        setEditTitle(blog.title);
        const isHtml = blog.contentFormat === "html";
        setEditContent(isHtml ? blog.content : markdownToParagraphs(blog.content || ""));
        setConverted(!isHtml);
        setIsEditOpen(true);
    };

    const handleUpdate = async () => {
        if (!editTitle || !editContent) return onToast({ type: "error", title: "Can't save yet", message: "The title and content can't be empty." });
        setUpdating(true);
        try {
            const res = await fetch(`/api/blog/update-blog/${selectedBlog._id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: selectedBlog._id,
                    title: editTitle,
                    content: editContent,
                    contentFormat: "html",
                }),
            });

            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
                setList(mutate, "blogs", (prev) =>
                    prev.map((blog) => (blog._id === selectedBlog._id ? data.blog : blog))
                );
                setIsEditOpen(false);
                onToast({
                    type: "success",
                    title: "Post updated",
                    message: `Changes to “${data.blog?.title || editTitle}” are live.`,
                    action: data.blog?.slug ? { label: "View post", href: `/blog/${data.blog.slug}` } : undefined,
                });
            } else {
                onToast({ type: "error", title: "Changes not saved", message: data.message || data.error || "Update failed" });
            }
        } catch {
            onToast({ type: "error", title: "Changes not saved", message: "Network error — check your connection and try again." });
        } finally {
            setUpdating(false);
        }
    };

    const closeList = useCallback(() => setIsOpen(false), []);
    const closeEdit = useCallback(() => {
        if (!updating) setIsEditOpen(false);
    }, [updating]);
    const closeConfirm = useCallback(() => {
        if (!deletingId) setConfirmBlog(null);
    }, [deletingId]);

    return (
        <div className="flex">
            <button type="button" onClick={() => setIsOpen(true)} className={`${secondaryBtn} !h-10 !rounded-lg w-full sm:w-auto`}>
                <Settings2 size={16} />
                Manage blogs
            </button>

            {/* Manage list; hidden while a post is being edited so Escape only closes the top dialog */}
            {isOpen && !isEditOpen && (
                <Modal onClose={closeList} className="sm:max-w-2xl">
                    <div className={`${modalPanel} sm:h-auto sm:max-h-[84dvh]`}>
                        <ModalHeader title={`Manage blogs${blogs.length ? ` (${blogs.length})` : ""}`} onClose={closeList} />

                        {!loading && blogs.length > 0 && (
                            <div className="px-4 sm:px-6 pt-4 pb-1 shrink-0">
                                <SearchField value={query} onChange={setQuery} placeholder="Search title, category, tag" label="Search posts" />
                            </div>
                        )}

                        <ModalBody className="!px-2 sm:!px-3 !py-2">
                            {loading ? (
                                <div className="space-y-2 p-2">
                                    {Array.from({ length: 4 }).map((_, i) => (
                                        <Skeleton key={i} className="h-[72px] w-full rounded-xl" />
                                    ))}
                                </div>
                            ) : blogs.length === 0 ? (
                                <p className="py-14 text-center text-sm text-stone-500">No blog posts yet.</p>
                            ) : visible.length === 0 ? (
                                <p className="py-14 text-center text-sm text-stone-500">No posts match “{query}”.</p>
                            ) : (
                                <ul className="space-y-0.5">
                                    {visible.map((blog) => (
                                        <li key={blog._id} className="flex items-center gap-3 p-2 sm:p-3 rounded-xl hover:bg-stone-50 transition-colors">
                                            {blog.image ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={blog.image} alt="" loading="lazy" className="hidden sm:block w-20 aspect-video shrink-0 rounded-lg object-cover border border-stone-200 bg-stone-100" />
                                            ) : (
                                                <span aria-hidden="true" className="hidden sm:grid w-20 aspect-video shrink-0 place-items-center rounded-lg border border-stone-200 bg-stone-50 text-stone-300">
                                                    <FileText size={18} />
                                                </span>
                                            )}
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-semibold text-stone-900 text-sm truncate" title={blog.title}>
                                                    {blog.title}
                                                </h3>
                                                <p className="text-stone-500 text-xs mt-0.5 line-clamp-1 break-all">{previewText(blog)}</p>
                                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                                    {blog.category && <Chip dot="bg-stone-400">{blog.category}</Chip>}
                                                    {blog.createdAt && <span className="text-xs text-stone-400 tabular-nums">{formatDate(blog.createdAt)}</span>}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {blog.slug && (
                                                    <a
                                                        href={`/blog/${blog.slug}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className={iconBtn}
                                                        aria-label={`View ${blog.title}`}
                                                        title="View post"
                                                    >
                                                        <ExternalLink size={15} />
                                                    </a>
                                                )}
                                                {/* Icon buttons on phones, text buttons from sm up */}
                                                <button onClick={() => openEditModal(blog)} className={`${iconBtn} sm:hidden`} aria-label={`Edit ${blog.title}`} title="Edit">
                                                    <Pencil size={15} />
                                                </button>
                                                <button
                                                    onClick={() => setConfirmBlog(blog)}
                                                    disabled={deletingId === blog._id}
                                                    className={`${iconBtnDanger} sm:hidden`}
                                                    aria-label={`Delete ${blog.title}`}
                                                    title="Delete"
                                                >
                                                    {deletingId === blog._id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                                                </button>
                                                <button onClick={() => openEditModal(blog)} className={`${secondaryBtn} !rounded-lg hidden sm:inline-flex`}>
                                                    <Pencil size={14} />
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => setConfirmBlog(blog)}
                                                    disabled={deletingId === blog._id}
                                                    className={`${ghostBtn} !rounded-lg hidden sm:inline-flex text-red-600 hover:bg-red-50`}
                                                >
                                                    {deletingId === blog._id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                                                    Delete
                                                </button>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </ModalBody>

                        <ModalFooter>
                            <button onClick={closeList} className={`${primaryBtn} !rounded-lg`}>
                                Done
                            </button>
                        </ModalFooter>
                    </div>
                </Modal>
            )}

            {/* Delete confirmation (replaces the browser's confirm box) */}
            {confirmBlog && (
                <Modal onClose={closeConfirm} className="sm:max-w-md">
                    <div className={modalPanel}>
                        <ModalHeader title="Delete this post?" onClose={closeConfirm} disabled={Boolean(deletingId)} />
                        <ModalBody>
                            <div className="flex gap-3">
                                <span className="size-10 shrink-0 grid place-items-center rounded-full bg-red-50 text-red-600">
                                    <Trash2 size={18} />
                                </span>
                                <p className="text-sm text-stone-600">
                                    <span className="font-medium text-stone-900">“{confirmBlog.title}”</span> will be removed from the blog permanently. This can&apos;t be undone.
                                </p>
                            </div>
                        </ModalBody>
                        <ModalFooter>
                            <button type="button" onClick={closeConfirm} disabled={Boolean(deletingId)} className={`${secondaryBtn} !rounded-lg`}>
                                Cancel
                            </button>
                            <button type="button" onClick={() => handleDelete(confirmBlog)} disabled={Boolean(deletingId)} className={`${dangerSolidBtn} !rounded-lg`}>
                                {deletingId ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                                {deletingId ? "Deleting…" : "Delete post"}
                            </button>
                        </ModalFooter>
                    </div>
                </Modal>
            )}

            {isEditOpen && (
                <Modal onClose={closeEdit} className="sm:max-w-4xl">
                    <div className={`${modalPanel} h-[92dvh] sm:h-auto`}>
                        <ModalHeader title="Edit post" onClose={closeEdit} disabled={updating} />

                        <ModalBody className="space-y-5">
                            <div>
                                <label htmlFor="edit-title" className={labelClass}>
                                    Title
                                </label>
                                <input id="edit-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className={`${inputClass} sm:!h-10 !rounded-lg`} />
                            </div>
                            <div>
                                <label className={labelClass}>Content</label>
                                {converted && (
                                    <p className="mb-2 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                                        <AlertCircle size={13} className="mt-px shrink-0" />
                                        Converted from Markdown, check formatting.
                                    </p>
                                )}
                                <RichTextEditor value={editContent} onChange={setEditContent} placeholder="Write your post..." />
                            </div>
                        </ModalBody>

                        <ModalFooter>
                            <button onClick={closeEdit} disabled={updating} className={`${ghostBtn} !rounded-lg`}>
                                Cancel
                            </button>
                            <button onClick={handleUpdate} disabled={updating} className={`${primaryBtn} !rounded-lg`}>
                                {updating && <Loader2 size={16} className="animate-spin" />}
                                {updating ? "Saving..." : "Update post"}
                            </button>
                        </ModalFooter>
                    </div>
                </Modal>
            )}
        </div>
    );
};

export default DeleteBlogPostModel;
