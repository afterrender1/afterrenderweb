import { Manrope } from "@/app/lib/fonts";
import HomeFooter from "./HomeFooter";

const manrope = Manrope({ subsets: ["latin"], weight: ["200", "300", "400", "500", "600", "700", "800"] });

// Page frame of the 2026 design: dark theme, Manrope, wide-screen scaling and the footer.
// Pages put their hero (PageHero, which carries the navbar) and sections inside.
export default function SiteShell({ children, before = null }) {
  return (
    <div className={`ar-site ar-scale ${manrope.variable} ${manrope.className} min-h-screen overflow-x-clip`}>
      {before}
      <main id="main-content">{children}</main>
      <HomeFooter />
    </div>
  );
}
