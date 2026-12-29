// Loading placeholders for the customer dashboard, shaped like the cards and tables they stand in for (no layout jump
// when the data arrives). Plain markup: used by the route loading.jsx files and by the views while SWR has no data.
// The soft light sweep is `.skeleton` in globals.css (off for reduced motion).

export const Bone = ({ className = "" }) => <div className={`skeleton rounded-md bg-gray-200/70 ${className}`} />;

const Card = ({ className = "", children }) => <div className={`rounded-2xl bg-white border border-gray-200 ${className}`}>{children}</div>;

const Loading = ({ label = "Loading", children, className = "" }) => (
    <div aria-busy="true" className={className}>
        <span className="sr-only" role="status">
            {label}
        </span>
        <div aria-hidden="true">{children}</div>
    </div>
);

// Same footprint as the dashboard PageTitle
export const TitleSkeleton = ({ wide = false }) => (
    <div className="mb-6">
        <Bone className={`h-7 ${wide ? "w-72" : "w-52"} max-w-full`} />
        <Bone className="mt-2.5 h-4 w-80 max-w-full" />
    </div>
);

// The $15 test edit / next step card (icon, two lines, a button)
export const NoticeCardSkeleton = () => (
    <Card className="mb-6 flex items-center gap-4 p-5">
        <Bone className="size-10 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
            <Bone className="h-4 w-52 max-w-full" />
            <Bone className="h-3 w-72 max-w-full" />
        </div>
        <Bone className="hidden sm:block h-10 w-36 rounded-lg" />
    </Card>
);

// One plan / package card (name, status chip, four facts)
export const PlanCardSkeleton = () => (
    <Card className="p-4 sm:p-5">
        <div className="flex justify-between gap-3">
            <div className="space-y-2">
                <Bone className="h-4 w-36" />
                <Bone className="h-3 w-48" />
            </div>
            <Bone className="h-6 w-20" />
        </div>
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((j) => (
                <div key={j} className="space-y-1.5">
                    <Bone className="h-3 w-14" />
                    <Bone className="h-4 w-20" />
                </div>
            ))}
        </div>
    </Card>
);

// The plan picker: a heading and three plan cards
export const PlanGridSkeleton = () => (
    <div className="mt-8">
        <Bone className="h-5 w-40" />
        <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
                <Card key={i} className="p-5">
                    <Bone className="h-5 w-28" />
                    <Bone className="mt-3 h-8 w-32" />
                    <Bone className="mt-5 h-10 w-full rounded-full" />
                    <div className="mt-5 space-y-2.5">
                        {[0, 1, 2, 3].map((j) => (
                            <Bone key={j} className="h-3 w-5/6" />
                        ))}
                    </div>
                    <Bone className="mt-6 h-11 w-full rounded-full" />
                </Card>
            ))}
        </div>
    </div>
);

// Filter tabs and rows inside one card (invoices, shared files)
export const TableSkeleton = ({ rows = 5, tabs = 3 }) => (
    <Card className="overflow-hidden">
        <div className="flex gap-4 px-4 pt-3 border-b border-gray-200">
            {Array.from({ length: tabs }, (_, i) => (
                <Bone key={i} className="mb-3 h-4 w-16" />
            ))}
        </div>
        <ul className="divide-y divide-gray-100">
            {Array.from({ length: rows }, (_, i) => (
                <li key={i} className="flex items-center gap-4 px-4 py-4">
                    <div className="flex-1 space-y-2">
                        <Bone className="h-4 w-48 max-w-full" />
                        <Bone className="h-3 w-32" />
                    </div>
                    <Bone className="hidden sm:block h-4 w-20" />
                    <Bone className="h-4 w-14" />
                    <Bone className="h-6 w-16" />
                </li>
            ))}
        </ul>
    </Card>
);

// My videos: plan card, view switch and video rows
export const VideosSkeleton = () => (
    <div className="space-y-4">
        <Card className="p-5">
            <div className="flex justify-between gap-3">
                <div className="space-y-2">
                    <Bone className="h-4 w-40" />
                    <Bone className="h-3 w-56 max-w-full" />
                </div>
                <Bone className="h-10 w-32 rounded-lg" />
            </div>
        </Card>
        <Bone className="h-9 w-56 rounded-lg" />
        {[0, 1, 2].map((i) => (
            <Card key={i} className="flex items-center gap-4 p-4">
                <Bone className="size-11 shrink-0 rounded-lg" />
                <div className="flex-1 space-y-2">
                    <Bone className="h-4 w-52 max-w-full" />
                    <Bone className="h-3 w-36" />
                </div>
                <Bone className="h-6 w-20" />
            </Card>
        ))}
    </div>
);

// $15 test edit: the step bar and its card
export const TestEditSkeleton = () => (
    <div className="space-y-5">
        <Bone className="h-8 w-96 max-w-full rounded-full" />
        <Card className="p-5 sm:p-6">
            <Bone className="h-5 w-56" />
            <Bone className="mt-2.5 h-3.5 w-80 max-w-full" />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="space-y-2">
                        <Bone className="h-3 w-24" />
                        <Bone className="h-10 w-full rounded-lg" />
                    </div>
                ))}
            </div>
            <Bone className="mt-6 h-11 w-44 rounded-lg" />
        </Card>
    </div>
);

