// Small helpers for the admin route handlers. Server only.
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { isAdminRequest } from "@/app/lib/adminAuth";
import { BillingError } from "@/app/lib/billing";

export const fail = (status, error, extra) => NextResponse.json({ success: false, error, ...extra }, { status });
export const ok = (data = {}) => NextResponse.json({ success: true, ...data });

// Async: checks the Better Auth session and the admin role
export const isAdmin = (req) => isAdminRequest(req);
export const validId = (id) => mongoose.isValidObjectId(id);

// Turns thrown errors into JSON responses (BillingError keeps its status and message)
export function handleError(err, where) {
    if (err instanceof BillingError) return fail(err.status, err.message);
    console.error(`Error in ${where}:`, err);
    return fail(500, "Something went wrong. Please try again.");
}
