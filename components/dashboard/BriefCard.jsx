"use client";
import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapse, DetailRow, Empty, SectionCard, quietBtn } from "./profileUi";

const LinkValue = ({ href }) =>
    href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#1747A6] hover:underline break-all">
            {href}
        </a>
    ) : (
        <Empty />
    );

// The customer's onboarding answers. Collapsed to a one-line summary; "View brief" opens it smoothly.
export default function BriefCard({ submitted, wantsShorts, wantsLongForm, wantsShortsFromLong, driveLink, inspirationLink, colorTheme, instagram }) {
    const [open, setOpen] = useState(false);
    const yesNo = (v) => (v ? "Yes" : "No");

    const wants = [wantsShorts && "Short-form", wantsLongForm && "Long-form", wantsShortsFromLong && "Shorts from long-form"].filter(Boolean);

    return (
        <SectionCard
            title="Your brief"
            action={
                <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="brief-details" className={quietBtn}>
                    {open ? "Hide brief" : "View brief"}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
            }
        >
            <div className="px-4 sm:px-5 py-3 text-[13.5px] text-gray-600">
                <span className="text-gray-500">Submitted {submitted}</span>
                {wants.length > 0 && (
                    <>
                        <span className="mx-2 text-gray-300" aria-hidden="true">
                            ·
                        </span>
                        <span className="text-gray-900">{wants.join(", ")}</span>
                    </>
                )}
            </div>

            <div id="brief-details">
                <Collapse open={open}>
                    <dl className="border-t border-gray-100">
                        <DetailRow label="Short-form videos">{yesNo(wantsShorts)}</DetailRow>
                        <DetailRow label="Long-form videos">{yesNo(wantsLongForm)}</DetailRow>
                        <DetailRow label="Shorts from long-form">{yesNo(wantsShortsFromLong)}</DetailRow>
                        <DetailRow label="Google Drive">
                            <LinkValue href={driveLink} />
                        </DetailRow>
                        <DetailRow label="Inspiration video">
                            <LinkValue href={inspirationLink} />
                        </DetailRow>
                        <DetailRow label="Color theme">{colorTheme || <Empty />}</DetailRow>
                        <DetailRow label="Instagram">{instagram ? `@${instagram}` : <Empty />}</DetailRow>
                    </dl>
                </Collapse>
            </div>
        </SectionCard>
    );
}
