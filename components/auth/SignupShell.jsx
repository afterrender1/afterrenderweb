import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { Inter, Playfair_Display } from "@/app/lib/fonts";
import AuthReelWall from "./AuthReelWall";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["400"], style: ["italic"] });

const Logo = ({ className = "" }) => (
    <Link href="/" aria-label="AfterRender home" className={`inline-flex ${className}`}>
        <Image src="/logos/arlogo.png" alt="AfterRender" width={1932} height={490} sizes="200px" priority className="h-auto w-[176px] lg:w-[200px]" />
    </Link>
);

const LEGAL = [
    { label: "Plans", href: "/pricing" },
    { label: "Our work", href: "/our-work" },
    { label: "Terms", href: "/terms-conditions" },
    { label: "Privacy", href: "/privacy-policy" },
];

// Dark two-column frame for /signup: brand panel on the left (lg+), the form on the right
export default function SignupShell({ children }) {
    return (
        <main className={`${inter.className} min-h-dvh bg-[#050507] text-white antialiased lg:grid lg:grid-cols-2 lg:gap-4 lg:p-4`}>
            <aside
                aria-hidden="true"
                className="relative isolate hidden overflow-hidden rounded-[22px] lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12"
                style={{
                    background:
                        "radial-gradient(55% 45% at 22% 14%, rgba(110,150,225,.42), transparent 70%), radial-gradient(48% 42% at 84% 86%, rgba(37,99,235,.42), transparent 72%), linear-gradient(165deg, #10275f 0%, #081537 52%, #0b1f5c 100%)",
                }}
            >
                <AuthReelWall />
                <Logo className="relative z-10 self-start" />

                <div className="relative z-10">
                    <div className="mb-7 inline-flex items-center gap-3 rounded-xl border border-white/10 bg-black/35 p-2 pr-5 backdrop-blur-sm">
                        <span className="grid h-11 w-9 place-items-center rounded-lg bg-[#2453e6]">
                            <Play className="h-3.5 w-3.5 fill-white text-white" />
                        </span>
                        <span className="block">
                            <span className="block text-[13px] font-semibold leading-tight">Every edit in one place</span>
                            <span className="mt-0.5 block text-[12px] leading-tight text-[#9cc2ff]">Order, track and download</span>
                            <span className="mt-1.5 block h-[3px] w-full rounded-full bg-[#5b9cf8]" />
                        </span>
                    </div>

                    <p className="text-[44px] font-bold leading-[1.04] tracking-[-0.03em] xl:text-[52px]">
                        We edit videos that
                        <span className={`${playfair.className} block font-normal tracking-[-0.01em] text-[#c3dafe]`}>stop the scroll.</span>
                    </p>
                    <p className="mt-5 text-[14px] text-white/75">
                        50M+ views generated for creators and brands
                    </p>
                </div>
            </aside>

            <section className="flex min-h-dvh flex-col items-center justify-center px-5 py-12 lg:min-h-0">
                <div className="w-full max-w-[340px]">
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
