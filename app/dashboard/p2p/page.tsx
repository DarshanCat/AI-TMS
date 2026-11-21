export const dynamic = "force-dynamic";

import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import P2PConsole from "./P2PConsole";

export default async function P2PPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; po_no?: string; pr_no?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const resolvedParams = searchParams ? await searchParams : {};
  const isSuperAdmin = user.role === "super_admin";
  const isAdmin = user.role === "admin" || isSuperAdmin;

  return (
    <div>
      <P2PConsole
        currentUser={user}
        isAdmin={isAdmin}
        initialTabParam={resolvedParams?.tab}
        targetPoNo={resolvedParams?.po_no}
        targetPrNo={resolvedParams?.pr_no}
      />
    </div>
  );
}
