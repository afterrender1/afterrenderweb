// Invoice PDF for a payment request (pdf-lib, standard fonts). Server only.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { CONTACT } from "@/app/lib/seo";
import { customerName, formatUsd, requestBillingText } from "@/app/lib/checkout";
import { formatDay } from "@/app/lib/subscriptions";
import { creditLabel, isAdsItemId } from "@/app/lib/adsPlans";

const STATUS_TEXT = { new: "Unpaid", link_sent: "Unpaid", paid: "Paid", cancelled: "Cancelled" };

// Standard PDF fonts only cover basic Latin: swap the few characters we use that they can't draw
const safe = (value) =>
    String(value ?? "")
        .replace(/[·•]/g, "-")
        .replace(/[×]/g, "x")
        .replace(/[–—]/g, "-")
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/[^\x20-\x7E]/g, "");

export async function buildInvoicePdf(request) {
    const pdf = await PDFDocument.create();
    pdf.setTitle(`Invoice ${request.invoiceNumber || ""}`.trim());
    pdf.setAuthor("AfterRender");
    const page = pdf.addPage([595.28, 841.89]); // A4
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const ink = rgb(0.07, 0.09, 0.15);
    const muted = rgb(0.42, 0.45, 0.5);
    const line = rgb(0.9, 0.9, 0.89);
    const left = 56;
    const right = 539;

    const text = (value, x, y, { size = 10, f = font, color = ink, align = "left" } = {}) => {
        const s = safe(value);
        const w = f.widthOfTextAtSize(s, size);
        page.drawText(s, { x: align === "right" ? x - w : x, y, size, font: f, color });
    };
    const rule = (y) => page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: line });

    // Header
    let y = 780;
    text("AfterRender", left, y, { size: 20, f: bold });
    text("INVOICE", right, y + 2, { size: 12, f: bold, color: muted, align: "right" });
    y -= 18;
    text(`${CONTACT.streetAddress}, ${CONTACT.addressLocality}, ${CONTACT.addressRegion} ${CONTACT.postalCode}`, left, y, { size: 9, color: muted });
    y -= 12;
    text("afterrender.com", left, y, { size: 9, color: muted });

    // Invoice meta
    y -= 40;
    const status = STATUS_TEXT[request.status] || "Unpaid";
    const meta = [
        ["Invoice number", request.invoiceNumber || "-"],
        ["Issue date", formatDay(request.createdAt)],
        ["Status", status],
        ...(request.paidAt ? [["Paid on", formatDay(request.paidAt)]] : []),
    ];
    let metaY = y;
    for (const [k, v] of meta) {
        text(k, 340, metaY, { size: 9, color: muted });
        text(v, right, metaY, { size: 10, f: k === "Status" ? bold : font, align: "right", color: k === "Status" && status === "Paid" ? rgb(0.02, 0.47, 0.34) : ink });
        metaY -= 16;
    }

    // Bill to
    text("BILL TO", left, y, { size: 9, f: bold, color: muted });
    y -= 16;
    text(customerName(request.firstName, request.lastName), left, y, { size: 11, f: bold });
    y -= 14;
    text(request.email, left, y, { size: 10 });
    if (request.phone && request.phone !== "-") {
        y -= 14;
        text(request.phone, left, y, { size: 10 });
    }

    // Line items
    y = Math.min(y, metaY) - 36;
    rule(y + 14);
    text("Description", left, y, { size: 9, f: bold, color: muted });
    text("Qty", 360, y, { size: 9, f: bold, color: muted, align: "right" });
    text("Unit price", 450, y, { size: 9, f: bold, color: muted, align: "right" });
    text("Amount", right, y, { size: 9, f: bold, color: muted, align: "right" });
    y -= 10;
    rule(y);
    y -= 20;

    const isSub = request.itemType === "subscription";
    // $15 test edit credit: the line shows the full price, the credit comes off in the totals
    const credit = request.creditApplied || 0;
    const lineTotal = request.total + credit;
    const qty = isSub ? request.months || 1 : 1;
    const unit = isSub ? request.unitPrice : lineTotal;
    text(`${request.itemName}${request.kind === "renewal" ? " (renewal)" : ""}`, left, y, { size: 10, f: bold });
    text(String(qty), 360, y, { size: 10, align: "right" });
    text(formatUsd(unit), 450, y, { size: 10, align: "right" });
    text(formatUsd(lineTotal), right, y, { size: 10, align: "right" });
    y -= 14;
    const lineNote = isSub
        ? `${requestBillingText(request)} (${qty} month${qty === 1 ? "" : "s"})`
        : request.itemType === "test"
          ? "One short-form test edit with 1 revision, one-time"
          : request.source === "ads" || isAdsItemId(request.itemId)
            ? "Video pack, one-time"
            : "On Demand package, one-time";
    text(lineNote, left, y, { size: 9, color: muted });
    if (isSub && request.discountPercent > 0) {
        y -= 12;
        text(`Includes ${request.discountPercent}% off the regular ${formatUsd(request.basePrice)}/mo`, left, y, { size: 9, color: muted });
    }

    // Totals
    y -= 24;
    rule(y + 10);
    y -= 8;
    if (credit > 0) {
        text("Subtotal", 450, y, { size: 10, color: muted, align: "right" });
        text(formatUsd(lineTotal), right, y, { size: 10, align: "right" });
        y -= 16;
        text(creditLabel(request), 450, y, { size: 10, color: muted, align: "right" });
        text(`-${formatUsd(credit)}`, right, y, { size: 10, align: "right" });
        y -= 18;
    }
    text("Total (USD)", 450, y, { size: 11, f: bold, align: "right" });
    text(formatUsd(request.total), right, y, { size: 12, f: bold, align: "right" });
    if (status === "Paid") {
        y -= 16;
        text("Amount due", 450, y, { size: 10, color: muted, align: "right" });
        text("$0", right, y, { size: 10, color: muted, align: "right" });
    }

    // Footer
    text("Thank you for working with AfterRender. Questions about this invoice? Reply to any email from our team.", left, 70, { size: 9, color: muted });

    return pdf.save();
}

export const invoiceFileName = (request) => `AfterRender-${(request.invoiceNumber || String(request._id)).replace(/[^A-Za-z0-9-]/g, "")}.pdf`;
