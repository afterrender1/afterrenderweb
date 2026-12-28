import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import dbConnect from "@/app/lib/db";
import cloudinary from "@/app/lib/cloudinary";
import { uploadFolder } from "@/app/lib/cloudinaryNamespace";
import Blog from "@/app/models/Post";
import slugify from "slugify";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { sanitizeBlogHtml, toExcerpt } from "@/app/lib/blogContent";

export async function PUT(req, { params }) {
    if (!(await isAdminRequest(req))) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        await dbConnect();
        const { id } = await params;
        const body = await req.json();
        const { title, image, category, tags } = body;
        let { content } = body;
        const isHtml = body.contentFormat === "html";
        let excerpt;
        if (isHtml) {
            content = sanitizeBlogHtml(content);
            excerpt = toExcerpt(content);
            if (!excerpt) {
                return NextResponse.json({ success: false, message: "Content cannot be empty" }, { status: 400 });
            }
        }

        // 1. Validate ID exists (and is a real id, so the query never throws a cast error)
        if (!id) {
            return NextResponse.json({ success: false, message: "ID is required" }, { status: 400 });
        }
        if (!isValidObjectId(id)) {
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }

        const existingBlog = await Blog.findById(id);
        if (!existingBlog) {
            return NextResponse.json({ success: false, message: "Blog not found" }, { status: 404 });
        }

        let imageUrl = existingBlog.image;

        // 2. Handle Cloudinary Upload if image is a new base64 string
        if (image && image.startsWith("data:image")) {
            const uploadResponse = await cloudinary.uploader.upload(image, {
                folder: uploadFolder("blogs"),
                resource_type: "auto",
            });
            imageUrl = uploadResponse.secure_url;
        } else if (image) {
            // If it's just a URL string, keep it as is
            imageUrl = image;
        }

        // 3. Update Slug if title changed
        const updatedSlug = title
            ? slugify(title, { lower: true, strict: true })
            : existingBlog.slug;

        // 4. Perform Update
        const updatedBlog = await Blog.findByIdAndUpdate(
            id,
            {
                title: title || existingBlog.title,
                slug: updatedSlug,
                content: content || existingBlog.content,
                // Only switch format when new html content was sent, so old posts stay markdown
                ...(isHtml ? { contentFormat: "html", excerpt } : {}),
                category: category || existingBlog.category,
                tags: tags || existingBlog.tags,
                image: imageUrl,
            },
            { new: true }
        );

        // The post page is cached; refresh it (and the old URL if the title, and so the slug, changed)
        revalidatePath(`/blog/${updatedSlug}`);
        if (existingBlog.slug && existingBlog.slug !== updatedSlug) revalidatePath(`/blog/${existingBlog.slug}`);
        // Title/cover/slug show in the blog list and the sitemap too
        revalidatePath("/blogs");
        revalidatePath("/sitemap.xml");

        return NextResponse.json({
            success: true,
            blog: updatedBlog,
        });

    } catch (err) {
        console.error("Update Error:", err);
        return NextResponse.json(
            { success: false, error: err.message },
            { status: 500 }
        );
    }
}