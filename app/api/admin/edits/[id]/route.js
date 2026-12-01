import dbConnect from "@/app/lib/db";
import EditItem from "@/app/models/EditItem";
import { fail, ok, isAdmin, validId, handleError } from "@/app/lib/adminApi";

export async function DELETE(req, { params }) {
    if (!(await isAdmin(req))) return fail(401, "Unauthorized");
    try {
        const { id } = await params;
        if (!validId(id)) return fail(404, "Item not found");
        await dbConnect();
        const item = await EditItem.findByIdAndDelete(id);
        if (!item) return fail(404, "Item not found");
        return ok();
    } catch (err) {
        return handleError(err, "DELETE /api/admin/edits/[id]");
    }
}
