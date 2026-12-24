"use client";
import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/home/ui";
import { getCachedBlogs } from "@/app/lib/blogCache";
import { toPlainText, readMinutes } from "@/app/lib/plainText";


// Preferred tab order; any other category that has posts is listed after these
const CATEGORY_ORDER = ["Design", "Technology", "Innovation", "Development"];


// UTC (like the post page) so the server-rendered date and the browser's always match
const formatDate = (value) => {
    const d = new Date(value);
    return Number.isNaN(d.getTime())
        ? ""
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
};

// Adds the derived fields the cards need once, instead of on every render.
// Server-loaded posts (getBlogList) already carry `plainText` and `minutes`; API posts have `content`.
const preparePost = (blog) => {
    const text = blog.plainText ?? toPlainText(blog.content);
    return {
        id: blog._id,
        slug: blog.slug,
        title: blog.title,
        image: blog.image,
        category: blog.category?.trim() || "General",
        date: formatDate(blog.createdAt),
        excerpt: blog.excerpt?.trim() || text,
        minutes: blog.minutes ?? readMinutes(text),
    };
};

const Meta = ({ post }) => (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-white/55">
        <span className="font-medium text-ar-coral">{post.category}</span>
        <span aria-hidden="true">·</span>
        {post.date && (
            <>
                <time>{post.date}</time>
                <span aria-hidden="true">·</span>
            </>
        )}
        <span>{post.minutes} min read</span>
    </p>
);

const Cover = ({ post, sizes, priority = false }) =>
    post.image ? (
        <Image
            src={post.image}
            alt={post.title}
            fill
            sizes={sizes}
            priority={priority}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
    ) : (
        <div className="absolute inset-0 grid place-items-center bg-[#120a12]">
            <Image src="/logos/logoxar.png" alt="" width={40} height={40} className="opacity-30" />
        </div>
    );

const FeaturedPost = ({ post }) => (
    <Link
        href={`/blog/${post.slug}`}
        className="group grid md:grid-cols-[1.15fr_1fr] gap-5 md:gap-8 items-center rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0b0710]"
    >
        <div className="relative aspect-video overflow-hidden rounded-[22px] border border-white/15 bg-ar-surface">
            <Cover post={post} sizes="(min-width: 1024px) 620px, (min-width: 768px) 55vw, 100vw" priority />
        </div>
        <div className="min-w-0">
            <p className="mb-3 text-[13px] font-medium uppercase tracking-[0.14em] text-white/55">Latest post</p>
            <h2 className="text-[30px] font-light leading-[1.15] tracking-[-0.03em] text-white transition-colors group-hover:text-white/80 sm:text-[38px]">
                {post.title}
            </h2>
            <p className="mt-4 line-clamp-3 text-[16.5px] font-light leading-[1.6] text-white/70">{post.excerpt}</p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <Meta post={post} />
                <span className="inline-flex items-center gap-1.5 text-[15px] font-medium text-white">
                    Read article
                    <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
            </div>
        </div>
    </Link>
);

const PostCard = ({ post }) => (
    <Link
        href={`/blog/${post.slug}`}
        className="group flex flex-col min-w-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0b0710]"
    >
        <div className="relative aspect-video overflow-hidden rounded-[22px] border border-white/15 bg-ar-surface">
            <Cover post={post} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" />
        </div>
        <div className="pt-4 flex flex-col flex-1">
            <Meta post={post} />
            <h3 className="mt-2.5 text-[22px] font-light leading-[1.25] tracking-[-0.02em] text-white transition-colors group-hover:text-white/80">
                {post.title}
            </h3>
            <p className="mt-2.5 line-clamp-3 text-[15.5px] font-light leading-[1.55] text-white/65">{post.excerpt}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-[14.5px] font-medium text-white/90">
                Read article
                <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
        </div>
    </Link>
);

const CardSkeleton = () => (
    <div className="animate-pulse">
        <div className="aspect-video rounded-xl bg-white/5" />
        <div className="mt-4 h-3 w-1/3 rounded bg-white/5" />
        <div className="mt-3 h-5 w-5/6 rounded bg-white/5" />
        <div className="mt-2 h-4 w-full rounded bg-white/5" />
        <div className="mt-1.5 h-4 w-2/3 rounded bg-white/5" />
    </div>
);

