// Support ticket labels, limits and input checks. Pure (no Node or DB imports): the dashboard, the admin and the
// server all use these, so a form never accepts what the API would refuse.

export const SUBJECT_MIN = 3;
export const SUBJECT_MAX = 120;
export const BODY_MAX = 2000;
export const LINK_MAX = 500;
export const TEAM_NAME = "AfterRender Team";

export const TICKET_CATEGORY_OPTIONS = [
    { id: "video", label: "Video" },
    { id: "billing", label: "Billing" },
    { id: "technical", label: "Technical" },
    { id: "other", label: "Other" },
];
export const CATEGORY_LABEL = Object.fromEntries(TICKET_CATEGORY_OPTIONS.map((c) => [c.id, c.label]));

// In order: the progress stepper walks these
export const TICKET_STEPS = [
    { id: "submitted", label: "Submitted" },
    { id: "in_progress", label: "In progress" },
    { id: "replied", label: "Replied" },
    { id: "completed", label: "Completed" },
];
export const TICKET_STATUS_LABEL = Object.fromEntries(TICKET_STEPS.map((s) => [s.id, s.label]));
export const stepIndex = (status) => Math.max(0, TICKET_STEPS.findIndex((s) => s.id === status));

// Control characters except tab and newline; Windows line breaks become \n
const clean = (value) =>
    String(value ?? "")
        .replace(/\r\n?/g, "\n")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");

export const cleanSubject = (value) => clean(value).replace(/\s+/g, " ").trim();
export const cleanBody = (value) => clean(value).trim();

// A full http(s) link, or "" when empty. null = not acceptable (javascript:, data:, no host, too long…)
export function cleanLink(value) {
    const raw = clean(value).trim();
    if (!raw) return "";
    if (raw.length > LINK_MAX || /\s/.test(raw)) return null;
    try {
        const url = new URL(raw);
        if ((url.protocol !== "https:" && url.protocol !== "http:") || !url.hostname) return null;
        return url.toString();
    } catch {
        return null;
    }
}

// Field errors for a message (and the subject/category when opening a ticket). {} when everything is fine.
export function messageErrors({ body, link }) {
    const errors = {};
    const text = cleanBody(body);
    if (!text) errors.body = "Write a message.";
    else if (text.length > BODY_MAX) errors.body = `Keep it under ${BODY_MAX} characters.`;
    if (cleanLink(link) === null) errors.link = "Use a full link starting with https://";
    return errors;
}

export function ticketErrors({ category, subject, body, link }) {
    const errors = messageErrors({ body, link });
    if (!CATEGORY_LABEL[category]) errors.category = "Pick a category.";
    const s = cleanSubject(subject);
    if (s.length < SUBJECT_MIN) errors.subject = "Add a short subject.";
    else if (s.length > SUBJECT_MAX) errors.subject = `Keep the subject under ${SUBJECT_MAX} characters.`;
    return errors;
}
