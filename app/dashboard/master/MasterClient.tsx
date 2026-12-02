"use client";

import { useState } from "react";
import type { MasterToolRow, RegrindRow, ScrapRow } from "./page";

export default function MasterClient({
  initialTools,
  initialRegrind,
  initialScrap,
  vendorSuggestions = [],
  brandSuggestions = [],
  isAdmin,
}: {
  initialTools: MasterToolRow[];
  initialRegrind: RegrindRow[];
  initialScrap: ScrapRow[];
  vendorSuggestions?: string[];
  brandSuggestions?: string[];
  isAdmin: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"master" | "regrind" | "scrap">("master");
  const [q, setQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "A" | "B" | "C">("ALL");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Data states
  const [tools, setTools] = useState<MasterToolRow[]>(initialTools);
  const [regrind, setRegrind] = useState<RegrindRow[]>(initialRegrind);
  const [scrap, setScrap] = useState<ScrapRow[]>(initialScrap);

  // Modals
  const [showAddTool, setShowAddTool] = useState(false);
  const [showEditTool, setShowEditTool] = useState<MasterToolRow | null>(null);
  const [showAddRegrind, setShowAddRegrind] = useState(false);
  const [showAddScrap, setShowAddScrap] = useState(false);

  // Add Tool Form
  const [newToolId, setNewToolId] = useState("");
  const [newToolName, setNewToolName] = useState("");
  const [newToolCategory, setNewToolCategory] = useState<"A" | "B" | "C">("B");
  const [newToolType, setNewToolType] = useState("Solid Carbide");
  const [newToolLoc, setNewToolLoc] = useState("VSPL store");
  const [newToolVendor, setNewToolVendor] = useState("");
  const [newToolBrand, setNewToolBrand] = useState("");
  const [newToolSupplierCode, setNewToolSupplierCode] = useState("");
  const [newToolPrice, setNewToolPrice] = useState("");
  const [newToolPoPrice, setNewToolPoPrice] = useState("");
  const [newToolExpectedLife, setNewToolExpectedLife] = useState("");
  const [newToolLifeUom, setNewToolLifeUom] = useState("Meters");
  const [newToolCurrentLife, setNewToolCurrentLife] = useState("");
  const [newToolMaxRegrind, setNewToolMaxRegrind] = useState("0");
  const [newToolRegrindCount, setNewToolRegrindCount] = useState("0");
  const [newToolQty, setNewToolQty] = useState(1);

  // Edit Tool Form
  const [editToolId, setEditToolId] = useState("");
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState<"A" | "B" | "C">("B");
  const [editType, setEditType] = useState("");
  const [editLoc, setEditLoc] = useState("");
  const [editVendor, setEditVendor] = useState("");
  const [editBrand, setEditBrand] = useState("");
  const [editSupplierCode, setEditSupplierCode] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editPoPrice, setEditPoPrice] = useState("");
  const [editExpectedLife, setEditExpectedLife] = useState("");
  const [editLifeUom, setEditLifeUom] = useState("Meters");
  const [editCurrentLife, setEditCurrentLife] = useState("");
  const [editMaxRegrind, setEditMaxRegrind] = useState("0");
  const [editRegrindCount, setEditRegrindCount] = useState("0");

  // Regrind Inward Return Modal
  const [receiveRegrindRow, setReceiveRegrindRow] = useState<RegrindRow | null>(null);
  const [returnDc, setReturnDc] = useState("");
  const [returnLife, setReturnLife] = useState("");
  const [returnCost, setReturnCost] = useState("");
  const [returnPerson, setReturnPerson] = useState("Tool Engineer");
  const [returnRemarks, setReturnRemarks] = useState("");

  // Add Regrind Form
  const [regrindToolId, setRegrindToolId] = useState("");
  const [regrindVendor, setRegrindVendor] = useState("Sri Ram cutting tools");
  const [regrindDate, setRegrindDate] = useState(new Date().toISOString().slice(0, 10));
  const [regrindQty, setRegrindQty] = useState(1);
  const [regrindDc, setRegrindDc] = useState("");
  const [regrindSentBy, setRegrindSentBy] = useState("Setter");
  const [regrindRemarks, setRegrindRemarks] = useState("to regrind vendor");

  // Add Scrap Form
  const [scrapToolId, setScrapToolId] = useState("");
  const [scrapDate, setScrapDate] = useState(new Date().toISOString().slice(0, 10));
  const [scrapQty, setScrapQty] = useState(1);
  const [scrapStatus, setScrapStatus] = useState("Scrapped");
  const [scrapCondition, setScrapCondition] = useState("Worn-out");
  const [scrapDc, setScrapDc] = useState("");
  const [scrapPerson, setScrapPerson] = useState("Setter");
  const [scrapRemarks, setScrapRemarks] = useState("to disposal store");

  // Unique vendor and brand suggestions combining initial + live tools
  const allVendors = Array.from(
    new Set([
      ...vendorSuggestions,
      ...tools.map((t) => t.vendor).filter(Boolean),
    ])
  ).sort();

  const allBrands = Array.from(
    new Set([
      ...brandSuggestions,
      ...tools.map((t) => t.brand).filter(Boolean),
    ])
  ).sort();

  // Metrics
  const activeVendorsCount = new Set(tools.map((t) => t.vendor).filter(Boolean)).size;
  const activeBrandsCount = new Set(tools.map((t) => t.brand).filter(Boolean)).size;
  const toolsWithLifeRating = tools.filter((t) => t.expected_life && Number(t.expected_life) > 0).length;
  const totalValuation = tools.reduce((sum, t) => {
    return sum + (t.unit_price ? Number(t.unit_price) * (t.owned || 0) : 0);
  }, 0);

  // Filtering
  const filtTools = tools.filter((t) => {
    if (categoryFilter !== "ALL") {
      const toolCat = (t.category || "B").toUpperCase();
      if (toolCat !== categoryFilter) return false;
    }
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      t.tool_id.toLowerCase().includes(s) ||
      t.name.toLowerCase().includes(s) ||
      t.type.toLowerCase().includes(s) ||
      (t.category || "").toLowerCase().includes(s) ||
      t.storage_location.toLowerCase().includes(s) ||
      (t.vendor || "").toLowerCase().includes(s) ||
      (t.brand || "").toLowerCase().includes(s) ||
      (t.supplier_code || "").toLowerCase().includes(s) ||
      (t.unit_price !== null && String(t.unit_price).includes(s)) ||
      (t.po_price !== null && String(t.po_price).includes(s)) ||
      (t.expected_life !== null && String(t.expected_life).includes(s))
    );
  });

  const filtRegrind = regrind.filter((r) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      r.tool_id.toLowerCase().includes(s) ||
      (r.vendor || "").toLowerCase().includes(s) ||
      (r.dc_no || "").toLowerCase().includes(s) ||
      (r.remarks || "").toLowerCase().includes(s)
    );
  });

  const filtScrap = scrap.filter((r) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      r.tool_id.toLowerCase().includes(s) ||
      (r.condition_vendor || "").toLowerCase().includes(s) ||
      (r.remarks || "").toLowerCase().includes(s)
    );
  });

  const fmtDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

  const fmtCurrency = (val: number | null) => {
    if (val === null || val === undefined || isNaN(val)) return "—";
    return "₹" + Number(val).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  };

  // Handlers: Tool Master
  async function handleAddTool(e: React.FormEvent) {
    e.preventDefault();
    if (!newToolId.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const expLife = newToolExpectedLife ? Number(newToolExpectedLife) : null;
      const curLife = newToolCurrentLife ? Number(newToolCurrentLife) : null;
      const res = await fetch("/api/admin/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: newToolId.trim(),
          name: newToolName.trim() || newToolId.trim(),
          category: newToolCategory,
          type: newToolType.trim(),
          loc: newToolLoc.trim(),
          vendor: newToolVendor.trim(),
          brand: newToolBrand.trim(),
          supplier_code: newToolSupplierCode.trim(),
          unit_price: newToolPrice ? Number(newToolPrice) : null,
          po_price: newToolPoPrice ? Number(newToolPoPrice) : null,
          expected_life: expLife,
          life_uom: newToolLifeUom.trim() || "Meters",
          current_life: curLife || 0,
          max_regrind: Number(newToolMaxRegrind) || 0,
          regrind_count: Number(newToolRegrindCount) || 0,
          avail: Number(newToolQty) || 0,
          life: curLife,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create tool");

      const newRow: MasterToolRow = {
        tool_id: newToolId.trim(),
        name: newToolName.trim() || newToolId.trim(),
        type: newToolType.trim(),
        category: newToolCategory,
        storage_location: newToolLoc.trim(),
        vendor: newToolVendor.trim(),
        brand: newToolBrand.trim(),
        supplier_code: newToolSupplierCode.trim(),
        unit_price: newToolPrice ? Number(newToolPrice) : null,
        po_price: newToolPoPrice ? Number(newToolPoPrice) : null,
        expected_life: expLife,
        life_uom: newToolLifeUom.trim() || "Meters",
        current_life: curLife || 0,
        max_regrind: Number(newToolMaxRegrind) || 0,
        regrind_count: Number(newToolRegrindCount) || 0,
        status: "Available",
        avail: Number(newToolQty) || 0,
        inuse: 0,
        owned: Number(newToolQty) || 0,
        life: curLife,
      };

      setTools((prev) => [newRow, ...prev]);
      setShowAddTool(false);
      setNewToolId("");
      setNewToolName("");
      setNewToolCategory("B");
      setNewToolVendor("");
      setNewToolBrand("");
      setNewToolSupplierCode("");
      setNewToolPrice("");
      setNewToolPoPrice("");
      setNewToolExpectedLife("");
      setNewToolLifeUom("Meters");
      setNewToolCurrentLife("");
      setNewToolMaxRegrind("0");
      setNewToolRegrindCount("0");
      setMsg({ ok: true, text: `Tool ${newRow.tool_id} (Category ${newToolCategory}) registered into Master catalog with Purchase Price ₹ and regrind capacity!` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  function openEdit(t: MasterToolRow) {
    setShowEditTool(t);
    setEditToolId(t.tool_id);
    setEditName(t.name);
    setEditCategory((["A", "B", "C"].includes((t.category || "").toUpperCase()) ? (t.category.toUpperCase() as "A" | "B" | "C") : "B"));
    setEditType(t.type);
    setEditLoc(t.storage_location);
    setEditVendor(t.vendor || "");
    setEditBrand(t.brand || "");
    setEditSupplierCode(t.supplier_code || "");
    setEditPrice(t.unit_price !== null ? String(t.unit_price) : "");
    setEditPoPrice(t.po_price !== null && t.po_price !== undefined ? String(t.po_price) : "");
    setEditExpectedLife(t.expected_life !== null ? String(t.expected_life) : "");
    setEditLifeUom(t.life_uom || "Meters");
    setEditCurrentLife(t.current_life !== null ? String(t.current_life) : (t.life !== null ? String(t.life) : ""));
    setEditMaxRegrind(t.max_regrind !== undefined && t.max_regrind !== null ? String(t.max_regrind) : "0");
    setEditRegrindCount(t.regrind_count !== undefined && t.regrind_count !== null ? String(t.regrind_count) : "0");
  }

  async function handleEditTool(e: React.FormEvent) {
    e.preventDefault();
    if (!showEditTool) return;
    const cleanNewId = editToolId.trim();
    if (!cleanNewId) {
      setMsg({ ok: false, text: "Tool ID cannot be empty." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const expLife = editExpectedLife ? Number(editExpectedLife) : null;
      const curLife = editCurrentLife ? Number(editCurrentLife) : null;
      const res = await fetch("/api/admin/tools", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: showEditTool.tool_id,
          new_tool_id: cleanNewId,
          name: editName.trim(),
          category: editCategory,
          type: editType.trim(),
          loc: editLoc.trim(),
          vendor: editVendor.trim(),
          brand: editBrand.trim(),
          supplier_code: editSupplierCode.trim(),
          unit_price: editPrice ? Number(editPrice) : null,
          po_price: editPoPrice ? Number(editPoPrice) : null,
          expected_life: expLife,
          life_uom: editLifeUom.trim() || "Meters",
          current_life: curLife || 0,
          max_regrind: Number(editMaxRegrind) || 0,
          regrind_count: Number(editRegrindCount) || 0,
          life: curLife,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update tool");

      const finalId = data.tool_id || cleanNewId;

      setTools((prev) =>
        prev.map((t) =>
          t.tool_id === showEditTool.tool_id
            ? {
                ...t,
                tool_id: finalId,
                name: editName.trim(),
                category: editCategory,
                type: editType.trim(),
                storage_location: editLoc.trim(),
                vendor: editVendor.trim(),
                brand: editBrand.trim(),
                supplier_code: editSupplierCode.trim(),
                unit_price: editPrice ? Number(editPrice) : null,
                po_price: editPoPrice ? Number(editPoPrice) : null,
                expected_life: expLife,
                life_uom: editLifeUom.trim() || "Meters",
                current_life: curLife || 0,
                max_regrind: Number(editMaxRegrind) || 0,
                regrind_count: Number(editRegrindCount) || 0,
                life: curLife,
              }
            : t
        )
      );

      // If ID changed, also sync regrind and scrap tables in state
      if (finalId !== showEditTool.tool_id) {
        setRegrind((prev) =>
          prev.map((r) => (r.tool_id === showEditTool.tool_id ? { ...r, tool_id: finalId } : r))
        );
        setScrap((prev) =>
          prev.map((s) => (s.tool_id === showEditTool.tool_id ? { ...s, tool_id: finalId } : s))
        );
      }

      setShowEditTool(null);
      setMsg({
        ok: true,
        text: data.message || `Tool record updated successfully.`,
      });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTool(toolId: string) {
    if (!confirm(`Are you sure you want to permanently delete tool "${toolId}" from Master and Inventory?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/tools?tool_id=${encodeURIComponent(toolId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete tool");

      setTools((prev) => prev.filter((t) => t.tool_id !== toolId));
      setMsg({ ok: true, text: `Tool ${toolId} permanently deleted from Master.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleRecalculateABC() {
    if (!confirm("Run system auto-calculation of Tool Categories (A, B, C) based on actual shop-floor issue frequency and active usage?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/tools/recalculate-abc", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to auto-calculate ABC categories");

      if (Array.isArray(data.tools)) {
        const catMap = new Map<string, string>(data.tools.map((t: any) => [t.tool_id, t.category]));
        setTools((prev) =>
          prev.map((t) => ({
            ...t,
            category: catMap.get(t.tool_id) || t.category,
          }))
        );
      }
      setMsg({ ok: true, text: data.message });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  // Handlers: Regrind
  async function handleAddRegrind(e: React.FormEvent) {
    e.preventDefault();
    if (!regrindToolId.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/regrind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: regrindToolId.trim(),
          vendor: regrindVendor.trim(),
          event_date: regrindDate,
          qty: Number(regrindQty) || 1,
          dc_no: regrindDc.trim(),
          sent_by: regrindSentBy.trim(),
          remarks: regrindRemarks.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add regrind entry");

      setRegrind((prev) => [data.entry, ...prev]);
      setShowAddRegrind(false);
      setRegrindToolId("");
      setRegrindDc("");
      setMsg({ ok: true, text: `Regrind dispatch entry for ${regrindToolId} saved.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRegrind(id: number, toolId: string) {
    if (!confirm(`Delete regrind dispatch record for ${toolId}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/regrind?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete regrind entry");

      setRegrind((prev) => prev.filter((r) => r.id !== id));
      setMsg({ ok: true, text: `Regrind entry deleted.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  function openReceiveRegrindModal(row: RegrindRow) {
    const matchedTool = tools.find((t) => t.tool_id.toLowerCase() === row.tool_id.toLowerCase());
    const baseLife = matchedTool?.base_expected_life || matchedTool?.expected_life || 60;
    setReceiveRegrindRow(row);
    setReturnDc(row.dc_no ? `RET-${row.dc_no}` : "");
    setReturnLife(String(baseLife));
    setReturnCost("");
    setReturnPerson("Tool Engineer");
    setReturnRemarks("Regrind completed and returned to store");
  }

  async function handleConfirmRegrindReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!receiveRegrindRow) return;
    setBusy(true);
    setMsg(null);
    try {
      const addedLife = returnLife ? Number(returnLife) : null;
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          txns: [
            {
              id: receiveRegrindRow.tool_id,
              type: "RECEIPT",
              qty: Number(receiveRegrindRow.qty) || 1,
              tofrom: receiveRegrindRow.vendor || "",
              dc: returnDc.trim(),
              life: addedLife,
              regrind_cost: returnCost ? Number(returnCost) : null,
              person: returnPerson.trim(),
              remark: returnRemarks.trim(),
            }
          ]
        })
      });
      const data = await res.json();
      if (!res.ok || (data.results && !data.results[0]?.ok)) {
        throw new Error(data.results?.[0]?.errors?.join(", ") || data.error || "Failed to process regrind return.");
      }

      // Update local state:
      const toolId = receiveRegrindRow.tool_id;
      setRegrind((prev) => prev.filter((r) => r.id !== receiveRegrindRow.id));
      setTools((prev) =>
        prev.map((t) => {
          if (t.tool_id.toLowerCase() === toolId.toLowerCase()) {
            const baseLife = Number(t.base_expected_life || t.expected_life || 60);
            const cycleAdd = addedLife && addedLife > 0 ? addedLife : baseLife;
            const newExpLife = (Number(t.expected_life) || 0) + cycleAdd;
            const newRegrindCount = (Number(t.regrind_count) || 0) + 1;
            return {
              ...t,
              expected_life: newExpLife,
              base_expected_life: baseLife,
              regrind_count: newRegrindCount,
              avail: (t.avail || 0) + (Number(receiveRegrindRow.qty) || 1),
              status: "Available",
            };
          }
          return t;
        })
      );

      setMsg({
        ok: true,
        text: `Tool ${toolId} successfully received back from regrind! Total expected life expanded (continues from current life).`
      });
      setReceiveRegrindRow(null);
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  // Handlers: Scrap
  async function handleAddScrap(e: React.FormEvent) {
    e.preventDefault();
    if (!scrapToolId.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/scrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: scrapToolId.trim(),
          event_date: scrapDate,
          qty: Number(scrapQty) || 1,
          status: scrapStatus.trim(),
          condition_vendor: scrapCondition.trim(),
          dc_no: scrapDc.trim(),
          person: scrapPerson.trim(),
          remarks: scrapRemarks.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add scrap record");

      setScrap((prev) => [data.entry, ...prev]);
      setShowAddScrap(false);
      setScrapToolId("");
      setMsg({ ok: true, text: `Scrap record for ${scrapToolId} added.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteScrap(id: number, toolId: string) {
    if (!confirm(`Delete scrap record for ${toolId}?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/scrap?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete scrap record");

      setScrap((prev) => prev.filter((s) => s.id !== id));
      setMsg({ ok: true, text: `Scrap record deleted.` });
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
        <div>
          <h1 className="page-title">Tool Master Module</h1>
          <p className="page-sub">
            Authoritative catalog with permanent home locations, plus Regrinding & Scrap audit registers.
          </p>
        </div>

        {isAdmin && (
          <div style={{ display: "flex", gap: 8 }}>
            {activeTab === "master" && (
              <button
                onClick={() => setShowAddTool(true)}
                style={{
                  background: "#1e4e5c",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 14px",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                + Add Tool to Master
              </button>
            )}
            {activeTab === "regrind" && (
              <button
                onClick={() => setShowAddRegrind(true)}
                style={{
                  background: "#8e44ad",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 14px",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                + Add Regrind Dispatch
              </button>
            )}
            {activeTab === "scrap" && (
              <button
                onClick={() => setShowAddScrap(true)}
                style={{
                  background: "#c0392b",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 14px",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                + Add Scrap Record
              </button>
            )}
          </div>
        )}
      </div>

      {/* Metric Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 18 }}>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #1e4e5c" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Master Catalog</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#1e4e5c" }}>{tools.length.toLocaleString()} tools</div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #ef4444" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Category ABC Breakdown</div>
          <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span style={{ color: "#b91c1c", background: "#fee2e2", padding: "2px 6px", borderRadius: 4 }}>A (High): {tools.filter(t => (t.category || "B").toUpperCase() === "A").length}</span>
            <span style={{ color: "#b45309", background: "#fef3c7", padding: "2px 6px", borderRadius: 4 }}>B (Med): {tools.filter(t => (t.category || "B").toUpperCase() === "B").length}</span>
            <span style={{ color: "#1d4ed8", background: "#dbeafe", padding: "2px 6px", borderRadius: 4 }}>C (Rare): {tools.filter(t => (t.category || "B").toUpperCase() === "C").length}</span>
          </div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #00838f" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Vendors & Brands</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#00838f" }}>{activeVendorsCount} vendors · {activeBrandsCount} makes</div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #27ae60" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Total Catalog Valuation</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#27ae60" }}>{fmtCurrency(totalValuation)}</div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #8e44ad" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Sent to Regrinding</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#8e44ad" }}>{regrind.length} logs</div>
        </div>
        <div className="panel" style={{ padding: "14px 18px", borderLeft: "4px solid #c0392b" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c7a89", textTransform: "uppercase" }}>Scrap History</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, color: "#c0392b" }}>{scrap.length} logs</div>
        </div>
      </div>

      {/* Notification Toast */}
      {msg && (
        <div
          style={{
            padding: "10px 16px",
            marginBottom: 14,
            borderRadius: 6,
            fontSize: 13,
            background: msg.ok ? "#d4edda" : "#f8d7da",
            color: msg.ok ? "#155724" : "#721c24",
            border: `1px solid ${msg.ok ? "#c3e6cb" : "#f5c6cb"}`,
          }}
        >
          {msg.text}
        </div>
      )}

      {/* Tabs & Search Toolbar */}
      <div className="toolbar" style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <button
          className={activeTab === "master" ? "btn" : "btn-ghost"}
          style={{ padding: "7px 14px", fontSize: 12, borderRadius: 6, cursor: "pointer" }}
          onClick={() => setActiveTab("master")}
        >
          📦 Tool Master ({tools.length})
        </button>
        <button
          className={activeTab === "regrind" ? "btn" : "btn-ghost"}
          style={{ padding: "7px 14px", fontSize: 12, borderRadius: 6, cursor: "pointer" }}
          onClick={() => setActiveTab("regrind")}
        >
          🔄 Sent to Regrinding ({regrind.length})
        </button>
        <button
          className={activeTab === "scrap" ? "btn" : "btn-ghost"}
          style={{ padding: "7px 14px", fontSize: 12, borderRadius: 6, cursor: "pointer" }}
          onClick={() => setActiveTab("scrap")}
        >
          🗑️ Scrap History ({scrap.length})
        </button>

        <div style={{ flex: 1 }} />
        {activeTab === "master" && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#6c7a89" }}>Category:</span>
              <select
                className="input"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as any)}
                style={{ padding: "6px 10px", fontSize: 12, fontWeight: 700, borderRadius: 6, minWidth: 160 }}
              >
                <option value="ALL">All Categories ({tools.length})</option>
                <option value="A">🔴 A · High Use ({tools.filter(t => (t.category || "B").toUpperCase() === "A").length})</option>
                <option value="B">🟡 B · Medium Use ({tools.filter(t => (t.category || "B").toUpperCase() === "B").length})</option>
                <option value="C">🔵 C · Rare Use ({tools.filter(t => (t.category || "B").toUpperCase() === "C").length})</option>
              </select>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={handleRecalculateABC}
                disabled={busy}
                style={{
                  padding: "6px 12px",
                  fontSize: 12,
                  fontWeight: 700,
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  color: "#0f172a",
                  cursor: busy ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  whiteSpace: "nowrap",
                }}
                title="Recalculate A/B/C categories based on shop-floor issue frequency and active usage"
              >
                ⚡ Auto-Calculate ABC
              </button>
            )}
          </div>
        )}
        <input
          className="input"
          placeholder="Search records…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ maxWidth: 260 }}
        />
      </div>

      {/* Tab 1: Tool Master Table */}
      {activeTab === "master" && (
        <div className="panel" style={{ overflow: "auto", maxHeight: "68vh" }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Tool ID</th>
                <th>Category</th>
                <th>Tool Name</th>
                <th>Type</th>
                <th>Permanent Storage Location</th>
                <th>Supplier & Make</th>
                <th className="right">P Price (₹)</th>
                <th className="right">PO Price (₹)</th>
                <th className="right">Total Value</th>
                <th className="right">In Store</th>
                <th className="right">In Use</th>
                <th className="right">Owned</th>
                <th>Rated Capacity & Life Used</th>
                <th>Regrind Cycles</th>
                <th>Status</th>
                {isAdmin && <th style={{ textAlign: "center" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtTools.map((t) => {
                const rated = t.expected_life ? Number(t.expected_life) : null;
                const used = t.current_life ? Number(t.current_life) : (t.life ? Number(t.life) : 0);
                const uom = t.life_uom || "Meters";
                const pct = rated && rated > 0 ? Math.min(100, Math.round((used / rated) * 100)) : null;
                const healthColor = pct === null ? "#64748b" : pct < 70 ? "#10b981" : pct < 90 ? "#f59e0b" : "#ef4444";

                return (
                  <tr key={t.tool_id}>
                    <td className="id" style={{ fontWeight: 700 }}>{t.tool_id}</td>
                    <td>
                      {(() => {
                        const cat = (t.category || "B").toUpperCase();
                        if (cat === "A") {
                          return (
                            <span style={{ background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", padding: "2px 7px", borderRadius: 4, fontWeight: 800, fontSize: 11, display: "inline-flex", alignItems: "center", gap: 3, whiteSpace: "nowrap" }}>
                              🔴 A · High Use
                            </span>
                          );
                        }
                        if (cat === "C") {
                          return (
                            <span style={{ background: "#eff6ff", color: "#1e40af", border: "1px solid #bfdbfe", padding: "2px 7px", borderRadius: 4, fontWeight: 800, fontSize: 11, display: "inline-flex", alignItems: "center", gap: 3, whiteSpace: "nowrap" }}>
                              🔵 C · Rare Use
                            </span>
                          );
                        }
                        return (
                          <span style={{ background: "#fffbeb", color: "#92400e", border: "1px solid #fde68a", padding: "2px 7px", borderRadius: 4, fontWeight: 800, fontSize: 11, display: "inline-flex", alignItems: "center", gap: 3, whiteSpace: "nowrap" }}>
                            🟡 B · Medium Use
                          </span>
                        );
                      })()}
                    </td>
                    <td>{t.name}</td>
                    <td className="muted" style={{ fontSize: 12 }}>{t.type}</td>
                    <td>
                      <span
                        style={{
                          padding: "2px 8px",
                          background: "#eef2f5",
                          borderRadius: 4,
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#2c3e50",
                        }}
                      >
                        {t.storage_location || "VSPL store"}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        {t.vendor ? (
                          <span
                            style={{
                              padding: "2px 8px",
                              background: "#e8f4f8",
                              color: "#006680",
                              borderRadius: 4,
                              fontSize: 12,
                              fontWeight: 600,
                              display: "inline-block",
                            }}
                          >
                            {t.vendor}
                          </span>
                        ) : (
                          <span className="muted" style={{ fontSize: 12 }}>—</span>
                        )}
                        <div style={{ display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap" }}>
                          {t.brand && (
                            <span
                              style={{
                                fontSize: 10,
                                background: "#f0fdf4",
                                color: "#166534",
                                border: "1px solid #bbf7d0",
                                padding: "1px 5px",
                                borderRadius: 3,
                                fontWeight: 700,
                              }}
                            >
                              Make: {t.brand}
                            </span>
                          )}
                          {t.supplier_code && (
                            <span style={{ fontSize: 10, color: "#64748b" }}>
                              Code: {t.supplier_code}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="num" style={{ fontWeight: 700, color: t.unit_price ? "#166534" : "#95a5a6", fontSize: 13 }}>
                      {fmtCurrency(t.unit_price)}
                    </td>
                    <td className="num" style={{ fontWeight: 700, color: t.po_price ? "#0369a1" : "#95a5a6", fontSize: 13 }}>
                      {fmtCurrency(t.po_price)}
                    </td>
                    <td className="num" style={{ fontWeight: 700, color: t.unit_price ? "#27ae60" : "#95a5a6" }}>
                      {t.unit_price ? fmtCurrency(t.unit_price * t.owned) : "—"}
                    </td>
                    <td className="num">{t.avail}</td>
                    <td className="num">{t.inuse}</td>
                    <td className="num" style={{ fontWeight: 700 }}>{t.owned}</td>
                    <td style={{ minWidth: 170 }}>
                      {rated ? (
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 11, marginBottom: 3 }}>
                            <span style={{ fontWeight: 700, color: "#1e293b" }}>
                              {used} / {rated} {uom}
                            </span>
                            <span style={{ fontSize: 10, fontWeight: 700, color: healthColor }}>
                              {pct}% used
                            </span>
                          </div>
                          {/* Life capacity progress bar */}
                          <div style={{ width: "100%", height: 5, background: "#e2e8f0", borderRadius: 3, overflow: "hidden" }}>
                            <div style={{ width: `${pct}%`, height: "100%", background: healthColor, borderRadius: 3 }} />
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 3 }}>
                            <span style={{ fontSize: 9, color: (t.regrind_count || 0) > 0 ? "#7c3aed" : "#64748b", fontWeight: (t.regrind_count || 0) > 0 ? 600 : 400 }}>
                              {(t.regrind_count || 0) > 0
                                ? `Capacity: ${rated} ${uom} (Base ${t.base_expected_life || rated}m · Regrind #${t.regrind_count})`
                                : `Supplier Limit: ${rated} ${uom}`}
                            </span>
                            {t.max_regrind > 0 && (
                              <span style={{ fontSize: 9, color: "#7c3aed", fontWeight: 600, background: "#f5f3ff", padding: "1px 4px", borderRadius: 3 }}>
                                Regrind: ≤{t.max_regrind}x
                              </span>
                            )}
                          </div>
                        </div>
                      ) : used > 0 ? (
                        <div>
                          <span style={{ fontWeight: 600, color: "#2563eb", fontSize: 12 }}>
                            {used} {uom}
                          </span>
                          <div style={{ fontSize: 9, color: "#94a3b8" }}>No supplier limit set</div>
                        </div>
                      ) : (
                        <span className="muted" style={{ fontSize: 12 }}>—</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          <span style={{ fontWeight: 700, fontSize: 12, color: (t.regrind_count || 0) > 0 ? "#7c3aed" : "#334155", whiteSpace: "nowrap" }}>
                            🔄 {t.regrind_count || 0} / {t.max_regrind || 0} times
                          </span>
                          {t.max_regrind > 0 && (t.regrind_count || 0) >= t.max_regrind && (
                            <span style={{ fontSize: 9, background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", padding: "1px 4px", borderRadius: 3, fontWeight: 800 }}>
                              Limit Reached
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: 10, color: "#94a3b8" }}>
                          {t.max_regrind > 0 ? `Max: ${t.max_regrind} regrinds` : "No regrinding"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={"chip " + (t.status === "Available" ? "chip-avail" : t.status === "In Use" ? "chip-inuse" : "chip-wregr")}>
                        {t.status}
                      </span>
                    </td>
                  {isAdmin && (
                    <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                      <button
                        onClick={() => openEdit(t)}
                        style={{
                          background: "#f0f4f8",
                          border: "1px solid #c7cdd4",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                          marginRight: 6,
                        }}
                      >
                        ✏️ Edit
                      </button>
                      <button
                        onClick={() => handleDeleteTool(t.tool_id)}
                        disabled={busy}
                        style={{
                          background: "#fff0f0",
                          border: "1px solid #f5c6cb",
                          color: "#c0392b",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        🗑️ Delete
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
              {filtTools.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 16 : 15} style={{ textAlign: "center", padding: 30, color: "#888" }}>
                    No matching master tools found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Sent to Regrinding Table */}
      {activeTab === "regrind" && (
        <div className="panel" style={{ overflow: "auto", maxHeight: "68vh" }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tool ID</th>
                <th className="right">Qty</th>
                <th>Regrind Vendor</th>
                <th>DC No</th>
                <th>Sent By</th>
                <th>Remarks</th>
                <th style={{ textAlign: "center" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtRegrind.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{fmtDate(r.event_date)}</td>
                  <td className="id" style={{ fontWeight: 700 }}>{r.tool_id}</td>
                  <td className="num">{r.qty ?? 1}</td>
                  <td style={{ fontWeight: 600, color: "#6c3483" }}>{r.vendor || "—"}</td>
                  <td>{r.dc_no ? <span className="chip chip-inuse">{r.dc_no}</span> : "—"}</td>
                  <td>{r.sent_by || "—"}</td>
                  <td className="muted" style={{ fontSize: 12 }}>{r.remarks || "—"}</td>
                  <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                    <button
                      onClick={() => openReceiveRegrindModal(r)}
                      disabled={busy}
                      title="Inward / Receive tool back from regrind"
                      style={{
                        background: "#e0f2fe",
                        border: "1px solid #7dd3fc",
                        color: "#0369a1",
                        borderRadius: 4,
                        padding: "3px 10px",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                        marginRight: 6,
                      }}
                    >
                      📥 Inward
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteRegrind(r.id, r.tool_id)}
                        disabled={busy}
                        title="Delete regrind record"
                        style={{
                          background: "#fff0f0",
                          border: "1px solid #f5c6cb",
                          color: "#c0392b",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        🗑️
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtRegrind.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: "center", padding: 30, color: "#888" }}>
                    No regrind dispatch records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Scrap History Table */}
      {activeTab === "scrap" && (
        <div className="panel" style={{ overflow: "auto", maxHeight: "68vh" }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tool ID</th>
                <th className="right">Qty</th>
                <th>Status</th>
                <th>Condition / Vendor</th>
                <th>DC No</th>
                <th>Person</th>
                <th>Remarks</th>
                {isAdmin && <th style={{ textAlign: "center" }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtScrap.map((s) => (
                <tr key={s.id}>
                  <td className="muted">{fmtDate(s.event_date)}</td>
                  <td className="id" style={{ fontWeight: 700 }}>{s.tool_id}</td>
                  <td className="num">{s.qty ?? 1}</td>
                  <td><span className="chip chip-wscrap">{s.status || "Scrapped"}</span></td>
                  <td>{s.condition_vendor || "—"}</td>
                  <td>{s.dc_no || "—"}</td>
                  <td>{s.person || "—"}</td>
                  <td className="muted" style={{ fontSize: 12 }}>{s.remarks || "—"}</td>
                  {isAdmin && (
                    <td style={{ textAlign: "center" }}>
                      <button
                        onClick={() => handleDeleteScrap(s.id, s.tool_id)}
                        disabled={busy}
                        style={{
                          background: "#fff0f0",
                          border: "1px solid #f5c6cb",
                          color: "#c0392b",
                          borderRadius: 4,
                          padding: "3px 8px",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        🗑️
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filtScrap.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} style={{ textAlign: "center", padding: 30, color: "#888" }}>
                    No scrap history records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL: Add Tool to Master */}
      {showAddTool && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 560, maxWidth: "92vw", maxHeight: "90vh", overflow: "auto" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>+ Add Tool to Master Catalog</h2>
            <form onSubmit={handleAddTool}>
              {/* Section 1: Tool Identification */}
              <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: 6, marginBottom: 12, border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase", marginBottom: 8 }}>1. Tool Identification & Storage</div>
                <div style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Tool Category (ABC Movement Classification) *
                  </label>
                  <select
                    className="input"
                    style={{ width: "100%", fontWeight: 700 }}
                    value={newToolCategory}
                    onChange={(e) => setNewToolCategory(e.target.value as "A" | "B" | "C")}
                  >
                    <option value="A">🔴 Category A · High Use (Critical / Heavy Movement)</option>
                    <option value="B">🟡 Category B · Medium Use (Standard Consumption)</option>
                    <option value="C">🔵 Category C · Rare Use (Low / Specialized)</option>
                  </select>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool ID *</label>
                    <input required className="input" style={{ width: "100%" }} placeholder="e.g. SC 0800 120 01" value={newToolId} onChange={(e) => setNewToolId(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Name</label>
                    <input className="input" style={{ width: "100%" }} placeholder="e.g. DIA 8 SC Drill" value={newToolName} onChange={(e) => setNewToolName(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Type</label>
                    <input className="input" style={{ width: "100%" }} placeholder="e.g. Solid Carbide, Holder, Insert" value={newToolType} onChange={(e) => setNewToolType(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Permanent Storage Location *</label>
                    <input required className="input" style={{ width: "100%" }} placeholder="e.g. 7-A, 3-C, VSPL store" value={newToolLoc} onChange={(e) => setNewToolLoc(e.target.value)} />
                  </div>
                </div>
              </div>

              {/* Section 2: Supplier Details & Pricing */}
              <div style={{ background: "#f0fdf4", padding: "10px 14px", borderRadius: 6, marginBottom: 12, border: "1px solid #bbf7d0" }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#166534", textTransform: "uppercase", marginBottom: 8 }}>2. Supplier & Manufacturer Details</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Vendor / Supplier Name</label>
                    <input
                      list="vendors-datalist"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. METCUT, SHAKTI, SARVA"
                      value={newToolVendor}
                      onChange={(e) => setNewToolVendor(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Brand / Manufacturer Make</label>
                    <input
                      list="brands-datalist"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. GUHRING, WIDIA, SECO"
                      value={newToolBrand}
                      onChange={(e) => setNewToolBrand(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Supplier Item / Catalog Code</label>
                    <input
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. SUP-86702, ART-4401"
                      value={newToolSupplierCode}
                      onChange={(e) => setNewToolSupplierCode(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4, color: "#166534" }}>Purchase Price (P Price ₹ INR) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%", fontWeight: 700 }}
                      placeholder="e.g. 5000"
                      value={newToolPrice}
                      onChange={(e) => setNewToolPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4, color: "#0369a1" }}>PO Pricing (₹ INR) <span style={{ fontSize: 10, fontWeight: 600 }}>(Tool Engineer Only)</span></label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%", fontWeight: 700, borderColor: "#bae6fd" }}
                      placeholder="e.g. 4500"
                      value={newToolPoPrice}
                      onChange={(e) => setNewToolPoPrice(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Rated Tool Life & Regrind Capacity */}
              <div style={{ background: "#eff6ff", padding: "10px 14px", borderRadius: 6, marginBottom: 14, border: "1px solid #bfdbfe" }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#1e40af", textTransform: "uppercase", marginBottom: 8 }}>3. Supplier-Rated Tool Life & Regrind Capacity</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Rated Tool Life (Supplier Limit)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. 40 (rated cutting capacity)"
                      value={newToolExpectedLife}
                      onChange={(e) => setNewToolExpectedLife(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Life Unit of Measure (UOM)</label>
                    <select
                      className="input"
                      style={{ width: "100%" }}
                      value={newToolLifeUom}
                      onChange={(e) => setNewToolLifeUom(e.target.value)}
                    >
                      <option value="Meters">Meters (m)</option>
                      <option value="Holes">Holes (Nos)</option>
                      <option value="Components">Components / Pcs</option>
                      <option value="Parts">Parts</option>
                      <option value="Minutes">Minutes</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Cumulative Life Used</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="0"
                      value={newToolCurrentLife}
                      onChange={(e) => setNewToolCurrentLife(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Max Regrinds Allowed</label>
                    <input
                      type="number"
                      min="0"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. 3"
                      value={newToolMaxRegrind}
                      onChange={(e) => setNewToolMaxRegrind(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Times Regrinded (Current)</label>
                    <input
                      type="number"
                      min="0"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="0"
                      value={newToolRegrindCount}
                      onChange={(e) => setNewToolRegrindCount(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Initial Opening Stock</label>
                    <input type="number" min="0" className="input" style={{ width: "100%" }} value={newToolQty} onChange={(e) => setNewToolQty(Number(e.target.value))} />
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowAddTool(false)} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#1e4e5c", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Save Tool to Master</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Tool */}
      {showEditTool && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 560, maxWidth: "92vw", maxHeight: "90vh", overflow: "auto" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>Edit Master Tool & Supplier Details</h2>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 14 }}>
              Currently editing catalog tool: <strong style={{ color: "#1e4e5c" }}>{showEditTool.tool_id}</strong>
            </div>
            <form onSubmit={handleEditTool}>
              {/* Section 1: Identification */}
              <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: 6, marginBottom: 12, border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase", marginBottom: 8 }}>1. Tool Identification & Location</div>
                
                <div style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Tool Category (ABC Movement Classification) *
                  </label>
                  <select
                    className="input"
                    style={{ width: "100%", fontWeight: 700 }}
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as "A" | "B" | "C")}
                  >
                    <option value="A">🔴 Category A · High Use (Critical / Heavy Movement)</option>
                    <option value="B">🟡 Category B · Medium Use (Standard Consumption)</option>
                    <option value="C">🔵 Category C · Rare Use (Low / Specialized)</option>
                  </select>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span>Tool ID *</span>
                    {editToolId.trim() !== showEditTool.tool_id && (
                      <span style={{ fontSize: 11, fontWeight: 600, color: "#d97706" }}>
                        ⚠️ Will rename across master, inventory & history
                      </span>
                    )}
                  </label>
                  <input
                    required
                    className="input"
                    style={{
                      width: "100%",
                      fontWeight: 700,
                      fontFamily: "monospace",
                      background: editToolId.trim() !== showEditTool.tool_id ? "#fef3c7" : undefined,
                      borderColor: editToolId.trim() !== showEditTool.tool_id ? "#f59e0b" : undefined,
                    }}
                    value={editToolId}
                    onChange={(e) => setEditToolId(e.target.value)}
                    placeholder="e.g. BD 0700 100 01"
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Name</label>
                    <input className="input" style={{ width: "100%" }} value={editName} onChange={(e) => setEditName(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool Type</label>
                    <input className="input" style={{ width: "100%" }} value={editType} onChange={(e) => setEditType(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Permanent Storage Location</label>
                  <input className="input" style={{ width: "100%" }} value={editLoc} onChange={(e) => setEditLoc(e.target.value)} />
                </div>
              </div>

              {/* Section 2: Supplier Details & Pricing */}
              <div style={{ background: "#f0fdf4", padding: "10px 14px", borderRadius: 6, marginBottom: 12, border: "1px solid #bbf7d0" }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#166534", textTransform: "uppercase", marginBottom: 8 }}>2. Supplier & Manufacturer Details</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Vendor / Supplier Name</label>
                    <input
                      list="vendors-datalist"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. METCUT, SHAKTI, SARVA"
                      value={editVendor}
                      onChange={(e) => setEditVendor(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Brand / Make</label>
                    <input
                      list="brands-datalist"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. GUHRING, WIDIA, SECO"
                      value={editBrand}
                      onChange={(e) => setEditBrand(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Supplier Item / Catalog Code</label>
                    <input
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. SUP-86702"
                      value={editSupplierCode}
                      onChange={(e) => setEditSupplierCode(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4, color: "#166534" }}>Purchase Price (P Price ₹ INR)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%", fontWeight: 700 }}
                      placeholder="e.g. 5000"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4, color: "#0369a1" }}>PO Pricing (₹ INR) <span style={{ fontSize: 10, fontWeight: 600 }}>(Tool Engineer Only)</span></label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%", fontWeight: 700, borderColor: "#bae6fd" }}
                      placeholder="e.g. 4500"
                      value={editPoPrice}
                      onChange={(e) => setEditPoPrice(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Tool Life & Regrind Capacity */}
              <div style={{ background: "#eff6ff", padding: "10px 14px", borderRadius: 6, marginBottom: 14, border: "1px solid #bfdbfe" }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#1e40af", textTransform: "uppercase", marginBottom: 8 }}>3. Supplier-Rated Tool Life & Regrind Capacity</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Rated Tool Life (Supplier Limit)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. 40"
                      value={editExpectedLife}
                      onChange={(e) => setEditExpectedLife(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Life Unit of Measure (UOM)</label>
                    <select
                      className="input"
                      style={{ width: "100%" }}
                      value={editLifeUom}
                      onChange={(e) => setEditLifeUom(e.target.value)}
                    >
                      <option value="Meters">Meters (m)</option>
                      <option value="Holes">Holes (Nos)</option>
                      <option value="Components">Components / Pcs</option>
                      <option value="Parts">Parts</option>
                      <option value="Minutes">Minutes</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Cumulative Life Used</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%" }}
                      value={editCurrentLife}
                      onChange={(e) => setEditCurrentLife(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Max Regrinds Allowed</label>
                    <input
                      type="number"
                      min="0"
                      className="input"
                      style={{ width: "100%" }}
                      value={editMaxRegrind}
                      onChange={(e) => setEditMaxRegrind(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ marginTop: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Times Regrinded (Current Regrinds Count)</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    style={{ width: "100%" }}
                    value={editRegrindCount}
                    onChange={(e) => setEditRegrindCount(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowEditTool(null)} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#1e4e5c", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Update Master Record</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Regrind Dispatch */}
      {showAddRegrind && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 440, maxWidth: "90vw" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>+ Add Regrind Dispatch</h2>
            <form onSubmit={handleAddRegrind}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool ID *</label>
                <input required className="input" style={{ width: "100%" }} placeholder="e.g. SC 1200 100 01" value={regrindToolId} onChange={(e) => setRegrindToolId(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Date</label>
                  <input type="date" className="input" style={{ width: "100%" }} value={regrindDate} onChange={(e) => setRegrindDate(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Quantity</label>
                  <input type="number" min="1" className="input" style={{ width: "100%" }} value={regrindQty} onChange={(e) => setRegrindQty(Number(e.target.value))} />
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Regrind Vendor</label>
                <input className="input" style={{ width: "100%" }} value={regrindVendor} onChange={(e) => setRegrindVendor(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>DC Number</label>
                  <input className="input" style={{ width: "100%" }} placeholder="e.g. 1602" value={regrindDc} onChange={(e) => setRegrindDc(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Sent By</label>
                  <input className="input" style={{ width: "100%" }} value={regrindSentBy} onChange={(e) => setRegrindSentBy(e.target.value)} />
                </div>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Remarks</label>
                <input className="input" style={{ width: "100%" }} value={regrindRemarks} onChange={(e) => setRegrindRemarks(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowAddRegrind(false)} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#8e44ad", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Save Regrind Log</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Scrap Record */}
      {showAddScrap && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 440, maxWidth: "90vw" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>+ Add Scrap Record</h2>
            <form onSubmit={handleAddScrap}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Tool ID *</label>
                <input required className="input" style={{ width: "100%" }} placeholder="e.g. CF C10-2 01" value={scrapToolId} onChange={(e) => setScrapToolId(e.target.value)} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Date</label>
                  <input type="date" className="input" style={{ width: "100%" }} value={scrapDate} onChange={(e) => setScrapDate(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Quantity</label>
                  <input type="number" min="1" className="input" style={{ width: "100%" }} value={scrapQty} onChange={(e) => setScrapQty(Number(e.target.value))} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Status</label>
                  <select className="select" style={{ width: "100%" }} value={scrapStatus} onChange={(e) => setScrapStatus(e.target.value)}>
                    <option value="Scrapped">Scrapped</option>
                    <option value="Waiting Scrap">Waiting Scrap</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Condition</label>
                  <input className="input" style={{ width: "100%" }} value={scrapCondition} onChange={(e) => setScrapCondition(e.target.value)} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>DC Number</label>
                  <input className="input" style={{ width: "100%" }} placeholder="Optional" value={scrapDc} onChange={(e) => setScrapDc(e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Person</label>
                  <input className="input" style={{ width: "100%" }} value={scrapPerson} onChange={(e) => setScrapPerson(e.target.value)} />
                </div>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Remarks</label>
                <input className="input" style={{ width: "100%" }} value={scrapRemarks} onChange={(e) => setScrapRemarks(e.target.value)} />
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowAddScrap(false)} style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#c0392b", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Save Scrap Record</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Receive / Inward Tool Back from Regrind */}
      {receiveRegrindRow && (() => {
        const matched = tools.find((t) => t.tool_id.toLowerCase() === receiveRegrindRow.tool_id.toLowerCase());
        const currentCutting = matched?.current_life || 0;
        const currentRatedCapacity = matched?.expected_life || 60;
        const baseRatedLife = matched?.base_expected_life || 60;
        const addedRatedLife = returnLife ? Number(returnLife) : baseRatedLife;
        const newTotalCapacity = (Number(currentRatedCapacity) || 0) + (Number(addedRatedLife) || 0);
        const nextRegrindCount = (matched?.regrind_count || 0) + 1;
        const uom = matched?.life_uom || "Meters";

        return (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, backdropFilter: "blur(2px)" }}>
            <div style={{ background: "#fff", padding: 24, borderRadius: 10, width: 520, maxWidth: "94vw", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#0f172a" }}>
                  📥 Inward Tool from Regrind
                </h2>
                <span style={{ fontSize: 11, background: "#dbeafe", color: "#1d4ed8", padding: "2px 8px", borderRadius: 12, fontWeight: 700 }}>
                  Tool ID: {receiveRegrindRow.tool_id}
                </span>
              </div>

              {/* Tool Life Expansion Card */}
              <div style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 8, padding: "12px 14px", marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                  📐 Tool Life & Regrind Capacity Calculation:
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 11 }}>
                  <div style={{ background: "#fff", padding: "8px 10px", borderRadius: 6, border: "1px solid #e2e8f0" }}>
                    <div style={{ color: "#64748b", fontSize: 10 }}>Current Achieved Life (Cutting)</div>
                    <div style={{ fontWeight: 800, fontSize: 13, color: "#2563eb", marginTop: 2 }}>
                      {currentCutting} {uom}
                    </div>
                    <div style={{ fontSize: 9, color: "#16a34a", marginTop: 2 }}>
                      ✓ Preserved! Cutting continues from {currentCutting} {uom}
                    </div>
                  </div>
                  <div style={{ background: "#fff", padding: "8px 10px", borderRadius: 6, border: "1px solid #e2e8f0" }}>
                    <div style={{ color: "#64748b", fontSize: 10 }}>Regrind Cycle</div>
                    <div style={{ fontWeight: 800, fontSize: 13, color: "#7c3aed", marginTop: 2 }}>
                      Cycle #{nextRegrindCount} {matched?.max_regrind ? `(Max: ${matched.max_regrind})` : ""}
                    </div>
                    <div style={{ fontSize: 9, color: "#64748b", marginTop: 2 }}>
                      Single Cycle Base Life: {baseRatedLife} {uom}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 10, padding: "8px 10px", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 6, fontSize: 11 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#1e40af" }}>
                    <span>Expanded Total Rated Capacity:</span>
                    <span style={{ fontSize: 13 }}>{newTotalCapacity} {uom}</span>
                  </div>
                  <div style={{ color: "#3b82f6", fontSize: 10, marginTop: 2 }}>
                    Formula: Current Limit ({currentRatedCapacity} {uom}) + Added Life ({addedRatedLife} {uom}) = {newTotalCapacity} {uom}
                  </div>
                </div>
              </div>

              <form onSubmit={handleConfirmRegrindReturn}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Additional Rated Life ({uom}) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      className="input"
                      style={{ width: "100%" }}
                      value={returnLife}
                      onChange={(e) => setReturnLife(e.target.value)}
                      placeholder={String(baseRatedLife)}
                    />
                    <span style={{ fontSize: 9, color: "#64748b" }}>Defaults to base single-cycle life</span>
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Return DC / Invoice No
                    </label>
                    <input
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. RET-1602"
                      value={returnDc}
                      onChange={(e) => setReturnDc(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Regrind Cost (₹ Optional)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: "100%" }}
                      placeholder="e.g. 150"
                      value={returnCost}
                      onChange={(e) => setReturnCost(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Received By *
                    </label>
                    <input
                      required
                      className="input"
                      style={{ width: "100%" }}
                      value={returnPerson}
                      onChange={(e) => setReturnPerson(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Remarks</label>
                  <input
                    className="input"
                    style={{ width: "100%" }}
                    value={returnRemarks}
                    onChange={(e) => setReturnRemarks(e.target.value)}
                  />
                </div>

                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    onClick={() => setReceiveRegrindRow(null)}
                    style={{ padding: "8px 14px", borderRadius: 6, border: "1px solid #ccc", background: "#f0f4f8", cursor: "pointer" }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    style={{
                      padding: "8px 18px",
                      borderRadius: 6,
                      border: "none",
                      background: "#0284c7",
                      color: "#fff",
                      fontWeight: 700,
                      cursor: "pointer",
                      boxShadow: "0 2px 4px rgba(2,132,199,0.3)",
                    }}
                  >
                    {busy ? "Processing..." : "✓ Confirm Inward & Update Capacity"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Global Datalist for Vendors */}
      <datalist id="vendors-datalist">
        {allVendors.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>

      {/* Global Datalist for Brands/Makes */}
      <datalist id="brands-datalist">
        {allBrands.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
    </div>
  );
}