// Profile: photo and name, the details card and the password card
export const ProfileDetailsSkeleton = () => (
    <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 h-[52px] border-b border-gray-100">
            <Bone className="h-4 w-32" />
            <Bone className="h-8 w-16 rounded-lg" />
        </div>
        {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="px-5 py-4 border-b border-dashed border-gray-200 last:border-b-0 space-y-2">
                <Bone className="h-3 w-24" />
                <Bone className="h-4 w-48 max-w-full" />
            </div>
        ))}
    </Card>
);

export const ProfileSkeleton = () => (
    <Loading label="Loading your profile" className="max-w-3xl">
        <div className="mb-6 flex items-center gap-4">
            <Bone className="size-16 sm:size-20 shrink-0 rounded-full" />
            <div className="space-y-2">
                <Bone className="h-7 w-44" />
                <Bone className="h-4 w-56 max-w-full" />
            </div>
        </div>
        <div className="space-y-5">
            <ProfileDetailsSkeleton />
            <Card className="overflow-hidden">
                <div className="flex items-center justify-between px-5 h-[52px] border-b border-gray-100">
                    <Bone className="h-4 w-36" />
                    <Bone className="h-8 w-36 rounded-lg" />
                </div>
                <div className="px-5 py-4 space-y-2">
                    <Bone className="h-3 w-20" />
                    <Bone className="h-4 w-28" />
                </div>
            </Card>
        </div>
    </Loading>
);

/* ---------- Whole pages (route loading.jsx) ---------- */

export const DashboardHomeSkeleton = () => (
    <Loading label="Loading your dashboard">
        <TitleSkeleton wide />
        <NoticeCardSkeleton />
        <Card className="mb-6 p-5">
            <Bone className="h-4 w-32" />
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => (
                    <Bone key={i} className="h-16 rounded-lg" />
                ))}
            </div>
        </Card>
        <Bone className="mb-3 h-4 w-24" />
        <div className="space-y-3">
            <PlanCardSkeleton />
        </div>
    </Loading>
);

export const SubscriptionsSkeleton = () => (
    <div className="space-y-3">
        <PlanCardSkeleton />
        <PlanCardSkeleton />
    </div>
);

export const SubscriptionsPageSkeleton = () => (
    <Loading label="Loading your subscriptions">
        <TitleSkeleton />
        <SubscriptionsSkeleton />
    </Loading>
);

export const VideosPageSkeleton = () => (
    <Loading label="Loading your videos">
        <TitleSkeleton wide />
        <VideosSkeleton />
    </Loading>
);

export const TestEditPageSkeleton = () => (
    <Loading label="Loading your test edit">
        <TitleSkeleton wide />
        <TestEditSkeleton />
    </Loading>
);

export const InvoicesPageSkeleton = () => (
    <Loading label="Loading your invoices">
        <TitleSkeleton />
        <TableSkeleton />
    </Loading>
);

// The support ticket card: header, the four-step progress, two messages and the reply box
const TicketCardSkeleton = () => (
    <Card>
        <div className="px-5 sm:px-6 pt-5 sm:pt-6">
            <div className="flex items-center gap-2">
                <Bone className="h-4 w-16" />
                <Bone className="h-6 w-16 rounded-full" />
                <Bone className="ml-auto h-6 w-24 rounded-full" />
            </div>
            <Bone className="mt-4 h-5 w-72 max-w-full" />
            <Bone className="mt-2 h-3 w-56 max-w-full" />
        </div>
        <div className="grid grid-cols-4 gap-2 px-5 sm:px-6 pt-5 pb-6 border-b border-gray-200/70">
            {[0, 1, 2, 3].map((i) => (
                <div key={i}>
                    <Bone className="h-1 w-full rounded-full" />
                    <Bone className="mt-2 h-3 w-14 max-w-full" />
                </div>
            ))}
        </div>
        <div className="space-y-5 px-5 sm:px-6 py-6">
            <Bone className="ml-auto h-16 w-3/4 rounded-2xl" />
            <Bone className="h-20 w-3/4 rounded-2xl" />
        </div>
        <div className="border-t border-gray-200/70 px-5 sm:px-6 py-5">
            <Bone className="h-20 w-full rounded-lg" />
            <div className="mt-3 flex justify-end">
                <Bone className="h-10 w-32 rounded-lg" />
            </div>
        </div>
    </Card>
);

export const MessagesBodySkeleton = () => (
    <Loading label="Loading messages">
        <TicketCardSkeleton />
    </Loading>
);

export const MessagesPageSkeleton = () => (
    <Loading label="Loading messages">
        <TitleSkeleton />
        <TicketCardSkeleton />
    </Loading>
);

export const NewRequestSkeleton = () => (
    <Card className="p-5 sm:p-6 space-y-5">
        {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
                <Bone className="h-3 w-28" />
                <Bone className={`${i === 2 ? "h-28" : "h-10"} w-full rounded-lg`} />
            </div>
        ))}
        <Bone className="h-11 w-40 rounded-lg" />
    </Card>
);
