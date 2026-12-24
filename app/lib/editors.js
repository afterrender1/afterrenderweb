// Editor accounts and client assignment (server only, admin routes only).
// An editor is a Better Auth user with role "editor". The admin creates it; the editor sets their own
// password from an invite link (a password reset token, so the normal reset page handles it).
// Deactivating sets `blocked` (the existing pause: no new sessions), signs them out and hands their
// clients and unfinished videos to another editor. Their history stays.
import crypto from "node:crypto";
import mongoose from "mongoose";
import { ObjectId } from "mongodb";
import dbConnect from "@/app/lib/db";
import { auth } from "@/app/lib/auth";
import VideoRequest, { OPEN_VIDEO_STATUSES } from "@/app/models/VideoRequest";
import { appOrigin } from "@/app/lib/appUrl";
import { cleanEmail, emailProblem, cleanName, nameProblem } from "@/app/lib/signup";
import { VideoError, findUser, logActivity, sendLater, editorUrl, dashboardUrl } from "@/app/lib/videos";
import * as mails from "@/app/lib/videoEmails";

export const INVITE_HOURS = 72;
export const CAPACITY_MIN = 1;
export const CAPACITY_MAX = 50;
export const DEFAULT_CAPACITY = 4;

const users = () => mongoose.connection.db.collection("user");
const sessions = () => mongoose.connection.db.collection("session");

const cleanCapacity = (value) => {
    const n = Number(value ?? DEFAULT_CAPACITY);
    if (!Number.isInteger(n) || n < CAPACITY_MIN || n > CAPACITY_MAX) throw new VideoError(400, `Daily capacity must be ${CAPACITY_MIN} to ${CAPACITY_MAX} videos.`);
    return n;
};

const getEditor = async (id) => {
    const editor = await findUser(id);
    if (!editor || editor.role !== "editor") throw new VideoError(404, "Editor not found.");
    return editor;
};

// Invite link = single-use password reset token, valid INVITE_HOURS (Better Auth's reset page uses it as is)
async function inviteLink(userId) {
    const ctx = await auth.$context;
    const token = crypto.randomBytes(24).toString("base64url");
    await ctx.internalAdapter.createVerificationValue({ value: String(userId), identifier: `reset-password:${token}`, expiresAt: new Date(Date.now() + INVITE_HOURS * 3600 * 1000) });
    return `${appOrigin()}/reset-password?token=${encodeURIComponent(token)}&invite=1`;
}

async function sendInvite(editor) {
    const url = await inviteLink(editor._id);
    sendLater([{ to: editor.email, ...mails.editorInviteEmail({ name: editor.name, url, hours: INVITE_HOURS }) }]);
}

