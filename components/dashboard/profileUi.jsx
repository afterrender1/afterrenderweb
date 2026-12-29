// Profile page building blocks (server-safe)

// The dashboard's primary button (white with black text on the dark dashboard)
export const primaryBtn =
    "inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-[#1747A6] text-white text-[14px] font-semibold hover:bg-[#123C8F] transition-[background-color,transform] duration-200 ease-out active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1747A6]/30";

export const quietBtn =
    "inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-gray-200 bg-white text-[13px] font-semibold text-gray-800 transition-[background-color,border-color,transform] duration-200 ease-out hover:bg-gray-50 hover:border-gray-300 active:scale-[0.98] disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-gray-400/30 whitespace-nowrap shrink-0";

export const SectionCard = ({ title, description, action, children }) => (
    <section className="rounded-2xl bg-white border border-gray-200 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-100">
            <div className="min-w-0">
                <h2 className="text-[15px] font-semibold tracking-tight text-gray-950">{title}</h2>
                {description && <p className="mt-0.5 text-[13px] text-gray-500">{description}</p>}
            </div>
            {action}
        </div>
        {children}
    </section>
);

// Label on the left, value on the right, a hairline between rows (stacks on phones)
export const DetailRow = ({ label, children }) => (
    <div className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-x-6 gap-y-1 px-4 sm:px-6 py-4 border-b border-gray-100 last:border-b-0">
        <dt className="text-[13.5px] text-gray-500">{label}</dt>
        <dd className="text-[14.5px] text-gray-950 min-w-0 break-words">{children}</dd>
    </div>
);

export const Empty = ({ children = "Not provided" }) => <span className="text-gray-400">{children}</span>;

// Smooth open / close for the edit areas (no height measuring); inert while closed
export const Collapse = ({ open, children }) => (
    <div
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
    >
        <div className="overflow-hidden">{children}</div>
    </div>
);
