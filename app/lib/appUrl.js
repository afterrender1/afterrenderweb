import { SITE_URL } from "@/app/lib/seo";

// Public origin used in emails (login / reset links). BETTER_AUTH_URL in each environment,
// e.g. http://localhost:3000 locally and https://www.afterrender.com in production.
export const appOrigin = () => (process.env.BETTER_AUTH_URL || SITE_URL).replace(/\/+$/, "");

export const loginUrl = () => `${appOrigin()}/login`;