// Editors with their load: unfinished videos, due today, late, and delivered (first version) in the last 30 days
export async function listEditors(now = new Date()) {
    await dbConnect();
    const editors = await users()
        .find({ role: "editor" }, { projection: { name: 1, email: 1, image: 1, createdAt: 1, blocked: 1, editorCapacity: 1 } })
        .sort({ createdAt: 1 })
        .toArray();
    const ids = editors.map((e) => String(e._id));
    const ids2 = editors.map((e) => e._id);
    const endOfDay = new Date(now.getTime() + 24 * 3600 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
    const [load, clients, accounts] = await Promise.all([
        VideoRequest.aggregate([
            { $match: { editorId: { $in: ids } } },
            {
                $group: {
                    _id: "$editorId",
                    open: { $sum: { $cond: [{ $in: ["$status", OPEN_VIDEO_STATUSES] }, 1, 0] } },
                    inProgress: { $sum: { $cond: [{ $in: ["$status", ["queued", "editing", "changes"]] }, 1, 0] } },
                    dueSoon: { $sum: { $cond: [{ $and: [{ $in: ["$status", ["queued", "editing", "changes"]] }, { $lte: ["$dueAt", endOfDay] }] }, 1, 0] } },
                    late: { $sum: { $cond: [{ $and: [{ $in: ["$status", ["queued", "editing", "changes"]] }, { $lt: ["$dueAt", now] }] }, 1, 0] } },
                    delivered30: { $sum: { $cond: [{ $gte: ["$firstDeliveredAt", monthAgo] }, 1, 0] } },
                },
            },
        ]),
        users()
            .aggregate([{ $match: { editorId: { $in: ids } } }, { $group: { _id: "$editorId", n: { $sum: 1 } } }])
            .toArray(),
        // Has the editor set a password yet?
        mongoose.connection.db
            .collection("account")
            .find({ providerId: "credential", userId: { $in: [...ids, ...ids2] } }, { projection: { userId: 1 } })
            .toArray(),
    ]);
    const loadBy = new Map(load.map((l) => [l._id, l]));
    const clientsBy = new Map(clients.map((c) => [c._id, c.n]));
    const withPassword = new Set(accounts.map((a) => String(a.userId)));
    return editors.map((e) => {
        const id = String(e._id);
        const l = loadBy.get(id) || {};
        return {
            id,
            name: e.name || "",
            email: e.email,
            image: e.image || null,
            createdAt: e.createdAt,
            active: !e.blocked,
            invited: !withPassword.has(id),
            capacity: e.editorCapacity || DEFAULT_CAPACITY,
            clients: clientsBy.get(id) || 0,
            open: l.open || 0,
            inProgress: l.inProgress || 0,
            dueSoon: l.dueSoon || 0,
            late: l.late || 0,
            delivered30: l.delivered30 || 0,
        };
    });
}

export async function createEditor(input = {}) {
    const email = cleanEmail(input.email);
    const name = cleanName(input.name);
    const problem = emailProblem(email) || nameProblem(name);
    if (problem) throw new VideoError(400, problem);
    const capacity = cleanCapacity(input.capacity);

    await dbConnect();
    const ctx = await auth.$context;
    const existing = await ctx.internalAdapter.findUserByEmail(email);
    if (existing?.user) throw new VideoError(409, "An account with this email already exists. Use a different email for the editor.");

    const user = await ctx.internalAdapter.createUser({ email, name, emailVerified: true, role: "editor" });
    // role is set again directly: it never comes from the browser, and this keeps it right whatever the adapter does with input:false fields
    await users().updateOne({ _id: new ObjectId(String(user.id)) }, { $set: { role: "editor", editorCapacity: capacity, updatedAt: new Date() } });
    const editor = await getEditor(user.id);
    try {
        await sendInvite(editor);
    } catch (err) {
        console.error("Editor invite failed:", err);
    }
    await logActivity("editor", `Editor ${name} was added`, { editorId: String(user.id) });
    return { id: String(user.id) };
}

// Admin edits: name, capacity, resend invite, deactivate (with a hand-over editor) or reactivate
export async function updateEditor(id, input = {}) {
    await dbConnect();
    const editor = await getEditor(id);
    const _id = editor._id;
    const set = {};

    if (input.name !== undefined) {
        const name = cleanName(input.name);
        const problem = nameProblem(name);
        if (problem) throw new VideoError(400, problem);
        set.name = name;
    }
    if (input.capacity !== undefined) set.editorCapacity = cleanCapacity(input.capacity);

    if (input.action === "invite") {
        if (editor.blocked) throw new VideoError(409, "Reactivate the editor before sending an invite.");
        await sendInvite(editor);
        return { invited: true };
    }

    if (input.action === "deactivate") {
        if (editor.blocked) throw new VideoError(409, "This editor is already deactivated.");
        let next = null;
        if (input.reassignTo) {
            if (String(input.reassignTo) === String(_id)) throw new VideoError(400, "Pick a different editor to take over.");
            next = await getEditor(input.reassignTo);
            if (next.blocked) throw new VideoError(400, "Pick an active editor to take over.");
        }
        await users().updateOne({ _id }, { $set: { blocked: true, updatedAt: new Date() } });
        await sessions().deleteMany({ userId: { $in: [_id, String(_id)] } });
        const moved = await handOver(String(_id), next);
        await logActivity("editor", `Editor ${editor.name || editor.email} was deactivated${next ? `; work moved to ${next.name || next.email}` : ""}`, { editorId: String(_id) });
        return { deactivated: true, ...moved };
    }

    if (input.action === "reactivate") {
        await users().updateOne({ _id }, { $set: { blocked: false, updatedAt: new Date() } });
        await logActivity("editor", `Editor ${editor.name || editor.email} was reactivated`, { editorId: String(_id) });
        return { reactivated: true };
    }

    if (!Object.keys(set).length) throw new VideoError(400, "Nothing to change.");
    await users().updateOne({ _id }, { $set: { ...set, updatedAt: new Date() } });
    // Keep the name shown on their videos current
    if (set.name) await VideoRequest.updateMany({ editorId: String(_id) }, { $set: { editorName: set.name } });
    return { updated: true };
}

// Moves an editor's clients and unfinished videos to `next` (or leaves them unassigned)
async function handOver(editorId, next) {
    const clientDocs = await users().find({ editorId, role: { $nin: ["admin", "editor"] } }, { projection: { name: 1, email: 1 } }).toArray();
    const nextId = next ? String(next._id) : null;
    await users().updateMany({ editorId }, { $set: { editorId: nextId, updatedAt: new Date() } });
    const videos = await VideoRequest.updateMany(
        { editorId, status: { $in: OPEN_VIDEO_STATUSES } },
        {
            $set: { editorId: nextId, editorName: next?.name || "" },
            $push: { events: { at: new Date(), type: "editor", by: "admin", text: next ? `Moved to ${next.name || next.email}` : "Editor removed" } },
        }
    );
    if (next) {
        sendLater([
            ...clientDocs.map((c) => ({ to: next.email, ...mails.clientAssignedEmail({ name: next.name, client: c, url: editorUrl() }) })),
            ...clientDocs.map((c) => ({ to: c.email, ...mails.editorAssignedEmail({ name: c.name, editorName: next.name || "Your new editor", url: dashboardUrl() }) })),
        ]);
    }
    return { clientsMoved: clientDocs.length, videosMoved: videos.modifiedCount || 0 };
}

// Admin → Clients: picks the client's editor (null removes it). Unfinished videos move with it.
export async function setClientEditor(clientId, editorId) {
    await dbConnect();
    const client = await findUser(clientId);
    if (!client || client.role === "admin" || client.role === "editor") throw new VideoError(404, "Client not found.");
    let editor = null;
    if (editorId) {
        editor = await getEditor(editorId);
        if (editor.blocked) throw new VideoError(400, "This editor is deactivated.");
    }
    const nextId = editor ? String(editor._id) : null;
    if ((client.editorId || null) === nextId) return { unchanged: true };

    await users().updateOne({ _id: client._id }, { $set: { editorId: nextId, updatedAt: new Date() } });
    const moved = await VideoRequest.updateMany(
        { clientId: String(client._id), status: { $in: OPEN_VIDEO_STATUSES } },
        {
            $set: { editorId: nextId, editorName: editor?.name || "" },
            $push: { events: { at: new Date(), type: "editor", by: "admin", text: editor ? `Assigned to ${editor.name || editor.email}` : "Editor removed" } },
        }
    );
    await logActivity("assign", editor ? `${client.name || client.email} was assigned to ${editor.name || editor.email}` : `${client.name || client.email} has no editor now`, {
        clientId: String(client._id),
        editorId: nextId,
    });
    if (editor) {
        sendLater([
            { to: editor.email, ...mails.clientAssignedEmail({ name: editor.name, client, url: editorUrl() }) },
            { to: client.email, ...mails.editorAssignedEmail({ name: client.name, editorName: editor.name || "Your editor", url: dashboardUrl() }) },
        ]);
    }
    return { editorId: nextId, videosMoved: moved.modifiedCount || 0 };
}
