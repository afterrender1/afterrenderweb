import Link from "next/link";
import Image from "next/image";
import { Plus_Jakarta_Sans } from "@/app/lib/fonts";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const BrandMark = ({ size = 28 }) => (
    <span className="inline-flex items-center gap-2">
        <Image src="/logos/logoxar.png" alt="" width={size} height={size} priority className="shrink-0" />
        <span className="text-[17px] font-bold tracking-tight text-gray-950">AfterRender</span>
    </span>
);

// Centered card used by /login, /forgot-password and /reset-password
export default function AuthShell({ title, subtitle, children, footer }) {
    return (
        <main className={`${jakarta.className} min-h-dvh bg-[#F6F7F9] text-gray-950 flex flex-col`}>
            <header className="mx-auto w-full max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between">
                <Link href="/" aria-label="AfterRender home">
                    <BrandMark />
                </Link>
                <Link href="/" className="text-[13px] font-medium text-gray-500 hover:text-gray-900 transition-colors">
                    afterrender.com
                </Link>
            </header>

            <div className="flex-1 flex items-start sm:items-center justify-center px-4 pt-4 pb-16 sm:py-10">
                <div className="w-full max-w-[380px]">
                    <div className="rounded-xl bg-white border border-gray-200 shadow-[0_1px_3px_rgba(16,24,40,0.06)] px-5 py-6 sm:px-7 sm:py-7">
                        <h1 className="text-[20px] font-bold tracking-tight">{title}</h1>
                        {subtitle && <p className="mt-1 text-[13.5px] leading-relaxed text-gray-500">{subtitle}</p>}
                        <div className="mt-5">{children}</div>
                    </div>
                    {footer && <div className="mt-4 text-center text-[13px] text-gray-500">{footer}</div>}
                </div>
            </div>
        </main>
    );
}
