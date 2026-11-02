import { createClient } from "@/lib/supabase/server";
import DailyView, { type LedgerRow } from "./DailyView";

export default async function DailyPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tool_ledger")
    .select("id,ts,tool_id,txn_type,qty,person,machine,tofrom,condition,remarks")
    .order("ts", { ascending: false })
    .limit(5000);

  const rows = (data as LedgerRow[] | null) ?? [];
  const live = rows.length > 0;

  return (
    <div>
      <h1 className="page-title">Daily Register</h1>
      <p className="page-sub">
        {live
          ? "Daily transaction ledger — browse folders by day or filter by month, with full Excel export."
          : "No transactions posted yet. Daily folders will appear once transactions are recorded."}
      </p>
      <DailyView rows={rows} />
    </div>
  );
}
