// Status pills for the customer dashboard (server-safe): a neutral bordered pill, with the only color in a small dot.
// Dot colors are fixed and muted so they read the same on the dark dashboard.

export const DOT = {
    gray: "#737373",
    ink: "#d4d4d4",
    slate: "#8b9bd6",
    amber: "#c08a3e",
    green: "#4f9d69",
    red: "#c4605a",
    muted: "#525252",
};

// Video stages → dot
export const VIDEO_DOT = { queued: DOT.gray, editing: DOT.ink, review: DOT.slate, changes: DOT.amber, delivered: DOT.green, cancelled: DOT.muted };

export function StatusPill({ dot = DOT.gray, muted = false, children, className = "" }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 h-6 px-2 rounded-full border border-gray-200 bg-white text-[12px] font-medium whitespace-nowrap ${
                muted ? "text-gray-500" : "text-gray-700"
            } ${className}`}
        >
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: dot }} />
            {children}
        </span>
    );
}

// A plain neutral tag with no dot ("$15 test", "Video pack")
export const Tag = ({ children, className = "" }) => (
    <span className={`inline-flex items-center h-6 px-2 rounded-full border border-gray-200 text-[12px] font-medium text-gray-600 whitespace-nowrap ${className}`}>{children}</span>
);
