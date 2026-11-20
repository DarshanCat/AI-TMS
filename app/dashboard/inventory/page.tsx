import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import InventoryTable, { type Row } from "./InventoryTable";

export default async function InventoryPage() {
  const user = await getCurrentUser();
  const isAdmin = user?.role === "admin";

  const supabase = await createClient();
  const { data } = await supabase
    .from("tool_inventory")
    .select("tool_id,name,type,status,loc,avail,inuse,wregr,atregr,wscrap,scrap,owned,life,expected_life,life_uom")
    .order("tool_id", { ascending: true })
    .limit(3000);

  const rows = (data as Row[] | null) ?? [];

  return (
    <div>
      <h1 className="page-title">Inventory</h1>
      <p className="page-sub">
        {rows.length > 0
          ? `${rows.length.toLocaleString()} tools · live inventory across the crib.`
          : "No tools found in inventory. Inward tools from the Inbox or click '+ Add Tool' to populate."}
      </p>
      <InventoryTable rows={rows} live={true} isAdmin={isAdmin} />
    </div>
  );
}
