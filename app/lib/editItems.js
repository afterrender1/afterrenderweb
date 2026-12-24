// Items the team shares on a customer's "My videos" page (Shared files). Pure: used by the admin form and the API.
export const EDIT_ITEM_LIMITS = { title: 120, link: 1000, note: 1000 };

const isWebUrl = (value) => {
    try {
        return ["https:", "http:"].includes(new URL(value).protocol);
    } catch {
        return false;
    }
};

export function validateEditItem(input = {}) {
    const data = {
        title: String(input.title ?? "").replace(/\s+/g, " ").trim(),
        link: String(input.link ?? "").trim(),
        note: String(input.note ?? "").trim(),
    };
    const errors = {};
    if (!data.title) errors.title = "Add a title";
    else if (data.title.length > EDIT_ITEM_LIMITS.title) errors.title = `Keep it under ${EDIT_ITEM_LIMITS.title} characters`;
    if (data.link && (!isWebUrl(data.link) || data.link.length > EDIT_ITEM_LIMITS.link)) errors.link = "Paste a full link starting with https://";
    if (data.note.length > EDIT_ITEM_LIMITS.note) errors.note = `Keep it under ${EDIT_ITEM_LIMITS.note} characters`;
    if (!data.link && !data.note && !errors.link) errors.link = "Add a link or a note";
    return { data, errors };
}
