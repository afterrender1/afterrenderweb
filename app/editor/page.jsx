import { requireEditorSession } from "@/app/lib/session";
import EditorWorkspace from "@/components/editor/EditorWorkspace";

export const metadata = { title: "Your sheet" };

export default async function EditorPage() {
    const { user } = await requireEditorSession();
    return <EditorWorkspace name={user.name || ""} email={user.email} />;
}
