import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import SiteShell from "@/components/home/SiteShell";
import PageHero from "@/components/home/PageHero";
import { CALENDLY_URL, Container, btnGhost, btnPrimary } from "@/components/home/ui";
import { ReadingProgress, CopyLinkButton } from "@/components/BlogPostClient";
import { sanitizeBlogHtml, toExcerpt } from "@/app/lib/blogContent";
import { getBlogBySlug, getRecentBlogs } from "@/app/lib/blogs";
import { toPlainText, readMinutes } from "@/app/lib/plainText";
import { OG_IMAGE } from "@/app/lib/seo";

// Same base as metadataBase in app/layout.js
const SITE_URL = "https://www.afterrender.com";
// Pages are cached and rebuilt at most once an hour; editing or deleting a post refreshes it right away
export const revalidate = 3600;

const formatDate = (iso, month = "long") => {
    const d = new Date(iso);
    return iso && !Number.isNaN(d.getTime())
        ? d.toLocaleDateString("en-US", { month, day: "numeric", year: "numeric", timeZone: "UTC" })
        : "";
};

const describe = (blog) => blog.excerpt || toExcerpt(blog.content) || toPlainText(blog.content).slice(0, 160);

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const blog = await getBlogBySlug(slug);
    if (!blog) return { title: "Post not found", robots: { index: false } };

    const description = describe(blog);
    const path = `/blog/${blog.slug}`;
    // Posts without a cover use the site's social card (this openGraph replaces the layout's, image included)
    const images = blog.image ? [{ url: blog.image, alt: blog.title }] : [{ ...OG_IMAGE, alt: blog.title }];

    return {
        // The root layout adds " | AfterRender"
        title: blog.title,
        description,
        keywords: blog.tags.length ? blog.tags.join(", ") : undefined,
        authors: [{ name: blog.author }],
        alternates: { canonical: path },
        openGraph: {
            title: blog.title,
            description,
            type: "article",
            url: path,
            siteName: "AfterRender",
            locale: "en_US",
            images,
            publishedTime: blog.createdAt || undefined,
            modifiedTime: blog.updatedAt || undefined,
            authors: [blog.author],
            tags: blog.tags.length ? blog.tags : undefined,
        },
        twitter: {
            card: "summary_large_image",
            title: blog.title,
            description,
            images: images.map((image) => image.url),
        },
    };
}

// Old posts are markdown. Rendered inside .blog-content so they get the same typography as html posts.
const MarkdownBody = ({ content }) => (
    <ReactMarkdown
        rehypePlugins={[rehypeRaw]}
        components={{
            // Bare spans in old posts were used as blue highlights; styled spans keep their own look.
            // `node` is pulled out so it isn't spread onto the DOM element.
            span: ({ node, className, style, ...props }) => (
                <span {...props} className={className || (style ? undefined : "font-semibold text-ar-coral")} style={style} />
            ),
        }}
    >
        {content}
    </ReactMarkdown>
);

