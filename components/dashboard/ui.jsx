// Shared building blocks for the customer dashboard pages (server-safe)

export const PageTitle = ({ title, description, children }) => (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
            <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] text-gray-950">{title}</h1>
            {description && <p className="mt-1 text-[14px] text-gray-500">{description}</p>}
        </div>
        {children}
    </div>
);

export const Panel = ({ title, description, children, className = "" }) => (
    <section className={`rounded-2xl bg-white border border-gray-200 ${className}`}>
        {title && (
            <div className="px-5 sm:px-6 py-4 border-b border-gray-200/70">
                <h2 className="text-[15px] font-semibold tracking-tight text-gray-950">{title}</h2>
                {description && <p className="mt-0.5 text-[13px] text-gray-500">{description}</p>}
            </div>
        )}
        {children}
    </section>
);

// Quiet empty state: a monochrome icon, one line of title, one of text and a single action
export const EmptyState = ({ icon: Icon, title, text, children }) => (
    <div className="rounded-2xl bg-white border border-gray-200 px-6 py-14 text-center">
        {Icon && (
            <span className="mx-auto grid place-items-center size-10 rounded-xl border border-gray-200 text-gray-500">
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
        )}
        <p className="mt-4 text-[15px] font-semibold tracking-tight text-gray-950">{title}</p>
        <p className="mt-1 mx-auto max-w-sm text-[13.5px] leading-relaxed text-gray-500">{text}</p>
        {children && <div className="mt-5">{children}</div>}
    </div>
);
