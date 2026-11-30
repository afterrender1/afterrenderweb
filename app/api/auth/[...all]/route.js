import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/app/lib/auth";

// Better Auth endpoints: /api/auth/sign-in/email, /api/auth/sign-out, /api/auth/request-password-reset, …
export const { GET, POST } = toNextJsHandler(auth);
