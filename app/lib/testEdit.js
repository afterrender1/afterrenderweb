// The $15 test edit for new clients: one short-form video, 1 revision, delivered in 24 hours. Paid through the
// same manual payment-link flow as every other order, and refunded by hand. Pure (no DB): shared by the
// dashboard, the admin panel and the server.

export const TEST_EDIT = {
    itemId: "test15",
    name: "$15 test edit",
    price: 15,
    format: "short",
    dueHours: 24,
    revisions: 1,
    // A refund can be asked for within this many days of the first delivery ("3 days money-back guarantee")
    refundDays: 3,
};

// Until when the client can ask for a refund: refundDays after the video was first delivered (null before that)
export function refundDeadline(firstDeliveredAt) {
    const at = firstDeliveredAt ? new Date(firstDeliveredAt).getTime() : NaN;
    return Number.isFinite(at) ? new Date(at + TEST_EDIT.refundDays * 24 * 60 * 60 * 1000) : null;
}

// The client's "Not for me, apply for refund" option: a test edit with no refund yet, still inside its window
export const refundOpen = (v, now = new Date()) => isTestVideo(v) && !v.refund && Boolean(v.refundUntil) && now.getTime() < new Date(v.refundUntil).getTime();

// Taken off the first plan or package a client buys after an approved test edit
export const TEST_EDIT_CREDIT = TEST_EDIT.price;

export const REFUND_METHODS = [
    { id: "paypal", label: "PayPal" },
    { id: "wise", label: "Wise" },
    { id: "bank", label: "Bank transfer" },
    { id: "other", label: "Other" },
];
export const REFUND_METHOD_IDS = REFUND_METHODS.map((m) => m.id);
export const refundMethodLabel = (id) => REFUND_METHODS.find((m) => m.id === id)?.label || "Other";

export const REFUND_DETAILS_MAX = 500;
export const REFUND_REASON_MAX = 1000;

export const isTestVideo = (v) => v?.test === true || v?.planRef?.kind === "test";

// Checkout item with the test edit credit taken off its total (never below $0)
export function applyTestCredit(item, credit = 0) {
    const amount = Math.max(0, Math.min(Number(credit) || 0, item?.total || 0));
    if (!item || !amount) return item;
    return { ...item, credit: amount, total: item.total - amount };
}
