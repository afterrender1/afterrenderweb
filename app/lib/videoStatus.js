// Labels and colors for video statuses, shared by the customer, editor and admin screens. Pure.

export const STATUS_META = {
    queued: { label: "Queued", client: "In queue", dot: "bg-stone-400", tone: "text-stone-600" },
    editing: { label: "Editing", client: "Editing", dot: "bg-blue-500", tone: "text-blue-700" },
    review: { label: "In review", client: "Ready for review", dot: "bg-amber-500", tone: "text-amber-700" },
    changes: { label: "Changes", client: "Changes requested", dot: "bg-orange-500", tone: "text-orange-700" },
    delivered: { label: "Delivered", client: "Delivered", dot: "bg-emerald-500", tone: "text-emerald-700" },
    cancelled: { label: "Cancelled", client: "Cancelled", dot: "bg-stone-300", tone: "text-stone-500" },
};

export const BOARD_COLUMNS = ["queued", "editing", "changes", "review", "delivered"];

// Not delivered or cancelled, and past its due date (review counts as on time: the editor has delivered)
export const isLate = (v, now = Date.now()) => ["queued", "editing", "changes"].includes(v.status) && new Date(v.dueAt).getTime() < now;

// Local-time date and time, in the viewer's own time zone
export const localDateTime = (value) =>
    value ? new Date(value).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
export const localDate = (value) => (value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—");

// "in 5h", "2d late", "due today"
export function dueText(v, now = Date.now()) {
    const ms = new Date(v.dueAt).getTime() - now;
    const abs = Math.abs(ms);
    const span = abs < 3600000 ? `${Math.max(1, Math.round(abs / 60000))}m` : abs < 86400000 ? `${Math.round(abs / 3600000)}h` : `${Math.round(abs / 86400000)}d`;
    return ms < 0 ? `${span} late` : `in ${span}`;
}

// datetime-local input value for a date, in local time
export const toLocalInput = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
