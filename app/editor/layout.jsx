import { Plus_Jakarta_Sans } from "@/app/lib/fonts";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

// Editor workspace: private, never indexed. The page checks the session and the editor role itself.
export const metadata = {
    title: { template: "%s | AfterRender Editor", default: "Editor | AfterRender" },
    robots: { index: false, follow: false },
};

export default function EditorLayout({ children }) {
    return <div className={jakarta.className}>{children}</div>;
}