// `initialBlogs`: posts loaded on the server (app/blogs/page.jsx), so they are in the HTML for
// visitors and crawlers. Only when the server couldn't load them (null) does the list fetch in the browser.
const AllBlogs = ({ initialBlogs = null }) => {
    const [blogs, setBlogs] = useState(initialBlogs); // null = loading
    const [failed, setFailed] = useState(false);
    const [activeCategory, setActiveCategory] = useState("All");

    useEffect(() => {
        if (initialBlogs) return;
        let cancelled = false;
        getCachedBlogs()
            .then((data) => {
                if (!cancelled) setBlogs(Array.isArray(data) ? data : []);
            })
            .catch(() => {
                if (!cancelled) {
                    setFailed(true);
                    setBlogs([]);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [initialBlogs]);

    // Newest first, whatever order the API returns
    const posts = useMemo(
        () =>
            (blogs || [])
                .filter((b) => b?.slug && b?.title)
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                .map(preparePost),
        [blogs]
    );

    // Only categories that actually have posts, with their counts
    const categories = useMemo(() => {
        const counts = new Map();
        posts.forEach((p) => counts.set(p.category, (counts.get(p.category) || 0) + 1));
        const known = CATEGORY_ORDER.filter((c) => counts.has(c));
        const others = [...counts.keys()].filter((c) => !CATEGORY_ORDER.includes(c)).sort();
        return [{ name: "All", count: posts.length }, ...[...known, ...others].map((name) => ({ name, count: counts.get(name) }))];
    }, [posts]);

    const visible = activeCategory === "All" ? posts : posts.filter((p) => p.category === activeCategory);
    // The newest post gets the large slot only on the unfiltered view
    const featured = activeCategory === "All" ? visible[0] : null;
    const rest = featured ? visible.slice(1) : visible;
    const loading = blogs === null;

    return (
        <Container className="pt-16 lg:pt-[90px]">
                {/* Category filter */}
                {posts.length > 0 && (
                    <nav aria-label="Filter by category" className="border-b border-white/15">
                        <ul className="-mb-px flex gap-5 sm:gap-7 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {categories.map(({ name, count }) => {
                                const active = activeCategory === name;
                                return (
                                    <li key={name} className="shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => setActiveCategory(name)}
                                            aria-pressed={active}
                                            className={`flex items-center gap-1.5 pb-3.5 text-[15px] border-b-2 transition-colors cursor-pointer outline-none focus-visible:text-white ${
                                                active
                                                    ? "border-ar-coral text-white font-medium"
                                                    : "border-transparent text-white/55 hover:text-white"
                                            }`}
                                        >
                                            {name}
                                            <span className={`text-xs tabular-nums ${active ? "text-white/60" : "text-white/35"}`}>{count}</span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>
                )}

                {/* Posts */}
                <section className="mt-10 sm:mt-12" aria-live="polite">
                    {loading ? (
                        <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                            {Array.from({ length: 3 }).map((_, i) => (
                                <CardSkeleton key={i} />
                            ))}
                        </div>
                    ) : failed ? (
                        <p className="py-16 text-center text-[15px] text-white/60">
                            Couldn&apos;t load the posts right now. Please refresh the page to try again.
                        </p>
                    ) : visible.length === 0 ? (
                        <p className="py-16 text-center text-[15px] text-white/60">No posts here yet. Check back soon.</p>
                    ) : (
                        <>
                            {featured && <FeaturedPost post={featured} />}
                            {rest.length > 0 && (
                                <div
                                    className={`grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 ${
                                        featured ? "mt-12 sm:mt-16 pt-12 sm:pt-16 border-t border-white/15" : ""
                                    }`}
                                >
                                    {rest.map((post) => (
                                        <PostCard key={post.id} post={post} />
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </section>
        </Container>
    );
};

export default AllBlogs;
