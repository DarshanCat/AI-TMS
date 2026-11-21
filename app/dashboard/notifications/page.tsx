export const dynamic = "force-dynamic";

import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import NotificationCenter from "../p2p/NotificationCenter";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const isAdmin = ["admin", "super_admin"].includes(user.role || "");
  if (!isAdmin) redirect("/dashboard/p2p");

  return (
    <div style={{ padding: "24px 30px", maxWidth: 1400, margin: "0 auto" }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px", color: "#0f2b35" }}>
          P2P Notifications &amp; Approval Alert Center
        </h1>
        <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
          Monitor live email deliveries, outbox events, and configure role-based recipient routing.
        </p>
      </div>
      <NotificationCenter currentUser={user} isAdmin={isAdmin} />
    </div>
  );
}
