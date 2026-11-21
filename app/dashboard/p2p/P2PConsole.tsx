"use client";

import React, { useState, useEffect, useMemo } from "react";
import type { SessionUser } from "@/lib/auth";
import NotificationCenter from "./NotificationCenter";

interface ToolMasterItem {
  tool_id: string;
  name: string;
  type: string;
  brand?: string;
  default_vendor?: string;
  default_price?: number;
  storage_location?: string;
  expected_life: number;
  life_uom: string;
  current_avail: number;
  current_inuse: number;
}

interface PRItem {
  id: number;
  pr_no: string;
  tool_id: string;
  qty: number;
  required_date: string;
  reason: string;
  priority: string;
  requested_by: string;
  status: string;
  approved_by: string | null;
  approved_at: string | null;
  approval_remarks: string | null;
  created_at: string;
  tool_name: string;
  tool_type: string;
  tool_brand?: string;
  tool_loc?: string;
  expected_life: number;
  current_avail: number;
  current_inuse: number;
}

interface POItem {
  id: number;
  po_no: string;
  pr_id: number | null;
  tool_id: string;
  qty: number;
  unit_price: number;
  total_price: number;
  vendor_name: string;
  vendor_code: string;
  vendor_rated_life: number;
  life_uom: string;
  delivery_terms: string;
  expected_delivery: string;
  status: string;
  placed_by: string;
  placed_at: string;
  ceo_approved_by?: string | null;
  ceo_approved_at?: string | null;
  ceo_remarks?: string | null;
  order_placed_by?: string | null;
  order_placed_at?: string | null;
  created_at: string;
  tool_name: string;
  tool_type: string;
  tool_brand?: string;
  tool_loc?: string;
  pr_no: string | null;
  total_received_qty: number;
}

interface GRNItem {
  id: number;
  grn_no: string;
  po_id: number;
  tool_id: string;
  dc_no: string | null;
  invoice_no: string | null;
  ordered_qty: number;
  received_qty: number;
  received_by: string;
  received_date: string;
  status: string;
  remarks: string | null;
  payment_status: string;
  payment_ref: string | null;
  payment_date: string | null;
  payment_done_by: string | null;
  payment_done_at: string | null;
  payment_remarks: string | null;
  created_at: string;
  po_no: string;
  vendor_name: string;
  unit_price: number;
  total_price: number;
  vendor_rated_life: number;
  life_uom: string;
  tool_name: string;
  tool_type: string;
  tool_brand?: string;
  tool_loc?: string;
  qa_id: number | null;
  qa_no: string | null;
  accepted_qty: number | null;
  rejected_qty: number | null;
  qa_status: string | null;
}

interface QAItem {
  id: number;
  qa_no: string;
  grn_id: number;
  po_id: number;
  tool_id: string;
  received_qty: number;
  accepted_qty: number;
  rejected_qty: number;
  dia_measured: number | null;
  length_measured: number | null;
  coating_check: string;
  visual_check: string;
  qa_remarks: string | null;
  inspected_by: string;
  status: string;
  created_at: string;
  grn_no: string;
  po_no: string;
  vendor_name: string;
  vendor_rated_life: number;
  tool_name: string;
  nominal_dia: string | number;
  nominal_length: string | number;
  engraving_id: number | null;
  engraving_no: string | null;
  engraving_status: string | null;
}

interface EngravingItem {
  id: number;
  engraving_no: string;
  qa_id: number;
  po_id: number;
  tool_id: string;
  qty: number;
  vendor_rated_life: number;
  unit_price: number;
  engraving_text: string;
  engraved_by: string | null;
  engraved_at: string | null;
  is_engraved: boolean;
  is_added_to_inventory: boolean;
  added_at: string | null;
  status: string;
  created_at: string;
  tool_name: string;
  tool_type: string;
  tool_brand?: string;
  storage_loc?: string;
  current_avail: number;
  current_inuse: number;
  qa_no: string;
  grn_no: string;
  po_no: string;
  vendor_name: string;
  life_uom: string;
}

