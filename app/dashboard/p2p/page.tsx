export const dynamic = "force-dynamic";

import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import P2PConsole from "./P2PConsole";

export default async function P2PPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const isSuperAdmin = user.role === "super_admin";
  const isAdmin = user.role === "admin" || isSuperAdmin;

  return (
    <div>
      <P2PConsole currentUser={user} isAdmin={isAdmin} />
    </div>
  );
}
