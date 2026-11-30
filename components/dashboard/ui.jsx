// Shared building blocks for the customer dashboard pages (server-safe)

export const PageTitle = ({ title, description, children }) => (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
            <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-gray-950">{title}</h1>
            {description && <p className="mt-1 text-[14px] text-gray-500">{description}</p>}
        </div>
        {children}
    </div>
);

export const Panel = ({ title, description, children, className = "" }) => (
    <section className={`rounded-xl bg-white border border-gray-200 ${className}`}>
        {title && (
            <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="text-[15px] font-semibold text-gray-950">{title}</h2>
                {description && <p className="mt-0.5 text-[13px] text-gray-500">{description}</p>}
            </div>
        )}
        {children}
    </section>
);

export const EmptyState = ({ icon: Icon, title, text, children }) => (
    <div className="rounded-xl bg-white border border-gray-200 px-6 py-14 text-center">
        {Icon && (
            <span className="mx-auto grid place-items-center w-11 h-11 rounded-full bg-blue-50 text-[#1747A6]">
                <Icon size={20} aria-hidden="true" />
            </span>
        )}
        <p className="mt-4 text-[15px] font-semibold text-gray-950">{title}</p>
        <p className="mt-1 mx-auto max-w-sm text-[13.5px] leading-relaxed text-gray-500">{text}</p>
        {children && <div className="mt-5">{children}</div>}
    </div>
);
