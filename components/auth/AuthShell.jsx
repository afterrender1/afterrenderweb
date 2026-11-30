import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Plus_Jakarta_Sans } from "@/app/lib/fonts";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

// Centered card used by /login, /forgot-password and /reset-password
export default function AuthShell({ title, subtitle, children, footer }) {
    return (
        <main className={`${jakarta.className} min-h-dvh bg-[#FAFAFA] text-gray-950 flex flex-col`}>
            <header className="px-4 sm:px-6 h-16 flex items-center justify-between">
                <Link href="/" className="text-[17px] font-bold tracking-tight text-gray-950">
                    AfterRender
                </Link>
                <Link href="/" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-gray-500 hover:text-gray-900 transition-colors">
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Back to site
                </Link>
            </header>

            <div className="flex-1 flex items-start sm:items-center justify-center px-4 pt-6 pb-16 sm:py-12">
                <div className="w-full max-w-[400px]">
                    <div className="rounded-2xl bg-white border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-16px_rgba(16,24,40,0.16)] p-6 sm:p-7">
                        <h1 className="text-[22px] font-bold tracking-tight">{title}</h1>
                        {subtitle && <p className="mt-1 text-[14px] leading-relaxed text-gray-500">{subtitle}</p>}
                        <div className="mt-6">{children}</div>
                    </div>
                    {footer && <div className="mt-5 text-center text-[13px] text-gray-500">{footer}</div>}
                </div>
            </div>
        </main>
    );
}
