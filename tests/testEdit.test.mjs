// $15 test edit: the checkout credit, the refund methods and its emails (pure parts; the order → refund flow is
// covered end to end against the development database)
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyTestCredit, isTestVideo, refundMethodLabel, REFUND_METHOD_IDS, TEST_EDIT, TEST_EDIT_CREDIT } from "@/app/lib/testEdit";
import { resolveCheckoutItem } from "@/app/lib/checkout";
import * as mails from "@/app/lib/videoEmails";

test("test edit: fixed $15, one short-form video, 1 revision, 24 hours", () => {
    assert.equal(TEST_EDIT.price, 15);
    assert.equal(TEST_EDIT.format, "short");
    assert.equal(TEST_EDIT.revisions, 1);
    assert.equal(TEST_EDIT.dueHours, 24);
    assert.equal(TEST_EDIT_CREDIT, 15);
});

test("credit: $15 off a subscription total, unit price untouched (renewals stay full price)", () => {
    const item = resolveCheckoutItem({ plan: "basic", period: "monthly" });
    const charged = applyTestCredit(item, 15);
    assert.equal(charged.total, item.total - 15);
    assert.equal(charged.credit, 15);
    assert.equal(charged.unitPrice, item.unitPrice);
    assert.equal(item.credit, undefined, "the original item is not changed");
});

test("credit: on a multi-month period it comes off the whole first payment once", () => {
    const item = resolveCheckoutItem({ plan: "plus", period: "quarterly" });
    const charged = applyTestCredit(item, 15);
    assert.equal(charged.total, item.unitPrice * 3 - 15);
});

test("credit: packages too; no credit, no item or a zero total change nothing", () => {
    const pkg = resolveCheckoutItem({ plan: "short5" });
    assert.equal(applyTestCredit(pkg, 15).total, pkg.total - 15);
    assert.equal(applyTestCredit(pkg, 0), pkg);
    assert.equal(applyTestCredit(null, 15), null);
    assert.equal(applyTestCredit({ total: 10 }, 15).total, 0, "never below $0");
});

test("refund methods and test video detection", () => {
    assert.deepEqual(REFUND_METHOD_IDS, ["paypal", "wise", "bank", "other"]);
    assert.equal(refundMethodLabel("bank"), "Bank transfer");
    assert.equal(refundMethodLabel("nope"), "Other");
    assert.equal(isTestVideo({ planRef: { kind: "test" } }), true);
    assert.equal(isTestVideo({ test: true }), true);
    assert.equal(isTestVideo({ planRef: { kind: "package" } }), false);
});

test("emails: admin order + refund mails carry the brief and never the payout details", () => {
    const order = { phone: "+1 555 0100", invoiceNumber: "AR-00042", testEdit: { title: "Reel <b>", footageLink: "https://drive.google.com/a", brief: "Hook\nCaptions", referenceLink: "" } };
    const m = mails.teamTestEditOrderEmail({ client: { name: "Maya", email: "maya@example.com" }, order, url: "https://x/admin" });
    assert.match(m.subject, /\$15 test edit: Maya/);
    assert.match(m.html, /Reel &lt;b&gt;/);
    assert.match(m.text, /Footage: https:\/\/drive.google.com\/a/);

    const r = mails.teamRefundRequestedEmail({ client: { name: "Maya", email: "maya@example.com" }, video: { title: "Reel" }, method: "PayPal", reason: "Not my style", invoice: "AR-00042", url: "https://x" });
    assert.match(r.subject, /Refund requested/);
    assert.match(r.text, /Refund to: PayPal/);
    assert.doesNotMatch(r.html, /maya@paypal/);

    const sent = mails.testRefundSentEmail({ name: "Maya Lee", method: "PayPal", url: "https://x" });
    assert.match(sent.subject, /on its way back/);
    assert.match(sent.text, /Hi Maya,/);
});
