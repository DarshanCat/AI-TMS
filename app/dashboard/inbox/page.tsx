import { getCurrentUser } from "@/lib/auth";
import InboxForms from "./InboxForms";

export default async function InboxPage() {
  const user = await getCurrentUser();
  const isViewer = user?.role === "viewer";

  return (
    <div>
      <h1 className="page-title">Inbox — batch entry</h1>
      <p className="page-sub">
        Pick a transaction type, fill the shared header once, add one row per tool, then post.
        Every row is validated by the engine before it writes to the ledger.
      </p>
      {isViewer && (
        <div
          style={{
            background: "#e0f2fe",
            border: "1px solid #bae6fd",
            borderRadius: 6,
            padding: "10px 16px",
            marginBottom: 16,
            color: "#0369a1",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          👁️ Viewing Mode Active: You have Executive Viewer access. You can explore entry forms and live registers in read-only mode.
        </div>
      )}
      <InboxForms isReadOnly={isViewer} />
    </div>
  );
}