const RelatedCard = ({ post }) => (
    <Link
        href={`/blog/${post.slug}`}
        className="group flex flex-col min-w-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0b0710]"
    >
        <div className="relative aspect-video overflow-hidden rounded-[22px] border border-white/15 bg-ar-surface">
            {post.image ? (
                <Image
                    src={post.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
            ) : (
                <div className="absolute inset-0 grid place-items-center">
                    <Image src="/logos/logoxar.png" alt="" width={40} height={40} className="opacity-30" />
                </div>
            )}
        </div>
        <p className="mt-4 text-[13px] text-white/55">
            {post.category && <span className="font-medium text-ar-coral">{post.category}</span>}
            {post.category && post.createdAt && <span aria-hidden="true"> · </span>}
            {post.createdAt && <time dateTime={post.createdAt}>{formatDate(post.createdAt, "short")}</time>}
        </p>
        <h3 className="mt-2.5 text-[22px] font-light leading-[1.25] tracking-[-0.02em] text-white transition-colors group-hover:text-white/80">
            {post.title}
        </h3>
    </Link>
);

export default async function BlogDetail({ params }) {
    const { slug } = await params;
    const blog = await getBlogBySlug(slug);
    if (!blog) notFound();

    const related = await getRecentBlogs(blog.slug, 3);
    const minutes = readMinutes(toPlainText(blog.content));
    const published = formatDate(blog.createdAt);
    const url = `${SITE_URL}/blog/${blog.slug}`;
    const shareText = encodeURIComponent(blog.title);
    const shareUrl = encodeURIComponent(url);

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: blog.title,
        description: describe(blog),
        image: blog.image ? [blog.image] : undefined,
        datePublished: blog.createdAt || undefined,
        dateModified: blog.updatedAt || blog.createdAt || undefined,
        author: { "@type": "Organization", name: "AfterRender", url: SITE_URL },
        publisher: { "@type": "Organization", name: "AfterRender", url: SITE_URL },
        mainEntityOfPage: url,
        keywords: blog.tags.length ? blog.tags.join(", ") : undefined,
    };

    const pillLink =
        "inline-flex items-center gap-1.5 h-10 px-4 rounded-full border border-white/20 text-[13.5px] font-medium text-white/80 hover:border-white/45 hover:text-white transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-white/60";

    return (
        <SiteShell
            before={
                <>
                    <ReadingProgress />
                    <script
                        type="application/ld+json"
                        // "<" is escaped so the JSON can never close the script tag
                        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
                    />
                </>
            }
        >
            <div className="text-white/75">
                <article>
                    {/* Header */}
                    <PageHero labelledBy="post-title">
                    <header className="w-full max-w-[820px]">
                        <Link
                            href="/blogs"
                            className="inline-flex items-center gap-1.5 text-[15px] text-white/60 hover:text-white transition-colors outline-none focus-visible:text-white"
                        >
                            <ArrowLeft size={15} />
                            All posts
                        </Link>

                        <p className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] text-white/60">
                            {blog.category && (
                                <>
                                    <span className="font-medium text-ar-coral">{blog.category}</span>
                                    <span aria-hidden="true">·</span>
                                </>
                            )}
                            <span>{minutes} min read</span>
                        </p>

                        <h1 id="post-title" className="mt-4 text-[34px] font-light leading-[1.12] tracking-[-0.04em] text-white sm:text-[48px] lg:text-[58px]">
                            {blog.title}
                        </h1>

                        <div className="mt-6 flex items-center gap-3">
                            <span className="grid place-items-center size-10 shrink-0 rounded-full border border-white/15 bg-[#0b0710]/60">
                                <Image src="/logos/logoxar.png" alt="" width={22} height={22} className="object-contain" />
                            </span>
                            <div className="text-[14.5px] leading-tight">
                                <p className="font-medium text-white">{blog.author}</p>
                                {published && (
                                    <p className="mt-1 text-white/55">
                                        <time dateTime={blog.createdAt}>{published}</time>
                                    </p>
                                )}
                            </div>
                        </div>
                    </header>
                    </PageHero>

                    {/* Cover image */}
                    {blog.image && (
                        <Container className="mt-10 sm:mt-14">
                            <div className="relative mx-auto aspect-video max-w-[1040px] overflow-hidden rounded-[22px] border border-white/15 bg-ar-surface sm:rounded-[28px]">
                                <Image
                                    src={blog.image}
                                    alt={blog.title}
                                    fill
                                    priority
                                    sizes="(min-width: 1024px) 976px, 100vw"
                                    className="object-cover"
                                />
                            </div>
                        </Container>
                    )}

                    {/* Body */}
                    <div className="max-w-[720px] mx-auto px-4 sm:px-6 mt-10 sm:mt-14">
                        {blog.contentFormat === "html" ? (
                            // Sanitized when saved; sanitized again here as defense in depth
                            <div
                                className="blog-content text-[17px] sm:text-[18px] leading-[1.8] text-white/75"
                                dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(blog.content) }}
                            />
                        ) : (
                            <div className="blog-content text-[17px] sm:text-[18px] leading-[1.8] text-white/75">
                                <MarkdownBody content={blog.content} />
                            </div>
                        )}

                        {/* Tags + share */}
                        <div className="mt-14 pt-8 border-t border-white/15 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                            {blog.tags.length > 0 ? (
                                <ul className="flex flex-wrap gap-2" aria-label="Tags">
                                    {blog.tags.map((tag) => (
                                        <li key={tag} className="inline-flex h-[30px] items-center rounded-lg bg-ar-chip px-3 text-[13px] text-white/80">
                                            #{tag}
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <span />
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="mr-1 text-[13.5px] text-white/55">Share</span>
                                <a
                                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={pillLink}
                                >
                                    LinkedIn
                                </a>
                                <a
                                    href={`https://twitter.com/intent/tweet?url=${shareUrl}&text=${shareText}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={pillLink}
                                >
                                    X
                                </a>
                                <CopyLinkButton url={url} className={pillLink} />
                            </div>
                        </div>

                        {/* Call to action */}
                        <aside className="mt-12 rounded-[28px] border border-white/25 bg-[linear-gradient(120deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)] p-7 sm:p-9">
                            <div className="flex items-center gap-3">
                                <Image src="/logos/logoxar.png" alt="" width={28} height={28} className="object-contain" />
                                <p className="text-[14.5px] font-medium text-white">AfterRender</p>
                            </div>
                            <p className="ar-display mt-5 text-[30px] sm:text-[36px]">
                                Want help putting this into practice?
                            </p>
                            <p className="mt-3 text-[16px] font-light leading-[1.6] text-white/75">
                                We&apos;re a creative studio for video editing, design and websites. Tell us about your project on a free call.
                            </p>
                            <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
                                <a
                                    href={CALENDLY_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={btnPrimary}
                                >
                                    Book a free call
                                    <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-0.5" />
                                </a>
                                <Link
                                    href="/our-work"
                                    className={btnGhost}
                                >
                                    See our work
                                </Link>
                            </div>
                        </aside>
                    </div>
                </article>

                {/* Keep reading */}
                {related.length > 0 && (
                    <Container as="section" aria-labelledby="keep-reading" className="mt-24 lg:mt-[120px]">
                    <div className="border-t border-white/20 pt-12 sm:pt-16">
                        <div className="flex items-end justify-between gap-4">
                            <h2 id="keep-reading" className="ar-display text-[36px] sm:text-[48px]">Keep <strong>Reading.</strong></h2>
                            <Link href="/blogs" className="inline-flex items-center gap-1.5 text-[15px] text-white/65 hover:text-white transition-colors">
                                All posts
                                <ArrowRight size={14} />
                            </Link>
                        </div>
                        <div className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                            {related.map((post) => (
                                <RelatedCard key={post.id} post={post} />
                            ))}
                        </div>
                    </div>
                    </Container>
                )}
            </div>
        </SiteShell>
    );
}
