import mongoose from "mongoose";
import { ObjectId } from "mongodb";
import dbConnect from "@/app/lib/db";
import EditItem from "@/app/models/EditItem";
import { fail, ok, isAdmin, handleError } from "@/app/lib/adminApi";
import { validateEditItem } from "@/app/lib/editItems";

// Share something with a customer on their "My videos" page (Shared files)
export async function POST(req, { params }) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        if (!ObjectId.isValid(id)) return fail(404, "User not found");
        const { data, errors } = validateEditItem(await req.json().catch(() => ({})));
        if (Object.keys(errors).length) return fail(400, "Please check the highlighted fields.", { errors });

        await dbConnect();
        const exists = await mongoose.connection.db.collection("user").countDocuments({ _id: new ObjectId(id) });
        if (!exists) return fail(404, "User not found");
        const item = await EditItem.create({ userId: id, ...data });
        return ok({ item: { ...item.toObject(), _id: String(item._id) } });
    } catch (err) {
        return handleError(err, "POST /api/admin/users/[id]/edits");
    }
}
