import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import dbConnect from "@/app/lib/db";
import cloudinary from "@/app/lib/cloudinary";
import { uploadFolder } from "@/app/lib/cloudinaryNamespace";
import Blog from "@/app/models/Post"
import slugify from "slugify"
import { isAdminRequest } from "@/app/lib/adminAuth";
import { sanitizeBlogHtml, toExcerpt } from "@/app/lib/blogContent";


export async function POST(req) {
    if (!(await isAdminRequest(req))) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
        await dbConnect();
        const body = await req.json();
        const { title, image, author, category, tags } = body;
        let { content } = body;
        const isHtml = body.contentFormat === "html";
        let excerpt = "";
        if (isHtml) {
            content = sanitizeBlogHtml(content);
            excerpt = toExcerpt(content);
            if (!excerpt) {
                return NextResponse.json({ success: false, error: "Content cannot be empty" }, { status: 400 });
            }
        }
        const slug = slugify(title, {
            lower: true,
            strict: true
        })
        let imageUrl = "";

        if (image && image.startsWith("data:image")) {
            console.log("Uploading to Cloudinary...");

            const uploadResponse = await cloudinary.uploader.upload(image, {
                folder: uploadFolder("blogs"),
                resource_type: "auto",
            });

            imageUrl = uploadResponse.secure_url;
            console.log("Upload Success URL:", imageUrl);
        } else {
            console.log("No valid image data found in request");
        }

        const newBlog = await Blog.create({
            title,
            slug,
            content,
            contentFormat: isHtml ? "html" : "markdown",
            excerpt,
            category,
            tags,
            image: imageUrl, // DB mein URL jayega
            author: author || "Admin",
        });

        // The blog list and the sitemap are cached; show the new post right away
        revalidatePath("/blogs");
        revalidatePath("/sitemap.xml");

        return NextResponse.json({ success: true, blog: newBlog });
    } catch (err) {
        console.error("Error in POST /api/blogs:", err);
        return NextResponse.json(
            { success: false, error: err.message },
            { status: 500 }
        );
    }
}

export async function GET(req) {
    try {
        await dbConnect();

        const { searchParams } = new URL(req.url);
        const slug = searchParams.get("slug");

        // ✅ Single blog
        if (slug) {
            const blog = await Blog.findOne({ slug });
            if (!blog) {
                return NextResponse.json({ success: false }, { status: 404 });
            }
            return NextResponse.json({ success: true, blog });
        }

        // ✅ All blogs
        const blogs = await Blog.find().sort({ createdAt: -1 });
        return NextResponse.json({ success: true, blogs });

    } catch (err) {
        return NextResponse.json(
            { success: false, error: err.message },
            { status: 500 }
        );
    }
}