export default function P2PConsole({
  currentUser,
  isAdmin,
}: {
  currentUser: SessionUser;
  isAdmin: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"PR" | "PO" | "GRN" | "QA" | "ENGRAVING" | "NOTIFICATIONS">("PR");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Role permissions helpers
  const userRole = currentUser.role || "operator";
  const isSuperAdmin = userRole === "super_admin";
  const isCEOorMD = isSuperAdmin || userRole === "ceo" || userRole === "md" || isAdmin;
  const isPlantHead = userRole === "plant_head" || isSuperAdmin || isAdmin;
  const isAccounts = userRole === "accounts" || isSuperAdmin || isAdmin;
  const isStores = userRole === "stores" || userRole === "store_keeper" || isSuperAdmin || isAdmin;
  const isTMSManager = userRole === "tms_manager" || userRole === "qa_inspector" || userRole === "manager" || isSuperAdmin || isAdmin;
  const isEngineerOrManager = ["engineer", "manager", "admin", "super_admin"].includes(userRole);

  // Data collections
  const [prs, setPrs] = useState<PRItem[]>([]);
  const [pos, setPos] = useState<POItem[]>([]);
  const [grns, setGrns] = useState<GRNItem[]>([]);
  const [qas, setQas] = useState<QAItem[]>([]);
  const [engravings, setEngravings] = useState<EngravingItem[]>([]);

  // Modals visibility
  const [showPRModal, setShowPRModal] = useState(false);
  const [showPOModal, setShowPOModal] = useState(false);
  const [showGRNModal, setShowGRNModal] = useState(false);
  const [showQAModal, setShowQAModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // PR Form
  const [toolQuery, setToolQuery] = useState("");
  const [toolMatches, setToolMatches] = useState<ToolMasterItem[]>([]);
  const [selectedTool, setSelectedTool] = useState<ToolMasterItem | null>(null);
  const [isSearchingTools, setIsSearchingTools] = useState(false);
  const [prQty, setPrQty] = useState(1);
  const [prPriority, setPrPriority] = useState("Normal");
  const [prRequiredDate, setPrRequiredDate] = useState("");
  const [prReason, setPrReason] = useState("");

  // PO Form (Accounts creates)
  const [poPrId, setPoPrId] = useState<number | null>(null);
  const [poToolId, setPoToolId] = useState("");
  const [poQty, setPoQty] = useState(1);
  const [poUnitPrice, setPoUnitPrice] = useState<number>(0);
  const [poVendorName, setPoVendorName] = useState("");
  const [poVendorCode, setPoVendorCode] = useState("");
  const [poVendorRatedLife, setPoVendorRatedLife] = useState(60);
  const [poLifeUom, setPoLifeUom] = useState("Meters");
  const [poDeliveryTerms, setPoDeliveryTerms] = useState("Door Delivery - Freight Paid");
  const [poExpectedDelivery, setPoExpectedDelivery] = useState("");

  // Payment Form (Accounts records)
  const [selectedGrnForPayment, setSelectedGrnForPayment] = useState<GRNItem | null>(null);
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentRemarks, setPaymentRemarks] = useState("");

  // GRN Form (Stores records)
  const [grnPoId, setGrnPoId] = useState<number | null>(null);
  const [grnDcNo, setGrnDcNo] = useState("");
  const [grnInvoiceNo, setGrnInvoiceNo] = useState("");
  const [grnReceivedQty, setGrnReceivedQty] = useState(1);
  const [grnRemarks, setGrnRemarks] = useState("");

  // QA Form (TMS Manager signs off)
  const [qaGrnId, setQaGrnId] = useState<number | null>(null);
  const [qaAcceptedQty, setQaAcceptedQty] = useState(1);
  const [qaRejectedQty, setQaRejectedQty] = useState(0);
  const [qaDiaMeasured, setQaDiaMeasured] = useState("");
  const [qaLengthMeasured, setQaLengthMeasured] = useState("");
  const [qaCoatingCheck, setQaCoatingCheck] = useState("Pass");
  const [qaVisualCheck, setQaVisualCheck] = useState("Pass");
  const [qaRemarks, setQaRemarks] = useState("");

  // Refresh All Data
  const refreshData = async () => {
    setLoading(true);
    try {
      const [prRes, poRes, grnRes, qaRes, engRes] = await Promise.all([
        fetch("/api/p2p/pr"),
        fetch("/api/p2p/po"),
        fetch("/api/p2p/grn"),
        fetch("/api/p2p/qa"),
        fetch("/api/p2p/engraving"),
      ]);

      const [prData, poData, grnData, qaData, engData] = await Promise.all([
        prRes.json(),
        poRes.json(),
        grnRes.json(),
        qaRes.json(),
        engRes.json(),
      ]);

      if (prData.prs) setPrs(prData.prs);
      if (poData.pos) setPos(poData.pos);
      if (grnData.grns) setGrns(grnData.grns);
      if (qaData.inspections) setQas(qaData.inspections);
      if (engData.queue) setEngravings(engData.queue);
    } catch (err: any) {
      console.error("Error fetching P2P data:", err);
      setMsg({ ok: false, text: "Error loading P2P records." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  // Tool Master Autocomplete Search
  useEffect(() => {
    if (toolQuery.trim().length === 0) {
      setToolMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearchingTools(true);
      try {
        const res = await fetch(`/api/p2p/tools?q=${encodeURIComponent(toolQuery.trim())}`);
        const data = await res.json();
        if (data.tools) setToolMatches(data.tools);
      } catch (err) {
        console.error("Autocomplete search error:", err);
      } finally {
        setIsSearchingTools(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [toolQuery]);

  // Raise PR Submit (Admin / Manager)
  const handleRaisePR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTool) {
      setMsg({ ok: false, text: "Please search and select a verified Tool from Tool Master." });
      return;
    }
    if (prQty <= 0) {
      setMsg({ ok: false, text: "Requisition quantity must be at least 1." });
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/pr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_id: selectedTool.tool_id,
          qty: prQty,
          required_date: prRequiredDate || null,
          priority: prPriority,
          reason: prReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create PR");

      setMsg({ ok: true, text: "Requisition raised! Pending Plant Head approval." });
      setShowPRModal(false);
      setSelectedTool(null);
      setToolQuery("");
      setPrQty(1);
      setPrReason("");
      refreshData();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Plant Head Approval / Rejection
  const handlePRAction = async (id: number, action: "APPROVE" | "REJECT") => {
    const remarks = window.prompt(
      action === "APPROVE" ? "Plant Head Approval Remarks (optional):" : "Reason for rejection (mandatory):"
    );
    if (action === "REJECT" && !remarks?.trim()) {
      alert("A rejection reason is required.");
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/pr", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, approval_remarks: remarks }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      setMsg({
        ok: true,
        text: action === "APPROVE"
          ? "PR approved by Plant Head! Accounts team has been notified to generate PO."
          : "PR rejected."
      });
      refreshData();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Open PO modal from approved PR (Accounts team)
  const startPOFromPR = (pr: PRItem) => {
    setPoPrId(pr.id);
    setPoToolId(pr.tool_id);
    setPoQty(pr.qty);
    setPoVendorRatedLife(pr.expected_life > 0 ? pr.expected_life : 60);
    setShowPOModal(true);
  };

  // Place PO Submit (Accounts team creates -> routes to CEO & MD approval)
  const handlePlacePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poToolId.trim()) {
      setMsg({ ok: false, text: "Tool ID is required." });
      return;
    }
    if (!poVendorName.trim()) {
      setMsg({ ok: false, text: "Vendor name is required." });
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/po", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pr_id: poPrId,
          tool_id: poToolId.trim(),
          qty: poQty,
          unit_price: poUnitPrice,
          vendor_name: poVendorName,
          vendor_code: poVendorCode,
          vendor_rated_life: poVendorRatedLife,
          life_uom: poLifeUom,
          delivery_terms: poDeliveryTerms,
          expected_delivery: poExpectedDelivery || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to place PO");

      setMsg({ ok: true, text: data.message });
      setShowPOModal(false);
      setPoPrId(null);
      setPoToolId("");
      setPoQty(1);
      setPoUnitPrice(0);
      setPoVendorName("");
      refreshData();
      setActiveTab("PO");
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // CEO & MD Approval on PO
  const handlePOApproval = async (id: number, action: "ceo_approve" | "ceo_reject") => {
    const remarks = window.prompt(
      action === "ceo_approve" ? "CEO & MD Approval Remarks (optional):" : "Rejection Reason (mandatory):"
    );
    if (action === "ceo_reject" && !remarks?.trim()) {
      alert("A rejection reason is required.");
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/po", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, remarks }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      setMsg({ ok: true, text: data.message });
      refreshData();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Accounts marks Order Placed with vendor
  const handleOrderPlaced = async (id: number) => {
    if (!window.confirm("Confirm that this purchase order has been officially placed / emailed to the vendor?")) {
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/po", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "order_placed" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      setMsg({ ok: true, text: data.message });
      refreshData();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Stores team starts GRN from PLACED PO
  const startGRNFromPO = (po: POItem) => {
    const remaining = po.qty - po.total_received_qty;
    setGrnPoId(po.id);
    setGrnReceivedQty(remaining > 0 ? remaining : 1);
    setShowGRNModal(true);
  };

  // Submit GRN by Stores team
  const handleCreateGRN = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grnPoId) {
      setMsg({ ok: false, text: "Select a Purchase Order to inward." });
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/grn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          po_id: grnPoId,
          dc_no: grnDcNo,
          invoice_no: grnInvoiceNo,
          received_qty: grnReceivedQty,
          remarks: grnRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create GRN");

      setMsg({ ok: true, text: data.message });
      setShowGRNModal(false);
      setGrnPoId(null);
      setGrnDcNo("");
      setGrnInvoiceNo("");
      setGrnRemarks("");
      refreshData();
      setActiveTab("GRN");
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Accounts records Payment on GRN
  const openPaymentModal = (grn: GRNItem) => {
    setSelectedGrnForPayment(grn);
    setPaymentRef(grn.payment_ref || "");
    setPaymentDate(grn.payment_date || new Date().toISOString().slice(0, 10));
    setPaymentRemarks(grn.payment_remarks || "");
    setShowPaymentModal(true);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGrnForPayment) return;

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/grn", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedGrnForPayment.id,
          action: "record_payment",
          payment_ref: paymentRef,
          payment_date: paymentDate,
          payment_remarks: paymentRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Payment recording failed");

      setMsg({ ok: true, text: data.message });
      setShowPaymentModal(false);
      setSelectedGrnForPayment(null);
      refreshData();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // TMS Manager starts QA from GRN
  const startQAFromGRN = (grn: GRNItem) => {
    setQaGrnId(grn.id);
    setQaAcceptedQty(grn.received_qty);
    setQaRejectedQty(0);
    setShowQAModal(true);
  };

  // TMS Manager submits QA
  const handleSubmitQA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qaGrnId) {
      setMsg({ ok: false, text: "Select a GRN for inspection." });
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grn_id: qaGrnId,
          accepted_qty: qaAcceptedQty,
          rejected_qty: qaRejectedQty,
          dia_measured: qaDiaMeasured || null,
          length_measured: qaLengthMeasured || null,
          coating_check: qaCoatingCheck,
          visual_check: qaVisualCheck,
          qa_remarks: qaRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit QA");

      setMsg({ ok: true, text: data.message });
      setShowQAModal(false);
      setQaGrnId(null);
      setQaRemarks("");
      refreshData();
      if (qaAcceptedQty > 0) {
        setActiveTab("ENGRAVING");
      }
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Engineer / Manager Engraving & Master Inward
  const handleEngravingAction = async (id: number, action: "mark_engraved" | "commit_to_master") => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/engraving", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      setMsg({ ok: true, text: data.message });
      refreshData();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Metrics
  const stats = useMemo(() => {
    return {
      pendingPr: prs.filter((p) => p.status === "PENDING_APPROVAL").length,
      approvedPr: prs.filter((p) => p.status === "APPROVED").length,
      pendingCEOApproval: pos.filter((p) => p.status === "PENDING_CEO_APPROVAL").length,
      approvedByCEO: pos.filter((p) => p.status === "APPROVED_BY_CEO").length,
      placedPo: pos.filter((p) => ["PLACED", "PARTIAL_RECEIVED"].includes(p.status)).length,
      pendingGrnQa: grns.filter((g) => g.status === "PENDING_QA").length,
      pendingPayment: grns.filter((g) => g.payment_status === "PENDING_PAYMENT").length,
      pendingEngraving: engravings.filter((e) => e.status === "PENDING_ENGRAVING").length,
      readyToCommit: engravings.filter((e) => e.status === "ENGRAVED").length,
      totalCommitted: engravings.filter((e) => e.status === "ADDED_TO_MASTER").length,
    };
  }, [prs, pos, grns, engravings]);

  const activePoList = useMemo(() => {
    return pos.filter((p) => ["PLACED", "PARTIAL_RECEIVED"].includes(p.status));
  }, [pos]);

  const pendingGrnList = useMemo(() => {
    return grns.filter((g) => g.status === "PENDING_QA");
  }, [grns]);

  return (
    <div>
      {/* Header Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h1 className="page-title" style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
              <span>🛒</span> Procure-to-Pay (P2P) Tooling Console
            </h1>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 999,
                background: "#e3ecf3",
                color: "#1e4e5c",
                border: "1px solid #c2d7e6",
                textTransform: "uppercase",
              }}
            >
              Role: {userRole}
            </span>
          </div>
          <p className="page-sub" style={{ margin: 0, marginTop: 4 }}>
            Multi-Tier P2P Lifecycle: PR (Admin/Mgr) ➔ Plant Head Approval ➔ PO (Accounts) ➔ CEO &amp; MD Approval ➔ Order Placed ➔ Stores GRN ➔ Accounts Payment ➔ QA (TMS Mgr) ➔ Shank Engraving &amp; Master Inward (Engineer/Mgr).
          </p>
        </div>

        {/* Global Toolbar Action Buttons */}
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {isEngineerOrManager && (
            <button
              onClick={() => {
                setSelectedTool(null);
                setToolQuery("");
                setPrQty(1);
                setPrReason("");
                setShowPRModal(true);
              }}
              style={{
                background: "#1e4e5c",
                color: "#ffffff",
                border: "none",
                borderRadius: 6,
                padding: "9px 18px",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
                boxShadow: "0 2px 6px rgba(30,78,92,0.25)",
              }}
            >
              <span style={{ fontSize: 16 }}>+</span> Raise Requisition (PR)
            </button>
          )}

          <button
            onClick={refreshData}
            disabled={loading}
            style={{
              background: "#ffffff",
              color: "#1e4e5c",
              border: "1px solid #d3d9de",
              borderRadius: 6,
              padding: "9px 14px",
              fontWeight: 600,
              fontSize: 13,
              cursor: loading ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span>🔄</span> {loading ? "Syncing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Role Action Notification Banners */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
        {/* Plant Head Notification */}
        {isPlantHead && stats.pendingPr > 0 && (
          <div
            style={{
              background: "#fff8e1",
              border: "1px solid #ffe082",
              borderRadius: 6,
              padding: "8px 14px",
              fontSize: 12,
              color: "#b78103",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span>🔔 <strong>Plant Head Action Required:</strong> {stats.pendingPr} Requisitions are awaiting your approval before Accounts can generate POs.</span>
            <button onClick={() => setActiveTab("PR")} style={{ background: "#c8781e", color: "#fff", border: "none", padding: "4px 10px", borderRadius: 4, fontWeight: 700, fontSize: 11, cursor: "pointer" }}>
              Review PRs ➔
            </button>
          </div>
        )}

        {/* CEO & MD Notification */}
        {isCEOorMD && stats.pendingCEOApproval > 0 && (
          <div
            style={{
              background: "#ede7f6",
              border: "1px solid #d1c4e9",
              borderRadius: 6,
              padding: "8px 14px",
              fontSize: 12,
              color: "#4a148c",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span>👑 <strong>CEO &amp; MD Action Required:</strong> {stats.pendingCEOApproval} Purchase Orders are awaiting your authorization before placement with vendors.</span>
            <button onClick={() => setActiveTab("PO")} style={{ background: "#61407e", color: "#fff", border: "none", padding: "4px 10px", borderRadius: 4, fontWeight: 700, fontSize: 11, cursor: "pointer" }}>
              Authorize POs ➔
            </button>
          </div>
        )}

        {/* Accounts Notification */}
        {isAccounts && (stats.approvedPr > 0 || stats.approvedByCEO > 0 || stats.pendingPayment > 0) && (
          <div
            style={{
              background: "#e8f5e9",
              border: "1px solid #c8e6c9",
              borderRadius: 6,
              padding: "8px 14px",
              fontSize: 12,
              color: "#1b5e20",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div>
              💳 <strong>Accounts Team Queue:</strong>{" "}
              {stats.approvedPr > 0 && <span>• <strong>{stats.approvedPr}</strong> Approved PR(s) ready for PO creation </span>}
              {stats.approvedByCEO > 0 && <span>• <strong>{stats.approvedByCEO}</strong> CEO-Approved PO(s) ready for Order Placement </span>}
              {stats.pendingPayment > 0 && <span>• <strong>{stats.pendingPayment}</strong> Inwarded GRN(s) pending payment sign-off</span>}
            </div>
          </div>
        )}
      </div>

      {/* Notification Toast */}
      {msg && (
        <div
          style={{
            padding: "10px 16px",
            marginBottom: 16,
            borderRadius: 6,
            fontSize: 13,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: msg.ok ? "#e8f5e9" : "#ffebee",
            color: msg.ok ? "#1b5e20" : "#b71c1c",
            border: `1px solid ${msg.ok ? "#a5d6a7" : "#ef9a9a"}`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span>{msg.ok ? "✅" : "⚠️"}</span>
            <span>{msg.text}</span>
          </div>
          <button
            onClick={() => setMsg(null)}
            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* KPI Cards Ribbon */}
      <div className="grid-kpi" style={{ marginBottom: 18 }}>
        <div className="kpi accent">
          <div className="k">1. PR &amp; Plant Head</div>
          <div className="v" style={{ color: "#1e4e5c" }}>
            {stats.pendingPr} <span style={{ fontSize: 13, fontWeight: 500, color: "var(--ink-soft)" }}>pending</span>
          </div>
          <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
            {stats.approvedPr} ready for Accounts PO
          </div>
        </div>

        <div className="kpi">
          <div className="k">2. PO &amp; CEO Approval</div>
          <div className="v" style={{ color: "#61407e" }}>
            {stats.pendingCEOApproval} <span style={{ fontSize: 13, fontWeight: 500, color: "var(--ink-soft)" }}>pending CEO</span>
          </div>
          <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
            {stats.approvedByCEO} approved · {stats.placedPo} placed
          </div>
        </div>

        <div className="kpi">
          <div className="k">3. Stores GRN &amp; Payment</div>
          <div className="v" style={{ color: "#8a5a12" }}>
            {grns.length}
          </div>
          <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
            {stats.pendingPayment} pending payment sign-off
          </div>
        </div>

        <div className="kpi">
          <div className="k">4. QA &amp; Shank Engraving</div>
          <div className="v" style={{ color: "#1f6a4a" }}>
            {stats.pendingGrnQa} QA · {stats.pendingEngraving + stats.readyToCommit} Eng
          </div>
          <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
            {stats.readyToCommit} ready for Master Inward
          </div>
        </div>

        <div className="kpi">
          <div className="k">5. Added to Master</div>
          <div className="v" style={{ color: "#2e7d5b" }}>
            {stats.totalCommitted}
          </div>
          <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
            Committed to Tool Master &amp; Stock
          </div>
        </div>
      </div>

      {/* 5-Step Process Tabs */}
      <div
        style={{
          display: "flex",
          borderBottom: "2px solid #d3d9de",
          marginBottom: 16,
          background: "#ffffff",
          borderRadius: "6px 6px 0 0",
          overflowX: "auto",
        }}
      >
        <button
          onClick={() => setActiveTab("PR")}
          style={{
            padding: "12px 18px",
            border: "none",
            borderBottom: activeTab === "PR" ? "3px solid #1e4e5c" : "3px solid transparent",
            background: activeTab === "PR" ? "#f5f7f8" : "transparent",
            color: activeTab === "PR" ? "#1e4e5c" : "var(--ink-soft)",
            fontWeight: activeTab === "PR" ? 700 : 600,
            fontSize: 13,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 8,
            whiteSpace: "nowrap",
          }}
        >
          <span>📝 1. Requisitions (PR)</span>
          {stats.pendingPr > 0 && (
            <span style={{ background: "#c8781e", color: "#fff", fontSize: 11, padding: "1px 7px", borderRadius: 10, fontWeight: 700 }}>
              {stats.pendingPr} Pending Plant Head
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("PO")}
          style={{
            padding: "12px 18px",
            border: "none",
            borderBottom: activeTab === "PO" ? "3px solid #1e4e5c" : "3px solid transparent",
            background: activeTab === "PO" ? "#f5f7f8" : "transparent",
            color: activeTab === "PO" ? "#1e4e5c" : "var(--ink-soft)",
            fontWeight: activeTab === "PO" ? 700 : 600,
            fontSize: 13,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 8,
            whiteSpace: "nowrap",
          }}
        >
          <span>🏷️ 2. Purchase Orders (PO)</span>
          {stats.pendingCEOApproval > 0 && (
            <span style={{ background: "#61407e", color: "#fff", fontSize: 11, padding: "1px 7px", borderRadius: 10, fontWeight: 700 }}>
              {stats.pendingCEOApproval} Pending CEO
            </span>
          )}
          {stats.approvedByCEO > 0 && (
            <span style={{ background: "#2e7d32", color: "#fff", fontSize: 11, padding: "1px 7px", borderRadius: 10, fontWeight: 700 }}>
              {stats.approvedByCEO} Ready to Place
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("GRN")}
          style={{
            padding: "12px 18px",
            border: "none",
            borderBottom: activeTab === "GRN" ? "3px solid #1e4e5c" : "3px solid transparent",
            background: activeTab === "GRN" ? "#f5f7f8" : "transparent",
            color: activeTab === "GRN" ? "#1e4e5c" : "var(--ink-soft)",
            fontWeight: activeTab === "GRN" ? 700 : 600,
            fontSize: 13,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 8,
            whiteSpace: "nowrap",
          }}
        >
          <span>📥 3. Stores GRN &amp; Payments</span>
          {stats.pendingPayment > 0 && (
            <span style={{ background: "#8a5a12", color: "#fff", fontSize: 11, padding: "1px 7px", borderRadius: 10, fontWeight: 700 }}>
              {stats.pendingPayment} Pending Payment
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("QA")}
          style={{
            padding: "12px 18px",
            border: "none",
            borderBottom: activeTab === "QA" ? "3px solid #1e4e5c" : "3px solid transparent",
            background: activeTab === "QA" ? "#f5f7f8" : "transparent",
            color: activeTab === "QA" ? "#1e4e5c" : "var(--ink-soft)",
            fontWeight: activeTab === "QA" ? 700 : 600,
            fontSize: 13,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 8,
            whiteSpace: "nowrap",
          }}
        >
          <span>🔬 4. TMS QA Inspection</span>
          {stats.pendingGrnQa > 0 && (
            <span style={{ background: "#2e7d5b", color: "#fff", fontSize: 11, padding: "1px 7px", borderRadius: 10, fontWeight: 700 }}>
              {stats.pendingGrnQa}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("ENGRAVING")}
          style={{
            padding: "12px 18px",
            border: "none",
            borderBottom: activeTab === "ENGRAVING" ? "3px solid #1e4e5c" : "3px solid transparent",
            background: activeTab === "ENGRAVING" ? "#f5f7f8" : "transparent",
            color: activeTab === "ENGRAVING" ? "#1e4e5c" : "var(--ink-soft)",
            fontWeight: activeTab === "ENGRAVING" ? 700 : 600,
            fontSize: 13,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 8,
            whiteSpace: "nowrap",
          }}
        >
          <span>⚡ 5. Shank Engraving &amp; Master Inward</span>
          {stats.readyToCommit > 0 && (
            <span style={{ background: "#1f6a4a", color: "#fff", fontSize: 11, padding: "1px 7px", borderRadius: 10, fontWeight: 700 }}>
              {stats.readyToCommit} Ready
            </span>
          )}
        </button>

        {isAdmin && (
          <button
            onClick={() => setActiveTab("NOTIFICATIONS")}
            style={{
              padding: "12px 18px",
              border: "none",
              borderBottom: activeTab === "NOTIFICATIONS" ? "3px solid #0284c7" : "3px solid transparent",
              background: activeTab === "NOTIFICATIONS" ? "#f0f9ff" : "transparent",
              color: activeTab === "NOTIFICATIONS" ? "#0284c7" : "var(--ink-soft)",
              fontWeight: activeTab === "NOTIFICATIONS" ? 700 : 600,
              fontSize: 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
              whiteSpace: "nowrap",
            }}
          >
            <span>🔔 Notifications &amp; Alert Center</span>
          </button>
        )}
      </div>

      {/* ================= TAB 1: REQUISITIONS (PR) ================= */}
      {activeTab === "PR" && (
        <div className="panel">
          <div className="panel-head">
            <span>Purchase Requisitions (PR) Register ({prs.length})</span>
            {isEngineerOrManager && (
              <button
                onClick={() => {
                  setSelectedTool(null);
                  setToolQuery("");
                  setPrQty(1);
                  setPrReason("");
                  setShowPRModal(true);
                }}
                className="btn"
                style={{ fontSize: 12, padding: "5px 12px" }}
              >
                + Raise New PR (Admin / Manager)
              </button>
            )}
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>PR #</th>
                  <th>Tool ID</th>
                  <th>Tool Name &amp; Category</th>
                  <th className="num">Req Qty</th>
                  <th>Priority</th>
                  <th>Raised By</th>
                  <th>Status &amp; Approver</th>
                  <th className="right">Action</th>
                </tr>
              </thead>
              <tbody>
                {prs.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 36, color: "var(--ink-soft)" }}>
                      <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>No purchase requisitions raised yet.</div>
                      <div style={{ fontSize: 13, marginBottom: 16 }}>Click below to raise your first requisition for any registered tool in the master.</div>
                      <button
                        onClick={() => setShowPRModal(true)}
                        className="btn"
                        style={{ margin: "0 auto" }}
                      >
                        + Raise New PR
                      </button>
                    </td>
                  </tr>
                ) : (
                  prs.map((pr) => (
                    <tr key={pr.id}>
                      <td className="id" style={{ fontWeight: 700, color: "#1e4e5c" }}>{pr.pr_no}</td>
                      <td className="id" style={{ fontWeight: 700 }}>{pr.tool_id}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{pr.tool_name}</div>
                        <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                          Type: {pr.tool_type} {pr.tool_brand ? `(${pr.tool_brand})` : ""} · Store Avail: <strong>{pr.current_avail}</strong>
                        </div>
                      </td>
                      <td className="num" style={{ fontWeight: 700, fontSize: 14 }}>{pr.qty}</td>
                      <td>
                        <span
                          className={`chip ${
                            pr.priority === "Urgent"
                              ? "chip-wscrap"
                              : pr.priority === "High"
                              ? "chip-wregr"
                              : "chip-scrap"
                          }`}
                        >
                          {pr.priority}
                        </span>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>{pr.requested_by}</div>
                        <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                          {new Date(pr.created_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`chip ${
                            pr.status === "APPROVED"
                              ? "chip-avail"
                              : pr.status === "ORDERED"
                              ? "chip-inuse"
                              : pr.status === "REJECTED"
                              ? "chip-wscrap"
                              : "chip-wregr"
                          }`}
                        >
                          {pr.status === "PENDING_APPROVAL" ? "PENDING PLANT HEAD" : pr.status}
                        </span>
                        {pr.approved_by && (
                          <div style={{ fontSize: 10, color: "var(--ink-soft)", marginTop: 2 }}>
                            Approved by: <strong>{pr.approved_by}</strong>
                          </div>
                        )}
                      </td>
                      <td className="right">
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                          {/* Plant Head Approval Buttons */}
                          {pr.status === "PENDING_APPROVAL" && isPlantHead && (
                            <>
                              <button
                                onClick={() => handlePRAction(pr.id, "APPROVE")}
                                style={{
                                  background: "#2e7d32",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: 4,
                                  padding: "4px 8px",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                                title="Plant Head Approval"
                              >
                                ✓ Approve (Plant Head)
                              </button>
                              <button
                                onClick={() => handlePRAction(pr.id, "REJECT")}
                                style={{
                                  background: "#c62828",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: 4,
                                  padding: "4px 8px",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                ✕ Reject
                              </button>
                            </>
                          )}

                          {/* Accounts Team Convert to PO Button */}
                          {pr.status === "APPROVED" && (
                            isAccounts ? (
                              <button
                                onClick={() => startPOFromPR(pr)}
                                style={{
                                  background: "#61407e",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: 4,
                                  padding: "5px 10px",
                                  fontSize: 12,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                🛒 Accounts: Create PO ➔
                              </button>
                            ) : (
                              <span style={{ fontSize: 11, color: "#2e7d32", fontWeight: 600 }}>
                                ✓ Approved · Awaiting Accounts PO
                              </span>
                            )
                          )}

                          {pr.status === "ORDERED" && (
                            <span style={{ fontSize: 12, color: "#61407e", fontWeight: 600 }}>PO Created</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 2: PURCHASE ORDERS (PO) ================= */}
      {activeTab === "PO" && (
        <div className="panel">
          <div className="panel-head">
            <span>Purchase Orders (PO) Register ({pos.length})</span>
            {isAccounts && (
              <button
                onClick={() => {
                  setPoPrId(null);
                  setPoToolId("");
                  setPoQty(1);
                  setShowPOModal(true);
                }}
                className="btn"
                style={{ fontSize: 12, padding: "5px 12px" }}
              >
                + Create Direct PO (Accounts)
              </button>
            )}
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>PO #</th>
                  <th>Tool ID &amp; Specs</th>
                  <th>Vendor</th>
                  <th className="num">Ordered</th>
                  <th className="num">Received</th>
                  <th className="num">Total (₹)</th>
                  <th>Rated Life</th>
                  <th>Status &amp; Approvals</th>
                  <th className="right">Workflow Action</th>
                </tr>
              </thead>
              <tbody>
                {pos.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: 32, color: "var(--ink-soft)" }}>
                      No purchase orders recorded yet. Accounts team creates POs from approved PRs.
                    </td>
                  </tr>
                ) : (
                  pos.map((po) => {
                    const balance = po.qty - po.total_received_qty;
                    return (
                      <tr key={po.id}>
                        <td className="id" style={{ fontWeight: 700, color: "#61407e" }}>{po.po_no}</td>
                        <td>
                          <div className="id" style={{ fontWeight: 700 }}>{po.tool_id}</div>
                          <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                            {po.tool_name} {po.pr_no ? `(PR: ${po.pr_no})` : ""}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{po.vendor_name}</div>
                          <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>{po.vendor_code || "Direct"}</div>
                        </td>
                        <td className="num" style={{ fontWeight: 700 }}>{po.qty}</td>
                        <td className="num" style={{ color: "#1b5e20", fontWeight: 700 }}>{po.total_received_qty}</td>
                        <td className="num" style={{ fontWeight: 600 }}>
                          ₹{Number(po.total_price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: "#c8781e" }}>
                            {po.vendor_rated_life} {po.life_uom}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`chip ${
                              po.status === "RECEIVED"
                                ? "chip-avail"
                                : po.status === "PLACED"
                                ? "chip-inuse"
                                : po.status === "APPROVED_BY_CEO"
                                ? "chip-avail"
                                : po.status === "PENDING_CEO_APPROVAL"
                                ? "chip-wregr"
                                : "chip-scrap"
                            }`}
                          >
                            {po.status === "PENDING_CEO_APPROVAL" ? "PENDING CEO & MD" : po.status}
                          </span>
                          {po.ceo_approved_by && (
                            <div style={{ fontSize: 10, color: "var(--ink-soft)", marginTop: 2 }}>
                              CEO Auth: {po.ceo_approved_by}
                            </div>
                          )}
                          {po.order_placed_by && (
                            <div style={{ fontSize: 10, color: "var(--ink-soft)" }}>
                              Placed by: {po.order_placed_by}
                            </div>
                          )}
                        </td>
                        <td className="right">
                          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
                            {/* CEO & MD Approval Gate */}
                            {po.status === "PENDING_CEO_APPROVAL" && isCEOorMD && (
                              <>
                                <button
                                  onClick={() => handlePOApproval(po.id, "ceo_approve")}
                                  style={{
                                    background: "#61407e",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 4,
                                    padding: "5px 10px",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                  title="CEO & MD Approval"
                                >
                                  ✓ Approve PO (CEO &amp; MD)
                                </button>
                                <button
                                  onClick={() => handlePOApproval(po.id, "ceo_reject")}
                                  style={{
                                    background: "#c62828",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 4,
                                    padding: "5px 10px",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  ✕ Reject
                                </button>
                              </>
                            )}

                            {/* Accounts: Order Placed Action */}
                            {po.status === "APPROVED_BY_CEO" && isAccounts && (
                              <button
                                onClick={() => handleOrderPlaced(po.id)}
                                style={{
                                  background: "#1e4e5c",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: 4,
                                  padding: "5px 12px",
                                  fontSize: 12,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  boxShadow: "0 2px 4px rgba(30,78,92,0.3)",
                                }}
                              >
                                🚀 Mark Order Placed with Vendor
                              </button>
                            )}

                            {/* Stores Team: Inward GRN Action */}
                            {["PLACED", "PARTIAL_RECEIVED"].includes(po.status) && balance > 0 && isStores && (
                              <button
                                onClick={() => startGRNFromPO(po)}
                                style={{
                                  background: "#8a5a12",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: 4,
                                  padding: "5px 10px",
                                  fontSize: 12,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                📥 Stores: Inward GRN ➔
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 3: GOODS RECEIPT & PAYMENTS ================= */}
      {activeTab === "GRN" && (
        <div className="panel">
          <div className="panel-head">
            <span>Stores Goods Receipt Notes (GRN) &amp; Accounts Payment ({grns.length})</span>
            {activePoList.length > 0 && isStores && (
              <button
                onClick={() => {
                  setGrnPoId(activePoList[0]?.id || null);
                  setGrnReceivedQty(1);
                  setShowGRNModal(true);
                }}
                className="btn"
                style={{ fontSize: 12, padding: "5px 12px" }}
              >
                + Record Inward GRN (Stores)
              </button>
            )}
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>GRN #</th>
                  <th>PO #</th>
                  <th>Tool ID</th>
                  <th>DC / Invoice</th>
                  <th className="num">Received Qty</th>
                  <th>Received By (Stores)</th>
                  <th>QA Status</th>
                  <th>Payment Status (Accounts)</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {grns.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: 32, color: "var(--ink-soft)" }}>
                      No goods receipt notes recorded yet. Stores team inwards tools against PLACED POs.
                    </td>
                  </tr>
                ) : (
                  grns.map((grn) => (
                    <tr key={grn.id}>
                      <td className="id" style={{ fontWeight: 700, color: "#8a5a12" }}>{grn.grn_no}</td>
                      <td className="id" style={{ color: "#61407e" }}>{grn.po_no}</td>
                      <td>
                        <div className="id" style={{ fontWeight: 700 }}>{grn.tool_id}</div>
                        <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>{grn.tool_name}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>DC: {grn.dc_no || "—"}</div>
                        <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>Inv: {grn.invoice_no || "—"}</div>
                      </td>
                      <td className="num" style={{ fontWeight: 700, fontSize: 14 }}>{grn.received_qty}</td>
                      <td style={{ fontSize: 12 }}>
                        <div>{grn.received_by}</div>
                        <div style={{ fontSize: 10, color: "var(--ink-soft)" }}>
                          {new Date(grn.received_date).toLocaleDateString()}
                        </div>
                      </td>
                      <td>
                        <span className={`chip ${grn.status === "QA_COMPLETED" ? "chip-avail" : "chip-wregr"}`}>
                          {grn.status === "QA_COMPLETED" ? "QA Passed" : "Pending QA"}
                        </span>
                      </td>
                      <td>
                        <span className={`chip ${grn.payment_status === "PAYMENT_DONE" ? "chip-avail" : "chip-wscrap"}`}>
                          {grn.payment_status === "PAYMENT_DONE" ? "Payment Done" : "Payment Pending"}
                        </span>
                        {grn.payment_ref && (
                          <div style={{ fontSize: 10, color: "var(--ink-soft)", marginTop: 2 }}>
                            Ref: {grn.payment_ref}
                          </div>
                        )}
                      </td>
                      <td className="right">
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
                          {/* Accounts Record Payment */}
                          {grn.payment_status !== "PAYMENT_DONE" && isAccounts && (
                            <button
                              onClick={() => openPaymentModal(grn)}
                              style={{
                                background: "#1e4e5c",
                                color: "#fff",
                                border: "none",
                                borderRadius: 4,
                                padding: "4px 8px",
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              💳 Accounts: Pay ➔
                            </button>
                          )}

                          {/* TMS Manager Inspect QA */}
                          {grn.status === "PENDING_QA" && isTMSManager && (
                            <button
                              onClick={() => startQAFromGRN(grn)}
                              style={{
                                background: "#2e7d5b",
                                color: "#fff",
                                border: "none",
                                borderRadius: 4,
                                padding: "4px 8px",
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              🔬 TMS QA ➔
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 4: QA INSPECTION ================= */}
      {activeTab === "QA" && (
        <div className="panel">
          <div className="panel-head">
            <span>Technical QA Inspection Register (TMS Manager) ({qas.length})</span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>QA #</th>
                  <th>GRN #</th>
                  <th>Tool ID &amp; Specs</th>
                  <th className="num">Accepted</th>
                  <th className="num">Rejected</th>
                  <th>Coating / Visual</th>
                  <th>Dimensions Measured</th>
                  <th>TMS Inspector</th>
                  <th className="right">Routing</th>
                </tr>
              </thead>
              <tbody>
                {qas.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: 32, color: "var(--ink-soft)" }}>
                      No QA inspections recorded yet. TMS Manager conducts inspections from inwarded GRNs.
                    </td>
                  </tr>
                ) : (
                  qas.map((qa) => (
                    <tr key={qa.id}>
                      <td className="id" style={{ fontWeight: 700, color: "#2e7d5b" }}>{qa.qa_no}</td>
                      <td className="id" style={{ color: "#8a5a12" }}>{qa.grn_no}</td>
                      <td>
                        <div className="id" style={{ fontWeight: 700 }}>{qa.tool_id}</div>
                        <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>{qa.tool_name}</div>
                      </td>
                      <td className="num" style={{ fontWeight: 700, color: "#1b5e20" }}>{qa.accepted_qty}</td>
                      <td className="num" style={{ fontWeight: 700, color: qa.rejected_qty > 0 ? "#b71c1c" : "inherit" }}>
                        {qa.rejected_qty}
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>Coating: <strong style={{ color: "#2e7d5b" }}>{qa.coating_check}</strong></div>
                        <div>Visual: <strong style={{ color: "#2e7d5b" }}>{qa.visual_check}</strong></div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>Dia: {qa.dia_measured ? `${qa.dia_measured}mm` : "—"}</div>
                        <div>Len: {qa.length_measured ? `${qa.length_measured}mm` : "—"}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>{qa.inspected_by}</td>
                      <td className="right">
                        {qa.accepted_qty > 0 && (
                          <span className="chip chip-avail">Queued for Laser Engraving</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 5: SHANK ENGRAVING & MASTER INWARD ================= */}
      {activeTab === "ENGRAVING" && (
        <div className="panel">
          <div className="panel-head">
            <span>Laser Shank Marking &amp; Tool Master Inward (Admin / Manager / Engineer) ({engravings.length})</span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Engraving #</th>
                  <th>Tool ID</th>
                  <th>Tool Specs</th>
                  <th className="num">Qty</th>
                  <th>Laser Shank Marking</th>
                  <th>Guaranteed Life</th>
                  <th>Status</th>
                  <th className="right">Master Inward Action</th>
                </tr>
              </thead>
              <tbody>
                {engravings.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 32, color: "var(--ink-soft)" }}>
                      No tools currently in the laser engraving queue.
                    </td>
                  </tr>
                ) : (
                  engravings.map((eng) => (
                    <tr key={eng.id}>
                      <td className="id" style={{ fontWeight: 700, color: "#1f6a4a" }}>{eng.engraving_no}</td>
                      <td>
                        <div className="id" style={{ fontWeight: 700 }}>{eng.tool_id}</div>
                        <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>PO #{eng.po_no} · GRN #{eng.grn_no}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{eng.tool_name}</div>
                        <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                          Bin: {eng.storage_loc || "Main Store"} · Current Store Avail: <strong>{eng.current_avail}</strong>
                        </div>
                      </td>
                      <td className="num" style={{ fontWeight: 700, fontSize: 14 }}>{eng.qty}</td>
                      <td>
                        <span
                          style={{
                            fontFamily: "var(--mono)",
                            background: "#eef3f4",
                            padding: "3px 8px",
                            borderRadius: 4,
                            border: "1px solid #d3d9de",
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#1e4e5c",
                          }}
                        >
                          {eng.engraving_text || `VSPL / ${eng.tool_id}`}
                        </span>
                        {eng.engraved_by && (
                          <div style={{ fontSize: 10, color: "var(--ink-soft)", marginTop: 2 }}>
                            Marked by {eng.engraved_by}
                          </div>
                        )}
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: "#c8781e" }}>
                          {eng.vendor_rated_life} {eng.life_uom || "Meters"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`chip ${
                            eng.status === "ADDED_TO_MASTER"
                              ? "chip-avail"
                              : eng.status === "ENGRAVED"
                              ? "chip-inuse"
                              : "chip-wregr"
                          }`}
                        >
                          {eng.status}
                        </span>
                      </td>
                      <td className="right">
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                          {eng.status === "PENDING_ENGRAVING" && isEngineerOrManager && (
                            <button
                              onClick={() => handleEngravingAction(eng.id, "mark_engraved")}
                              style={{
                                background: "#c8781e",
                                color: "#fff",
                                border: "none",
                                borderRadius: 4,
                                padding: "6px 12px",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              ⚡ Mark Engraved
                            </button>
                          )}

                          {eng.status === "ENGRAVED" && isEngineerOrManager && (
                            <button
                              onClick={() => handleEngravingAction(eng.id, "commit_to_master")}
                              style={{
                                background: "#1f6a4a",
                                color: "#fff",
                                border: "none",
                                borderRadius: 4,
                                padding: "6px 14px",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                                boxShadow: "0 2px 4px rgba(31,106,74,0.3)",
                              }}
                            >
                              ✅ Add to Tool Master &amp; Inventory
                            </button>
                          )}

                          {eng.status === "ADDED_TO_MASTER" && (
                            <span style={{ color: "#1f6a4a", fontWeight: 700, fontSize: 12 }}>
                              ✓ In Stock (Avail: {eng.current_avail})
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 6: NOTIFICATION & ALERT CENTER ================= */}
      {activeTab === "NOTIFICATIONS" && (
        <NotificationCenter currentUser={currentUser} isAdmin={isAdmin} />
      )}

      {/* ================= MODAL: RAISE PR ================= */}
      {showPRModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              padding: 24,
              width: 580,
              maxWidth: "100%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#1e4e5c" }}>
                📝 Raise Purchase Requisition (PR)
              </h2>
              <button
                onClick={() => setShowPRModal(false)}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                background: "#e8f0fe",
                border: "1px solid #c2d7fa",
                borderRadius: 6,
                padding: "8px 12px",
                fontSize: 12,
                color: "#174ea6",
                marginBottom: 16,
              }}
            >
              <strong>Approval Chain:</strong> Requisitions raised by Admin or Manager route to the <strong>Plant Head</strong> for authorization before Accounts generates the PO.
            </div>

            <form onSubmit={handleRaisePR}>
              {/* Tool Search & Selection */}
              <div style={{ marginBottom: 14, position: "relative" }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Search Tool in Master (Tool ID or Description) *
                </label>
                <input
                  className="input"
                  placeholder="Type to search (e.g. DRILL, END MILL, T01, SC...)"
                  value={toolQuery}
                  onChange={(e) => {
                    setToolQuery(e.target.value);
                    if (selectedTool && e.target.value !== selectedTool.tool_id) {
                      setSelectedTool(null);
                    }
                  }}
                  required
                />
                {isSearchingTools && (
                  <div style={{ position: "absolute", right: 10, top: 32, fontSize: 11, color: "var(--ink-soft)" }}>
                    Searching...
                  </div>
                )}

                {/* Dropdown Results */}
                {toolMatches.length > 0 && !selectedTool && (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: "100%",
                      zIndex: 20,
                      background: "#fff",
                      border: "1px solid #d3d9de",
                      borderRadius: 6,
                      boxShadow: "0 6px 18px rgba(0,0,0,0.15)",
                      maxHeight: 220,
                      overflowY: "auto",
                      marginTop: 2,
                    }}
                  >
                    {toolMatches.map((tool) => (
                      <div
                        key={tool.tool_id}
                        onClick={() => {
                          setSelectedTool(tool);
                          setToolQuery(tool.tool_id);
                          setToolMatches([]);
                        }}
                        style={{
                          padding: "10px 12px",
                          borderBottom: "1px solid #f0f0f0",
                          cursor: "pointer",
                          fontSize: 12,
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "#f5f7f8")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                          <span style={{ color: "#1e4e5c" }}>{tool.tool_id}</span>
                          <span style={{ color: "#2e7d32" }}>Store Avail: {tool.current_avail}</span>
                        </div>
                        <div style={{ color: "var(--ink)", marginTop: 2 }}>{tool.name}</div>
                        <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                          Type: {tool.type} {tool.brand ? `· ${tool.brand}` : ""} · Loc: {tool.storage_location || "Store"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected Tool Info Banner */}
              {selectedTool && (
                <div
                  style={{
                    background: "#f5f7f8",
                    border: "1px solid #d3d9de",
                    borderRadius: 6,
                    padding: 12,
                    marginBottom: 14,
                    fontSize: 12,
                  }}
                >
                  <div style={{ fontWeight: 700, color: "#1e4e5c", fontSize: 13 }}>
                    ✓ {selectedTool.tool_id}
                  </div>
                  <div style={{ color: "var(--ink)", marginTop: 2 }}>{selectedTool.name}</div>
                  <div style={{ color: "var(--ink-soft)", marginTop: 2 }}>
                    Type: {selectedTool.type} {selectedTool.brand ? `· ${selectedTool.brand}` : ""} · Bin: {selectedTool.storage_location || "Main"}
                  </div>
                  <div style={{ marginTop: 4, fontWeight: 600 }}>
                    Current Store Avail: <span style={{ color: "#1b5e20" }}>{selectedTool.current_avail}</span> | In-Use: {selectedTool.current_inuse}
                  </div>
                </div>
              )}

              {/* Qty & Priority */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Requisition Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={prQty}
                    onChange={(e) => setPrQty(parseInt(e.target.value, 10) || 1)}
                    required
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Priority</label>
                  <select
                    className="select"
                    value={prPriority}
                    onChange={(e) => setPrPriority(e.target.value)}
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              {/* Required Date & Reason */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Required By Date
                  </label>
                  <input
                    type="date"
                    className="input"
                    value={prRequiredDate}
                    onChange={(e) => setPrRequiredDate(e.target.value)}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Reason / Production Line
                  </label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. Line 2 Machining buffer low"
                    value={prReason}
                    onChange={(e) => setPrReason(e.target.value)}
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowPRModal(false)}
                  style={{
                    background: "#f0f4f8",
                    border: "1px solid #ccc",
                    borderRadius: 6,
                    padding: "9px 16px",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    background: "#1e4e5c",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "9px 22px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                    boxShadow: "0 2px 4px rgba(30,78,92,0.3)",
                  }}
                >
                  {loading ? "Submitting..." : "🚀 Submit to Plant Head for Approval"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: GENERATE PO (ACCOUNTS) ================= */}
      {showPOModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              padding: 24,
              width: 580,
              maxWidth: "100%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#61407e" }}>
                🏷️ Accounts: Generate Purchase Order (PO)
              </h2>
              <button
                onClick={() => setShowPOModal(false)}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                background: "#ede7f6",
                border: "1px solid #d1c4e9",
                borderRadius: 6,
                padding: "8px 12px",
                fontSize: 12,
                color: "#4a148c",
                marginBottom: 16,
              }}
            >
              <strong>Approval Note:</strong> Once created by Accounts, this PO will route to the <strong>CEO &amp; MD</strong> for final financial authorization before the order can be placed with the vendor.
            </div>

            <form onSubmit={handlePlacePO}>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Master Tool ID * {poPrId && <span style={{ color: "#61407e" }}>(From PR #{poPrId})</span>}
                  </label>
                  <input
                    className="input"
                    value={poToolId}
                    onChange={(e) => setPoToolId(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Order Qty *</label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={poQty}
                    onChange={(e) => setPoQty(parseInt(e.target.value, 10) || 1)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Vendor Name *</label>
                  <input
                    className="input"
                    placeholder="e.g. Guhring / Kennametal / Widia"
                    value={poVendorName}
                    onChange={(e) => setPoVendorName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Unit Price (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input"
                    value={poUnitPrice}
                    onChange={(e) => setPoUnitPrice(parseFloat(e.target.value) || 0)}
                    required
                  />
                  <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
                    Total: ₹{(poQty * poUnitPrice).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Vendor Guaranteed Tool Life *
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    className="input"
                    value={poVendorRatedLife}
                    onChange={(e) => setPoVendorRatedLife(parseFloat(e.target.value) || 0)}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Life Unit (UOM)</label>
                  <select
                    className="select"
                    value={poLifeUom}
                    onChange={(e) => setPoLifeUom(e.target.value)}
                  >
                    <option value="Meters">Meters</option>
                    <option value="Components">Components</option>
                    <option value="Holes">Holes</option>
                    <option value="Hours">Hours</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 18 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Delivery Terms</label>
                  <input
                    className="input"
                    value={poDeliveryTerms}
                    onChange={(e) => setPoDeliveryTerms(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Expected Delivery Date</label>
                  <input
                    type="date"
                    className="input"
                    value={poExpectedDelivery}
                    onChange={(e) => setPoExpectedDelivery(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowPOModal(false)}
                  style={{
                    background: "#f0f4f8",
                    border: "1px solid #ccc",
                    borderRadius: 6,
                    padding: "9px 16px",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    background: "#61407e",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "9px 22px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Creating..." : "📦 Submit PO for CEO & MD Approval"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: RECORD ACCOUNTS PAYMENT ================= */}
      {showPaymentModal && selectedGrnForPayment && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              padding: 24,
              width: 500,
              maxWidth: "100%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#1e4e5c" }}>
                💳 Accounts: Confirm Invoice Payment
              </h2>
              <button
                onClick={() => setShowPaymentModal(false)}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            <div style={{ background: "#f5f7f8", border: "1px solid #d3d9de", borderRadius: 6, padding: 12, marginBottom: 16, fontSize: 12 }}>
              <div>GRN: <strong>{selectedGrnForPayment.grn_no}</strong> (PO #{selectedGrnForPayment.po_no})</div>
              <div>Vendor: <strong>{selectedGrnForPayment.vendor_name}</strong> · Tool: {selectedGrnForPayment.tool_id}</div>
              <div>Invoice #: <strong>{selectedGrnForPayment.invoice_no || "N/A"}</strong> · Received Qty: {selectedGrnForPayment.received_qty} pcs</div>
            </div>

            <form onSubmit={handleRecordPayment}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Payment Reference / UTR # / Cheque No. *
                </label>
                <input
                  className="input"
                  placeholder="e.g. UTR-AXIS-20261120-9923 or Cheque #4421"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  required
                />
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Payment Date *
                </label>
                <input
                  type="date"
                  className="input"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                />
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Accounts Remarks
                </label>
                <input
                  className="input"
                  placeholder="e.g. Full settlement released via NEFT"
                  value={paymentRemarks}
                  onChange={(e) => setPaymentRemarks(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  style={{
                    background: "#f0f4f8",
                    border: "1px solid #ccc",
                    borderRadius: 6,
                    padding: "9px 16px",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    background: "#1e4e5c",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "9px 22px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Recording..." : "✓ Confirm Payment Done"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: RECORD GRN (STORES) ================= */}
      {showGRNModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              padding: 24,
              width: 540,
              maxWidth: "100%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#8a5a12" }}>
                📥 Stores: Record Goods Receipt Note (GRN)
              </h2>
              <button
                onClick={() => setShowGRNModal(false)}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateGRN}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Select Placed Purchase Order *
                </label>
                <select
                  className="select"
                  value={grnPoId || ""}
                  onChange={(e) => {
                    const id = parseInt(e.target.value, 10);
                    setGrnPoId(id || null);
                    const targetPo = pos.find((p) => p.id === id);
                    if (targetPo) {
                      const remaining = targetPo.qty - targetPo.total_received_qty;
                      setGrnReceivedQty(remaining > 0 ? remaining : 1);
                    }
                  }}
                  required
                >
                  <option value="">-- Choose Placed PO --</option>
                  {activePoList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.po_no} — {p.tool_id} ({p.qty - p.total_received_qty} remaining)
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Delivery Challan (DC) # *
                  </label>
                  <input
                    className="input"
                    placeholder="e.g. DC-2026-998"
                    value={grnDcNo}
                    onChange={(e) => setGrnDcNo(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Invoice / Bill #
                  </label>
                  <input
                    className="input"
                    placeholder="e.g. INV-88210"
                    value={grnInvoiceNo}
                    onChange={(e) => setGrnInvoiceNo(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12, marginBottom: 18 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Received Qty *
                  </label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={grnReceivedQty}
                    onChange={(e) => setGrnReceivedQty(parseInt(e.target.value, 10) || 1)}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Stores Inward Remarks
                  </label>
                  <input
                    className="input"
                    placeholder="e.g. Box sealed, verified"
                    value={grnRemarks}
                    onChange={(e) => setGrnRemarks(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowGRNModal(false)}
                  style={{
                    background: "#f0f4f8",
                    border: "1px solid #ccc",
                    borderRadius: 6,
                    padding: "9px 16px",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !grnPoId}
                  style={{
                    background: "#8a5a12",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "9px 22px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Recording..." : "📥 Inward Consignment (GRN)"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: QA INSPECTION (TMS MANAGER) ================= */}
      {showQAModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              padding: 24,
              width: 580,
              maxWidth: "100%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#2e7d5b" }}>
                🔬 TMS Manager: Sign-off QA Inspection
              </h2>
              <button
                onClick={() => setShowQAModal(false)}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitQA}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Select Pending Consignment (GRN) *
                </label>
                <select
                  className="select"
                  value={qaGrnId || ""}
                  onChange={(e) => {
                    const id = parseInt(e.target.value, 10);
                    setQaGrnId(id || null);
                    const targetGrn = grns.find((g) => g.id === id);
                    if (targetGrn) {
                      setQaAcceptedQty(targetGrn.received_qty);
                      setQaRejectedQty(0);
                    }
                  }}
                  required
                >
                  <option value="">-- Choose Consignment --</option>
                  {pendingGrnList.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.grn_no} — {g.tool_id} ({g.received_qty} pcs received)
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Accepted Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={qaAcceptedQty}
                    onChange={(e) => setQaAcceptedQty(parseInt(e.target.value, 10) || 0)}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Rejected Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={qaRejectedQty}
                    onChange={(e) => setQaRejectedQty(parseInt(e.target.value, 10) || 0)}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Coating Check
                  </label>
                  <select
                    className="select"
                    value={qaCoatingCheck}
                    onChange={(e) => setQaCoatingCheck(e.target.value)}
                  >
                    <option value="Pass">Pass (Uniform TiAlN / AlCrN)</option>
                    <option value="Fail">Fail (Flaking / Pitting)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Visual Check
                  </label>
                  <select
                    className="select"
                    value={qaVisualCheck}
                    onChange={(e) => setQaVisualCheck(e.target.value)}
                  >
                    <option value="Pass">Pass (Clean Flutes &amp; Shank)</option>
                    <option value="Fail">Fail (Burrs / Microchips)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Measured Dia (mm)
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    className="input"
                    placeholder="e.g. 8.502"
                    value={qaDiaMeasured}
                    onChange={(e) => setQaDiaMeasured(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    Measured Length (mm)
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    className="input"
                    placeholder="e.g. 100.15"
                    value={qaLengthMeasured}
                    onChange={(e) => setQaLengthMeasured(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Inspection Sign-off Remarks
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Runout verified < 3 microns on Zoller presetter"
                  value={qaRemarks}
                  onChange={(e) => setQaRemarks(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowQAModal(false)}
                  style={{
                    background: "#f0f4f8",
                    border: "1px solid #ccc",
                    borderRadius: 6,
                    padding: "9px 16px",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !qaGrnId}
                  style={{
                    background: "#2e7d5b",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "9px 22px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Signing off..." : "✓ Complete QA & Route to Engraving"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
