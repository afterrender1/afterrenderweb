import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { Manrope } from "@/app/lib/fonts";
import AuthReelWall from "./AuthReelWall";

const manrope = Manrope({ subsets: ["latin"], weight: ["200", "300", "400", "500", "600", "700", "800"] });

const Logo = ({ className = "" }) => (
    <Link href="/" aria-label="AfterRender home" className={`inline-flex ${className}`}>
        <Image src="/logos/arlogo-white.png" alt="AfterRender" width={1666} height={210} sizes="200px" priority className="h-auto w-[164px] lg:w-[188px]" />
    </Link>
);

const LEGAL = [
    { label: "Plans", href: "/pricing" },
    { label: "Our work", href: "/our-work" },
    { label: "Terms", href: "/terms-conditions" },
    { label: "Privacy", href: "/privacy-policy" },
];

// Dark two-column frame for the auth pages: brand panel on the left (lg+), the form on the right
export default function SignupShell({ children }) {
    return (
        <main className={`ar-site ${manrope.variable} ${manrope.className} min-h-dvh lg:grid lg:grid-cols-2 lg:gap-3 lg:p-3`}>
            <aside
                aria-hidden="true"
                className="relative isolate hidden overflow-hidden rounded-[28px] bg-[#120a12] lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12"
            >
                <AuthReelWall />
                <Logo className="relative z-10 self-start" />

                <div className="relative z-10">
                    <div className="mb-7 inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0b0710]/60 p-2 pr-5 backdrop-blur-sm">
                        <span className="grid h-11 w-9 place-items-center rounded-xl bg-ar-coral">
                            <Play className="h-3.5 w-3.5 fill-[#0b0710] text-[#0b0710]" />
                        </span>
                        <span className="block">
                            <span className="block text-[13px] font-semibold leading-tight">Every edit in one place</span>
                            <span className="mt-0.5 block text-[12px] leading-tight text-white/60">Order, track and download</span>
                            <span className="mt-1.5 block h-[3px] w-full rounded-full bg-ar-coral/80" />
                        </span>
                    </div>

                    <p className="ar-display text-[46px] xl:text-[56px]">
                        We edit videos that <strong className="block">stop the scroll.</strong>
                    </p>
                    <p className="mt-5 text-[14px] text-white/70">50M+ views generated for creators and brands</p>
                </div>
            </aside>

            <section className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-12 lg:min-h-0">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_40%_at_50%_0%,rgba(88,44,76,0.55)_0%,rgba(18,10,18,0)_80%)] lg:bg-[radial-gradient(45%_40%_at_50%_45%,rgba(88,44,76,0.28)_0%,rgba(11,7,16,0)_80%)]"
                />
                <div className="relative w-full max-w-[360px]">
                    <Logo className="mb-10 lg:hidden" />
                    {children}
                    <nav aria-label="Legal" className="mt-10 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[12px] text-white/45">
                        {LEGAL.map(({ label, href }) => (
                            <Link key={href} href={href} className="underline underline-offset-2 hover:text-white/80">
                                {label}
                            </Link>
                        ))}
                    </nav>
                </div>
            </section>
        </main>
    );
}
