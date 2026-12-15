"use client";
// Cloudinary credit usage on the admin dashboard, with the 70 / 85 / 95% warning levels, and the two
// runtime media settings (no rebuild needed): media protection mode and optimized video renditions.
// Usage comes from /api/admin/cloudinary-usage (cached on the server; Cloudinary itself updates the
// numbers about once a day).
import React, { useState } from "react";
import useSWR from "swr";
import { Cloud, RefreshCw } from "lucide-react";
import { Panel, api, friendlyError } from "./ui";

const KEY = "/api/admin/cloudinary-usage";
const SETTINGS_KEY = "/api/admin/media-settings";

const Switch = ({ checked, onChange, disabled, label }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 focus-visible:ring-offset-2 ${
            checked ? "bg-stone-900" : "bg-stone-300 hover:bg-stone-400/80"
        }`}
    >
        <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] transition-transform ${
                checked ? "translate-x-[22px]" : "translate-x-0.5"
            }`}
        />
    </button>
);

const SETTING_TEXT = {
    protection: {
        title: "Media protection mode",
        text: "Stops every video from loading, even on click. Thumbnails keep working. Takes effect within about a minute.",
    },
    renditions: {
        title: "Optimized video renditions",
        text: "Click-to-play videos use the 720p H.264 version instead of the original file. Turn on only after the renditions have been generated.",
    },
};

function MediaSettings() {
    const { data, mutate } = useSWR(SETTINGS_KEY, { revalidateOnFocus: false });
    const [saving, setSaving] = useState(null);
    const [error, setError] = useState("");
    const settings = data?.settings;

    const save = async (key, value) => {
        setSaving(key);
        setError("");
        try {
            const res = await api(SETTINGS_KEY, { method: "PUT", body: JSON.stringify({ [key]: value }) });
            mutate(res, { revalidate: false });
        } catch (err) {
            setError(friendlyError(err));
        } finally {
            setSaving(null);
        }
    };

    if (!settings) return null;
    return (
        <div className="mt-4 pt-4 border-t border-stone-100 space-y-3">
            {Object.entries(SETTING_TEXT).map(([key, { title, text }]) => {
                const forced = key === "protection" && settings.forcedProtection;
                return (
                    <div key={key} className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <p className="text-sm font-medium text-stone-900">{title}</p>
                            <p className="text-xs text-stone-500">
                                {forced ? "Forced on by NEXT_PUBLIC_MEDIA_PROTECTION in the server environment." : text}
                            </p>
                        </div>
                        <Switch checked={settings[key]} disabled={Boolean(saving) || forced} onChange={(v) => save(key, v)} label={title} />
                    </div>
                );
            })}
            {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
    );
}

const LEVEL = {
    ok: { bar: "bg-emerald-500", text: "Usage is within the safe range." },
    warning: { bar: "bg-amber-400", text: "Usage passed the first warning level. Keep an eye on it." },
    high: { bar: "bg-orange-500", text: "Usage is high. Avoid new uploads until the credits reset." },
    critical: {
        bar: "bg-red-600",
        text: "Usage is critical: the account can be suspended when the credits run out. Consider turning on media protection mode below.",
    },
    unknown: { bar: "bg-stone-400", text: "Usage level unknown." },
};

const formatBytes = (b) => (b == null ? "—" : b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`);

export default function CloudinaryUsageCard() {
    const { data, error, isLoading, isValidating, mutate } = useSWR(KEY, { revalidateOnFocus: false });
    const usage = data?.usage;
    const level = LEVEL[usage?.level] || LEVEL.unknown;
    const percent = usage?.credits?.percent;

    const refresh = () => mutate(fetch(`${KEY}?refresh=1`).then((r) => r.json()), { revalidate: false });

    return (
        <Panel className="mb-5 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <span className="grid place-items-center size-9 rounded-xl bg-stone-100 text-stone-700 shrink-0">
                        <Cloud className="size-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900">Cloudinary usage</p>
                        <p className="text-xs text-stone-500 truncate">
                            {usage
                                ? `${usage.plan || "Plan"} · updated by Cloudinary ${usage.lastUpdated || "—"}`
                                : isLoading
                                  ? "Loading…"
                                  : "Not available"}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={refresh}
                    disabled={isValidating}
                    aria-label="Refresh Cloudinary usage"
                    className="grid place-items-center size-8 rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-50 cursor-pointer"
                >
                    <RefreshCw className={`size-4 ${isValidating ? "animate-spin" : ""}`} aria-hidden="true" />
                </button>
            </div>

            {error && !usage && <p className="mt-3 text-sm text-amber-800">Couldn&apos;t load Cloudinary usage right now.</p>}

            {usage && (
                <>
                    <div className="mt-4 flex items-baseline justify-between gap-3">
                        <p className="text-2xl font-semibold tabular-nums text-stone-900">
                            {percent != null ? `${percent.toFixed(1)}%` : "—"}
                            <span className="ml-1.5 text-sm font-medium text-stone-500">
                                {usage.credits.used} of {usage.credits.limit ?? "—"} credits
                            </span>
                        </p>
                        <p className="text-xs text-stone-500 tabular-nums">
                            {usage.credits.remaining != null ? `${usage.credits.remaining.toFixed(2)} left` : ""}
                        </p>
                    </div>
                    <div
                        className="relative mt-2 h-2 rounded-full bg-stone-100 overflow-hidden"
                        role="meter"
                        aria-label="Cloudinary credits used"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent != null ? Math.round(percent) : undefined}
                    >
                        <div className={`h-full rounded-full ${level.bar}`} style={{ width: `${Math.min(100, percent || 0)}%` }} />
                        {usage.thresholds.map((t) => (
                            <span key={t} aria-hidden="true" className="absolute top-0 h-full w-px bg-white" style={{ left: `${t}%` }} />
                        ))}
                    </div>
                    <p className={`mt-3 text-sm ${usage.level === "ok" ? "text-stone-600" : "text-stone-900 font-medium"}`}>{level.text}</p>
                    <p className="mt-1.5 text-xs text-stone-500">
                        Bandwidth {formatBytes(usage.bandwidthBytes)} · Storage {formatBytes(usage.storageBytes)} · Transformations{" "}
                        {usage.transformations ?? "—"}
                    </p>
                </>
            )}

            <MediaSettings />
        </Panel>
    );
}
