// Customer profile contact details: validation shared by the profile form (browser) and the API (server). Pure.
import { normalizeInstagram } from "@/app/lib/checkout";

// Same rules as checkout: digits with + ( ) . - and spaces, 7 to 15 digits; a plain Instagram handle
const PHONE_CHARS_RE = /^\+?[0-9\s().-]+$/;
const INSTAGRAM_RE = /^[A-Za-z0-9._]{1,30}$/;

export const NAME_MIN = 2;
export const NAME_MAX = 60;

export const cleanName = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

export function validateName(value) {
    const name = cleanName(value);
    if (name.length < NAME_MIN) return "Enter your full name.";
    if (name.length > NAME_MAX) return `Keep your name under ${NAME_MAX} characters.`;
    return "";
}

// Phone and Instagram are optional (empty clears them)
export function validateContact(input = {}) {
    const data = {
        phone: String(input.phone ?? "").replace(/\s+/g, " ").trim().slice(0, 30),
        instagram: normalizeInstagram(input.instagram).slice(0, 60),
    };
    const errors = {};
    if (data.phone) {
        const digits = data.phone.replace(/\D/g, "").length;
        if (!PHONE_CHARS_RE.test(data.phone) || digits < 7 || digits > 15) errors.phone = "Enter a valid phone number.";
    }
    if (data.instagram && !INSTAGRAM_RE.test(data.instagram)) errors.instagram = "Enter a valid Instagram handle.";
    return { data, errors };
}
