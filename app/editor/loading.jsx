export default function EditorLoading() {
    return (
        <div className="theme-dark theme-admin min-h-dvh bg-[#efefed] md:flex" aria-hidden="true">
            <div className="hidden md:block md:w-[72px] lg:w-64 p-3 lg:p-4 space-y-2">
                <div className="h-8 w-full rounded-lg bg-stone-200 animate-pulse" />
                <div className="h-10 w-full rounded-lg bg-stone-200 animate-pulse" />
            </div>
            <div className="flex-1 md:mt-3 md:rounded-tl-3xl bg-white p-4 sm:p-10 space-y-4">
                <div className="h-8 w-48 rounded-lg bg-stone-100 animate-pulse" />
                <div className="h-24 rounded-xl bg-stone-100 animate-pulse" />
                <div className="h-80 rounded-xl bg-stone-100 animate-pulse" />
            </div>
        </div>
    );
}
