// Shared guards for the public contact / application forms that email the team (server only).
// Every user-provided value is trimmed and length-capped, header values lose CR/LF, and HTML bodies are escaped.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

// For subjects and other header values: no line breaks (header injection)
export const oneLine = (value) => String(value ?? "").replace(/[\r\n]+/g, " ").trim();

// A trimmed, length-capped string ("" for anything missing)
export const field = (value, max = 500) => String(value ?? "").trim().slice(0, max);

// A list of short strings (checkbox groups); anything else becomes []
export const list = (value, max = 20) => (Array.isArray(value) ? value.slice(0, max).map((v) => field(v, 80)).filter(Boolean) : []);

// Escaped HTML with line breaks kept
export const htmlText = (value) => escapeHtml(value).replace(/\r?\n/g, "<br/>");

export const jsonError = (status, message) => Response.json({ success: false, message }, { status });
