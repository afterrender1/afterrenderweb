// Profile page building blocks (server-safe)

// Same look as the website's "Book a Call" button
export const primaryBtn =
    "inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-gradient-to-r from-[#48A2FF] to-[#C9E4FF] text-[#0A2540] text-[14px] font-bold shadow-[0_6px_16px_-8px_rgba(72,162,255,0.7)] transition-all duration-200 hover:brightness-105 hover:-translate-y-px active:translate-y-0 active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#48A2FF]/40";

export const quietBtn =
    "inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-gray-200 bg-white text-[13px] font-semibold text-gray-800 transition-colors hover:bg-gray-50 hover:border-gray-300 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-gray-900/10";

export const SectionCard = ({ title, action, children }) => (
    <section className="rounded-xl bg-white border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.03)] overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 h-[52px] border-b border-gray-100 bg-gray-50/40">
            <h2 className="text-[15px] font-semibold text-gray-950">{title}</h2>
            {action}
        </div>
        {children}
    </section>
);

// Label on the left, value on the right, dashed line between rows (stacks on phones)
export const DetailRow = ({ label, children }) => (
    <div className="grid sm:grid-cols-[200px_minmax(0,1fr)] gap-x-4 gap-y-0.5 px-4 sm:px-5 py-3.5 border-b border-dashed border-gray-200 last:border-b-0">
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
