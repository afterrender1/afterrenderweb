// Customer onboarding form: questions and validation. Pure: shared by the dashboard form (browser),
// the API (server) and the admin Users page.
import { normalizeInstagram } from "@/app/lib/checkout";

export const YES_NO_QUESTIONS = [
    { id: "wantsShorts", label: "Do you want short-form videos?", hint: "Reels, TikToks, YouTube Shorts" },
    { id: "wantsLongForm", label: "Do you want long-form videos?", hint: "YouTube videos, podcasts, webinars" },
    { id: "wantsShortsFromLong", label: "Do you want shorts cut from your long-form videos?", hint: "We clip the best moments" },
];

export const ONBOARDING_LIMITS = { url: 1000, colorTheme: 200 };

const httpsUrl = (value) => {
    try {
        const url = new URL(value);
        return url.protocol === "https:" ? url : null;
    } catch {
        return null;
    }
};

const GOOGLE_DRIVE_HOSTS = ["drive.google.com", "docs.google.com"];

// "yes" | "no" | true | false → boolean, anything else → null
const yesNo = (value) => {
    if (value === true || value === "yes") return true;
    if (value === false || value === "no") return false;
    return null;
};

export function validateOnboarding(input = {}) {
    const data = {
        wantsShorts: yesNo(input.wantsShorts),
        wantsLongForm: yesNo(input.wantsLongForm),
        wantsShortsFromLong: yesNo(input.wantsShortsFromLong),
        driveLink: String(input.driveLink ?? "").trim(),
        inspirationLink: String(input.inspirationLink ?? "").trim(),
        colorTheme: String(input.colorTheme ?? "").replace(/\s+/g, " ").trim(),
        instagram: normalizeInstagram(input.instagram).slice(0, 60),
    };

    const errors = {};
    for (const q of YES_NO_QUESTIONS) {
        if (data[q.id] === null) errors[q.id] = "Choose yes or no.";
    }
    if (!errors.wantsShorts && !errors.wantsLongForm && !errors.wantsShortsFromLong && !data.wantsShorts && !data.wantsLongForm && !data.wantsShortsFromLong) {
        errors.wantsShorts = "Choose at least one type of video for us to edit.";
    }

    if (!data.driveLink) errors.driveLink = "Add the Google Drive link to your footage.";
    else {
        const url = data.driveLink.length <= ONBOARDING_LIMITS.url && httpsUrl(data.driveLink);
        if (!url || !GOOGLE_DRIVE_HOSTS.includes(url.hostname)) errors.driveLink = "Paste a Google Drive link (https://drive.google.com/…).";
    }

    if (data.inspirationLink && (data.inspirationLink.length > ONBOARDING_LIMITS.url || !httpsUrl(data.inspirationLink))) {
        errors.inspirationLink = "Paste a full link starting with https://";
    }

    if (data.colorTheme.length > ONBOARDING_LIMITS.colorTheme) errors.colorTheme = `Keep it under ${ONBOARDING_LIMITS.colorTheme} characters.`;

    if (data.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(data.instagram)) errors.instagram = "Enter a valid Instagram handle.";

    return { data, errors };
}
