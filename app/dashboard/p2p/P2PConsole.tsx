"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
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
  category?: string;
  current_avail: number;
  current_inuse: number;
}

interface AttachmentItem {
  id: number;
  name?: string;
  url?: string;
  size?: number;
  type?: string;
  file_name?: string;
  file_size?: number;
  file_type?: string;
}

interface POLineItem {
  id?: number;
  po_id?: number;
  pr_id?: number | null;
  pr_no?: string;
  tool_id: string;
  tool_name?: string;
  qty: number;
  uom?: string;
  list_price?: number;
  discount_pct?: number;
  discounted_price?: number;
  taxable_amount?: number;
  unit_price: number;
  total_price: number;
  vendor_rated_life: number;
  life_uom: string;
  notes?: string;
  is_new_tool?: boolean;
  category?: string;
  tool_type?: string;
  brand?: string;
}

export interface PRLineItem {
  id?: number;
  pr_id?: number;
  tool_id: string;
  tool_name?: string;
  qty: number;
  uom?: string;
  list_price?: number;
  discount_pct?: number;
  discounted_price?: number;
  unit_price: number;
  total_price?: number;
  notes?: string;
  is_new_tool?: boolean;
  category?: string;
  tool_type?: string;
  tool_brand?: string;
  brand?: string;
  current_avail?: number;
}

interface PRItem {
  id: number;
  pr_no: string;
  tool_id: string;
  qty: number;
  required_date: string;
  reason: string;
  description?: string | null;
  attachments?: AttachmentItem[];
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
  default_vendor?: string;
  default_price?: number;
  expected_life: number;
  current_avail: number;
  current_inuse: number;
  vendor_name?: string | null;
  quotation_no?: string | null;
  quotation_date?: string | null;
  total_estimated_value?: number;
  po_no?: string | null;
  po_status?: string | null;
  po_ceo_approved_by?: string | null;
  items?: PRLineItem[];
}

interface POItem {
  id: number;
  po_no: string;
  pr_id: number | null;
  tool_id: string;
  qty: number;
  unit_price: number;
  total_price: number;
  subtotal_amount?: number;
  discount_amount?: number;
  tax_type?: string;
  gst_rate?: number;
  cgst_pct?: number;
  cgst_amount?: number;
  sgst_pct?: number;
  sgst_amount?: number;
  igst_pct?: number;
  igst_amount?: number;
  tax_amount?: number;
  vendor_name: string;
  vendor_code: string;
  vendor_rated_life: number;
  life_uom: string;
  delivery_terms: string;
  expected_delivery: string;
  description?: string | null;
  attachments?: AttachmentItem[];
  items?: POLineItem[];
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
  items?: Array<{
    id?: number;
    tool_id: string;
    tool_name?: string;
    tool_type?: string;
    ordered_qty: number;
    received_qty: number;
    tool_loc?: string;
  }>;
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

export type P2PTab = "PR" | "PO" | "GRN" | "QA" | "ENGRAVING" | "NOTIFICATIONS";
export type RolePerspective = "PLANT_HEAD" | "CEO" | "ACCOUNTS" | "STORES" | "TMS_QA" | "ENGINEER" | "ALL";

export default function P2PConsole({
  currentUser,
  isAdmin,
  initialTabParam,
  targetPoNo,
  targetPrNo,
}: {
  currentUser: SessionUser;
  isAdmin: boolean;
  initialTabParam?: string;
  targetPoNo?: string;
  targetPrNo?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // User corporate identity resolution
  const userRole = (currentUser.role || "operator").toLowerCase();
  const userEmail = (currentUser.email || "").toLowerCase();

  const isSuperAdmin = userRole === "super_admin";
  const isGlobalAdmin = userRole === "admin" || isSuperAdmin || isAdmin;
  const isDirectCEO = (userRole === "ceo" || userRole === "md" || userEmail.includes("aravind") || userEmail.startsWith("hrd@")) && !isGlobalAdmin;
  const isDirectPlantHead = (userRole === "plant_head" || userEmail.includes("rajesh.l")) && !isGlobalAdmin;
  const isDirectAccounts = (userRole === "accounts" || userEmail.includes("accounts@")) && !isGlobalAdmin;
  const isDirectStores = (userRole === "stores" || userRole === "store_keeper") && !isGlobalAdmin;
  const isDirectTMS = (userRole === "tms_manager" || userRole === "qa_inspector") && !isGlobalAdmin;
  const isDirectEngineer = userRole === "engineer" && !isGlobalAdmin;

  // Natural corporate role persona
  const naturalPersona: RolePerspective = 
    isGlobalAdmin ? "ALL" :
    isDirectPlantHead ? "PLANT_HEAD" :
    isDirectCEO ? "CEO" :
    isDirectAccounts ? "ACCOUNTS" :
    isDirectStores ? "STORES" :
    isDirectTMS ? "TMS_QA" :
    isDirectEngineer ? "ENGINEER" :
    "ALL";

  // Admins can toggle perspective to preview or work in any role
  const [activeRoleView, setActiveRoleView] = useState<RolePerspective>(naturalPersona);
  const effectiveRole = isGlobalAdmin ? activeRoleView : naturalPersona;

  // Compute allowed tabs based on role to eliminate clutter
  const allowedTabs: P2PTab[] = useMemo(() => {
    switch (effectiveRole) {
      case "PLANT_HEAD":
        return ["PR"];
      case "CEO":
        return ["PO", "PR"];
      case "ACCOUNTS":
        return ["PO", "PR", "GRN"];
      case "STORES":
        return ["GRN"];
      case "TMS_QA":
        return ["QA", "GRN", "PR", "ENGRAVING"];
      case "ENGINEER":
        return ["ENGRAVING", "QA", "PR"];
      case "ALL":
      default:
        return isAdmin
          ? ["PR", "PO", "GRN", "QA", "ENGRAVING", "NOTIFICATIONS"]
          : ["PR", "PO", "GRN", "QA", "ENGRAVING"];
    }
  }, [effectiveRole, isAdmin]);

  // Determine initial active tab
  const getInitialTab = (): P2PTab => {
    if (initialTabParam) {
      const up = initialTabParam.toUpperCase() as P2PTab;
      if (allowedTabs.includes(up)) return up;
    }
    return allowedTabs[0] || "PR";
  };

  const [activeTab, setActiveTab] = useState<P2PTab>(getInitialTab);

  // Auto-align active tab if role changes
  useEffect(() => {
    if (!allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0] || "PR");
    }
  }, [allowedTabs, activeTab]);

  // Role Action Permissions: Admin and Super Admin have full authority across all stages
  const canRaisePR =
    !isDirectAccounts &&
    !isDirectCEO &&
    !isDirectStores &&
    userRole !== "viewer" &&
    ["ALL", "TMS_QA", "ENGINEER"].includes(effectiveRole);
  const canAuthorizePR = ["PLANT_HEAD", "CEO", "ALL"].includes(effectiveRole) && (isDirectPlantHead || isDirectCEO || isGlobalAdmin);
  const canCreatePO = ["ACCOUNTS", "ALL"].includes(effectiveRole) && (isDirectAccounts || isGlobalAdmin);
  const canCreateDirectPO = isGlobalAdmin && effectiveRole === "ALL";
  const canApprovePO = ["CEO", "ALL"].includes(effectiveRole) && (isDirectCEO || isGlobalAdmin);
  const canPlacePO = ["ACCOUNTS", "ALL"].includes(effectiveRole) && (isDirectAccounts || isGlobalAdmin);
  const canInwardGRN = ["STORES", "TMS_QA", "ALL"].includes(effectiveRole) && (isDirectStores || isDirectTMS || isGlobalAdmin);
  const canRecordPayment = ["ACCOUNTS", "ALL"].includes(effectiveRole) && (isDirectAccounts || isGlobalAdmin);
  const canConductQA = ["TMS_QA", "ALL"].includes(effectiveRole) && (isDirectTMS || isGlobalAdmin);
  const canEngrave = ["ENGINEER", "TMS_QA", "ALL"].includes(effectiveRole) && (isDirectEngineer || isDirectTMS || isGlobalAdmin);

  // Role title & description for contextual portal banner
  let rolePortalTitle = "Full Procure-to-Pay Tooling Pipeline (Global View)";
  let rolePortalDesc = "Full authority over Requisitions, Purchase Orders, Goods Receipt, QA Inspection, and Payments.";
  let roleBadge = isSuperAdmin ? "Super Admin 👑" : "System Admin 🛠️";

  if (effectiveRole === "PLANT_HEAD") {
    rolePortalTitle = "Plant Head Requisition Authorization Portal";
    rolePortalDesc = "Review and authorize shop floor tool requisitions before Accounts can generate Purchase Orders.";
    roleBadge = "Plant Head 🏭";
  } else if (effectiveRole === "CEO") {
    rolePortalTitle = "CEO & MD Executive Financial Approval Portal";
    rolePortalDesc = "Review commercial purchase orders, supplier quotations, and grant executive authorization for order placement.";
    roleBadge = "CEO / MD 👔";
  } else if (effectiveRole === "ACCOUNTS") {
    rolePortalTitle = "Accounts & Commercial Tooling Portal";
    rolePortalDesc = "Convert approved requisitions into POs, place orders with suppliers, and process inwarded consignment payments.";
    roleBadge = "Accounts 💳";
  } else if (effectiveRole === "STORES") {
    rolePortalTitle = "Stores Inward Goods Receipt Portal";
    rolePortalDesc = "Receive vendor tool deliveries against placed POs, record DC/Invoice details, and generate Goods Receipt Notes (GRN).";
    roleBadge = "Stores 📦";
  } else if (effectiveRole === "TMS_QA") {
    rolePortalTitle = "Tool Requisition, Inward & Quality Assurance Portal";
    rolePortalDesc = "Raise tool requisitions, inward deliveries, and conduct technical cutting-edge QA inspection before stock entry.";
    roleBadge = "Inward & QA Head 🔬";
  } else if (effectiveRole === "ENGINEER") {
    rolePortalTitle = "Tool Room & Laser Shank Engraving Portal";
    rolePortalDesc = "Laser mark shanks for solid tooling and commit cleared tools into active Tool Master stock.";
    roleBadge = "Engineer ⚡";
  }

  // Data collections
  const [prs, setPrs] = useState<PRItem[]>([]);
  const [pos, setPos] = useState<POItem[]>([]);
  const [grns, setGrns] = useState<GRNItem[]>([]);
  const [qas, setQas] = useState<QAItem[]>([]);
  const [engravings, setEngravings] = useState<EngravingItem[]>([]);

  // PR Table Filter, Search & Expansion States
  const [prStatusTab, setPrStatusTab] = useState<"ALL" | "PENDING_APPROVAL" | "APPROVED" | "ORDERED" | "REJECTED">("ALL");
  const [prSearchQuery, setPrSearchQuery] = useState("");
  const [expandedPRId, setExpandedPRId] = useState<number | null>(null);

  // PO Table Filter & Search States
  const [poStatusTab, setPoStatusTab] = useState<"ALL" | "PENDING_CEO_APPROVAL" | "APPROVED" | "REJECTED">("ALL");
  const [poSearchQuery, setPoSearchQuery] = useState("");

  // Modals visibility
  const [showPRModal, setShowPRModal] = useState(false);
  const [showPOModal, setShowPOModal] = useState(false);
  const [showGRNModal, setShowGRNModal] = useState(false);
  const [showQAModal, setShowQAModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showPRReviewModal, setShowPRReviewModal] = useState(false);
  const [showCEOReviewModal, setShowCEOReviewModal] = useState(false);

  // Review & Authorization Selected Items
  const [selectedPRForReview, setSelectedPRForReview] = useState<PRItem | null>(null);
  const [plantHeadRemarks, setPlantHeadRemarks] = useState("");
  const [selectedPOForCEO, setSelectedPOForCEO] = useState<POItem | null>(null);
  const [ceoRemarks, setCeoRemarks] = useState("");

  // Cached Master Tools for quick dropdowns
  const [masterToolOptions, setMasterToolOptions] = useState<ToolMasterItem[]>([]);

  // PR Form (Single Vendor, Quotation Details & Multi-Tool Lines)
  const [prVendorName, setPrVendorName] = useState("");
  const [prQuotationNo, setPrQuotationNo] = useState("");
  const [prQuotationDate, setPrQuotationDate] = useState("");
  const [prPriority, setPrPriority] = useState("Normal");
  const [prRequiredDate, setPrRequiredDate] = useState("");
  const [prReason, setPrReason] = useState("");
  const [prDescription, setPrDescription] = useState("");
  const [prAttachments, setPrAttachments] = useState<AttachmentItem[]>([]);
  const [isUploadingPRAttachment, setIsUploadingPRAttachment] = useState(false);
  const [prLines, setPrLines] = useState<Array<{
    lineId: string;
    tool_id: string;
    tool_name: string;
    qty: number;
    uom: string;
    list_price: number;
    discount_pct: number;
    discounted_price: number;
    unit_price: number;
    notes: string;
    is_new_tool?: boolean;
    tool_type?: string;
    brand?: string;
    category?: string;
    expected_life?: number;
    max_regrind?: number;
  }>>([
    {
      lineId: "prline-1",
      tool_id: "",
      tool_name: "",
      qty: 1,
      uom: "PCS",
      list_price: 0,
      discount_pct: 0,
      discounted_price: 0,
      unit_price: 0,
      notes: "",
      is_new_tool: false,
      tool_type: "Solid Carbide",
      brand: "",
      category: "B",
      expected_life: 60,
      max_regrind: 2,
    }
  ]);

  // PR Draft Persistence
  const [prDraftSavedAt, setPrDraftSavedAt] = useState<string | null>(null);
  const [prDraftRestoredAt, setPrDraftRestoredAt] = useState<string | null>(null);
  const [hasSavedPRDraft, setHasSavedPRDraft] = useState(false);

  // Check saved draft on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("tms_pr_draft");
      if (raw) {
        const p = JSON.parse(raw);
        const hasData =
          (p.vendorName && p.vendorName.trim() !== "") ||
          (p.quotationNo && p.quotationNo.trim() !== "") ||
          (Array.isArray(p.lines) && p.lines.some((l: any) => l.tool_id && l.tool_id.trim() !== ""));
        if (hasData) {
          setHasSavedPRDraft(true);
          setPrDraftSavedAt(new Date(p.savedAt || Date.now()).toLocaleTimeString());
        }
      }
    } catch (e) {
      console.warn("Error reading PR draft:", e);
    }
  }, []);

  // Restore PR Draft handler
  const restorePRDraft = useCallback(() => {
    if (typeof window === "undefined") return false;
    try {
      const raw = localStorage.getItem("tms_pr_draft");
      if (!raw) return false;
      const p = JSON.parse(raw);
      if (p) {
        setPrVendorName(p.vendorName || "");
        setPrQuotationNo(p.quotationNo || "");
        setPrQuotationDate(p.quotationDate || "");
        setPrPriority(p.priority || "Normal");
        setPrRequiredDate(p.requiredDate || "");
        setPrReason(p.reason || "");
        setPrDescription(p.description || "");
        setPrAttachments(Array.isArray(p.attachments) ? p.attachments : []);
        if (Array.isArray(p.lines) && p.lines.length > 0) {
          setPrLines(p.lines);
        }
        setPrDraftRestoredAt(p.savedAt || new Date().toISOString());
        setPrDraftSavedAt(new Date(p.savedAt || Date.now()).toLocaleTimeString());
        setHasSavedPRDraft(true);
        return true;
      }
    } catch (err) {
      console.warn("Failed to restore PR draft:", err);
    }
    return false;
  }, []);

  // Discard PR Draft handler
  const discardPRDraft = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem("tms_pr_draft");
    } catch {}
    setHasSavedPRDraft(false);
    setPrDraftRestoredAt(null);
    setPrDraftSavedAt(null);
    setPrVendorName("");
    setPrQuotationNo("");
    setPrQuotationDate("");
    setPrPriority("Normal");
    setPrRequiredDate("");
    setPrReason("");
    setPrDescription("");
    setPrAttachments([]);
    setPrLines([
      {
        lineId: "prline-1",
        tool_id: "",
        tool_name: "",
        qty: 1,
        uom: "PCS",
        list_price: 0,
        discount_pct: 0,
        discounted_price: 0,
        unit_price: 0,
        notes: "",
      },
    ]);
  }, []);

  // Auto-save PR draft when typing in modal (debounced 600ms)
  useEffect(() => {
    if (!showPRModal || typeof window === "undefined") return;

    const hasData =
      prVendorName.trim() !== "" ||
      prQuotationNo.trim() !== "" ||
      prReason.trim() !== "" ||
      prDescription.trim() !== "" ||
      prAttachments.length > 0 ||
      prLines.some((l) => l.tool_id.trim() !== "");

    const timer = setTimeout(() => {
      try {
        if (hasData) {
          const draft = {
            savedAt: new Date().toISOString(),
            vendorName: prVendorName,
            quotationNo: prQuotationNo,
            quotationDate: prQuotationDate,
            priority: prPriority,
            requiredDate: prRequiredDate,
            reason: prReason,
            description: prDescription,
            attachments: prAttachments,
            lines: prLines,
          };
          localStorage.setItem("tms_pr_draft", JSON.stringify(draft));
          const timeStr = new Date().toLocaleTimeString();
          setPrDraftSavedAt(timeStr);
          setHasSavedPRDraft(true);
        }
      } catch (err) {
        console.warn("Failed to auto-save PR draft:", err);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [
    showPRModal,
    prVendorName,
    prQuotationNo,
    prQuotationDate,
    prPriority,
    prRequiredDate,
    prReason,
    prDescription,
    prAttachments,
    prLines,
  ]);

  // Manual save PR draft handler
  const savePRDraftManually = () => {
    if (typeof window === "undefined") return;
    try {
      const draft = {
        savedAt: new Date().toISOString(),
        vendorName: prVendorName,
        quotationNo: prQuotationNo,
        quotationDate: prQuotationDate,
        priority: prPriority,
        requiredDate: prRequiredDate,
        reason: prReason,
        description: prDescription,
        attachments: prAttachments,
        lines: prLines,
      };
      localStorage.setItem("tms_pr_draft", JSON.stringify(draft));
      const timeStr = new Date().toLocaleTimeString();
      setPrDraftSavedAt(timeStr);
      setHasSavedPRDraft(true);
      setMsg({ ok: true, text: `PR Draft saved successfully at ${timeStr}.` });
    } catch {
      setMsg({ ok: false, text: "Failed to save PR draft." });
    }
  };

  // Autocomplete known vendors from master tools and existing PRs
  const knownVendors = useMemo(() => {
    const vendors = new Set<string>();
    for (const t of masterToolOptions) {
      if (t.default_vendor?.trim()) vendors.add(t.default_vendor.trim());
    }
    for (const p of prs) {
      if (p.vendor_name?.trim()) vendors.add(p.vendor_name.trim());
    }
    return Array.from(vendors).sort();
  }, [masterToolOptions, prs]);

  // Legacy single-tool fallbacks
  const [toolQuery, setToolQuery] = useState("");
  const [toolMatches, setToolMatches] = useState<ToolMasterItem[]>([]);
  const [selectedTool, setSelectedTool] = useState<ToolMasterItem | null>(null);
  const [isSearchingTools, setIsSearchingTools] = useState(false);
  const [prQty, setPrQty] = useState(1);

  // PO Form (Accounts creates with Multi-Line Items)
  const [poPrId, setPoPrId] = useState<number | null>(null);
  const [poVendorName, setPoVendorName] = useState("");
  const [poVendorCode, setPoVendorCode] = useState("");
  const [poDeliveryTerms, setPoDeliveryTerms] = useState("Door Delivery - Freight Paid");
  const [poExpectedDelivery, setPoExpectedDelivery] = useState("");
  const [poDescription, setPoDescription] = useState("");
  const [poAttachments, setPoAttachments] = useState<AttachmentItem[]>([]);
  const [isUploadingPOAttachment, setIsUploadingPOAttachment] = useState(false);
  const [revisingPo, setRevisingPo] = useState<POItem | null>(null);
  const [poTaxType, setPoTaxType] = useState<"INTRA_CGST_SGST" | "INTER_IGST" | "EXEMPT">("INTRA_CGST_SGST");
  const [poGstRate, setPoGstRate] = useState<number>(18);
  const [poLines, setPoLines] = useState<Array<{
    lineId: string;
    pr_id: number | null;
    pr_no?: string;
    tool_id: string;
    tool_name: string;
    qty: number;
    uom: string;
    list_price: number;
    discount_pct: number;
    discounted_price: number;
    taxable_amount: number;
    unit_price: number;
    total_price: number;
    vendor_rated_life: number;
    life_uom: string;
    notes: string;
    is_new_tool?: boolean;
    category?: string;
    tool_type?: string;
    brand?: string;
  }>>([]);

  // Attachment & PR Table Viewer Modals
  const [tablePreviewAttachment, setTablePreviewAttachment] = useState<AttachmentItem | null>(null);
  const [tablePreviewLoading, setTablePreviewLoading] = useState(false);
  const [tablePreviewData, setTablePreviewData] = useState<{
    sheets: Array<{ name: string; rows: any[][] }>;
    quote_no?: string;
    quote_date?: string;
    vendor?: string;
  } | null>(null);
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [tablePreviewFilter, setTablePreviewFilter] = useState("");
  const [mediaPreviewAttachment, setMediaPreviewAttachment] = useState<AttachmentItem | null>(null);

  // Dedicated PR Line Items Table Modal
  const [selectedPRForTableView, setSelectedPRForTableView] = useState<PRItem | null>(null);

  // Legacy single-line PO fallbacks
  const [poToolId, setPoToolId] = useState("");
  const [poQty, setPoQty] = useState(1);
  const [poUnitPrice, setPoUnitPrice] = useState<number>(0);
  const [poVendorRatedLife, setPoVendorRatedLife] = useState(60);
  const [poLifeUom, setPoLifeUom] = useState("Meters");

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
  const [qaStorageLocation, setQaStorageLocation] = useState("VSPL store");
  const [engravingLocations, setEngravingLocations] = useState<Record<number, string>>({});

  // Lazy-load Master Tools only when needed (PR/PO modal)
  const ensureMasterToolsLoaded = () => {
    if (masterToolOptions.length > 0) return;
    fetch("/api/p2p/tools")
      .then((res) => res.json())
      .then((data) => {
        if (data.tools) setMasterToolOptions(data.tools);
      })
      .catch((err) => console.error("Error loading master tools:", err));
  };

  // Refresh only data needed for the user's allowed tabs (faster load)
  const refreshData = async () => {
    setLoading(true);
    try {
      const needPR = allowedTabs.includes("PR") || allowedTabs.includes("PO");
      const needPO = allowedTabs.includes("PO") || allowedTabs.includes("GRN");
      const needGRN = allowedTabs.includes("GRN") || allowedTabs.includes("QA");
      const needQA = allowedTabs.includes("QA");
      const needEng = allowedTabs.includes("ENGRAVING");

      const [prRes, poRes, grnRes, qaRes, engRes] = await Promise.all([
        needPR ? fetch("/api/p2p/pr") : Promise.resolve(null),
        needPO ? fetch("/api/p2p/po") : Promise.resolve(null),
        needGRN ? fetch("/api/p2p/grn") : Promise.resolve(null),
        needQA ? fetch("/api/p2p/qa") : Promise.resolve(null),
        needEng ? fetch("/api/p2p/engraving") : Promise.resolve(null),
      ]);

      const [prData, poData, grnData, qaData, engData] = await Promise.all([
        prRes ? prRes.json() : Promise.resolve({}),
        poRes ? poRes.json() : Promise.resolve({}),
        grnRes ? grnRes.json() : Promise.resolve({}),
        qaRes ? qaRes.json() : Promise.resolve({}),
        engRes ? engRes.json() : Promise.resolve({}),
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
  }, [effectiveRole]);

  // Auto-focus target PO from notification link
  useEffect(() => {
    if (targetPoNo && pos.length > 0) {
      const match = pos.find((p) => p.po_no === targetPoNo);
      if (match) {
        setActiveTab("PO");
        if (match.status === "SUBMITTED_FOR_APPROVAL" && canApprovePO) {
          setSelectedPOForCEO(match);
          setCeoRemarks("");
          setShowCEOReviewModal(true);
        }
      }
    }
  }, [targetPoNo, pos, canApprovePO]);

  // Auto-focus target PR from notification link
  useEffect(() => {
    if (targetPrNo && prs.length > 0) {
      const match = prs.find((p) => p.pr_no === targetPrNo);
      if (match) {
        setActiveTab("PR");
        if (match.status === "PENDING_APPROVAL" && canAuthorizePR) {
          setSelectedPRForReview(match);
          setPlantHeadRemarks("");
          setShowPRReviewModal(true);
        }
      }
    }
  }, [targetPrNo, prs, canAuthorizePR]);

  // Helper for uploading quotation / drawing attachments
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    entityType: "PR" | "PO",
    onSuccess: (att: AttachmentItem) => void,
    setUploading: (val: boolean) => void
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append("file", file);
        formData.append("entity_type", entityType);
        formData.append("entity_id", "TEMP");
        const res = await fetch("/api/p2p/attachments", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to upload file");
        onSuccess(data.attachment);
      }
    } catch (err: any) {
      alert("Attachment upload failed: " + err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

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

  // PR Line Management Helpers
  const addPRLine = (isNew: boolean = false) => {
    setPrLines((prev) => [
      ...prev,
      {
        lineId: "prline-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
        tool_id: "",
        tool_name: "",
        qty: 1,
        uom: "PCS",
        list_price: 0,
        discount_pct: 0,
        discounted_price: 0,
        unit_price: 0,
        notes: "",
        is_new_tool: isNew,
        tool_type: "Solid Carbide",
        brand: prVendorName || "",
        category: "B",
        expected_life: 60,
        max_regrind: 2,
      }
    ]);
  };

  const updatePRLine = (index: number, field: string, value: any) => {
    setPrLines((prev) => {
      const updated = [...prev];
      (updated[index] as any)[field] = value;
      return updated;
    });
  };

  const updatePRLineCommercials = (
    index: number,
    patch: { list_price?: number; discount_pct?: number; qty?: number }
  ) => {
    setPrLines((prev) => {
      const updated = [...prev];
      const item = { ...updated[index], ...patch };
      const rawList = Number(item.list_price || 0);
      const discPct = Math.max(0, Math.min(100, Number(item.discount_pct || 0)));
      const netPrice = Number((rawList * (1 - discPct / 100)).toFixed(2));
      item.list_price = rawList;
      item.discount_pct = discPct;
      item.discounted_price = netPrice;
      item.unit_price = netPrice;
      updated[index] = item;
      return updated;
    });
  };

  const removePRLine = (index: number) => {
    if (prLines.length <= 1) return;
    setPrLines((prev) => prev.filter((_, i) => i !== index));
  };

  const resetPRForm = () => {
    setPrVendorName("");
    setPrQuotationNo("");
    setPrQuotationDate("");
    setPrPriority("Normal");
    setPrRequiredDate("");
    setPrReason("");
    setPrDescription("");
    setPrAttachments([]);
    setPrLines([
      {
        lineId: "prline-1",
        tool_id: "",
        tool_name: "",
        qty: 1,
        uom: "PCS",
        list_price: 0,
        discount_pct: 0,
        discounted_price: 0,
        unit_price: 0,
        notes: "",
        is_new_tool: false,
        tool_type: "Solid Carbide",
        brand: "",
        category: "B",
        expected_life: 60,
        max_regrind: 2,
      }
    ]);
    setSelectedTool(null);
    setToolQuery("");
  };

  // Raise PR Submit (Admin / Manager)
  const handleRaisePR = async (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = prVendorName.trim();
    if (!vendor) {
      setMsg({ ok: false, text: "Please enter or select the Supplier / Vendor Name." });
      return;
    }

    if (prLines.length === 0) {
      setMsg({ ok: false, text: "Please add at least one tool line item." });
      return;
    }

    for (let i = 0; i < prLines.length; i++) {
      const line = prLines[i];
      if (!line.tool_id.trim()) {
        setMsg({ ok: false, text: `Line #${i + 1}: Please enter or select a Tool ID.` });
        return;
      }
      if (line.is_new_tool && !line.tool_name.trim()) {
        setMsg({ ok: false, text: `Line #${i + 1}: Please enter the Tool Name / Specification for the new tool.` });
        return;
      }
      if (!line.qty || line.qty <= 0) {
        setMsg({ ok: false, text: `Line #${i + 1}: Requisition quantity must be at least 1.` });
        return;
      }
      if (line.unit_price < 0) {
        setMsg({ ok: false, text: `Line #${i + 1}: Pricing / unit cannot be negative.` });
        return;
      }
    }

    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/pr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendor_name: vendor,
          quotation_no: prQuotationNo.trim(),
          quotation_date: prQuotationDate || null,
          required_date: prRequiredDate || null,
          priority: prPriority,
          reason: prReason.trim(),
          description: prDescription.trim(),
          attachments: prAttachments,
          items: prLines.map((line) => ({
            tool_id: line.tool_id.trim(),
            tool_name: line.tool_name.trim(),
            is_new_tool: Boolean(line.is_new_tool),
            tool_type: line.tool_type?.trim() || "Solid Carbide",
            brand: line.brand?.trim() || vendor,
            category: line.category || "B",
            expected_life: line.expected_life ? Number(line.expected_life) : 60,
            max_regrind: line.max_regrind !== undefined && line.max_regrind !== null ? Number(line.max_regrind) : 2,
            qty: Number(line.qty) || 1,
            uom: line.uom || "PCS",
            list_price: Number(line.list_price || line.unit_price) || 0,
            discount_pct: Number(line.discount_pct) || 0,
            discounted_price: Number(line.discounted_price || line.unit_price) || 0,
            unit_price: Number(line.discounted_price || line.unit_price) || 0,
            notes: line.notes.trim(),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create PR");

      setMsg({
        ok: true,
        text: `Requisition ${data.pr?.pr_no || ""} raised for ${vendor}! Notification dispatched to Plant Head for approval.`
      });
      setShowPRModal(false);
      try {
        localStorage.removeItem("tms_pr_draft");
      } catch {}
      setHasSavedPRDraft(false);
      setPrDraftRestoredAt(null);
      setPrDraftSavedAt(null);
      resetPRForm();
      refreshData();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Open PR Review Modal (Plant Head)
  const openPRReview = (pr: PRItem) => {
    setSelectedPRForReview(pr);
    setPlantHeadRemarks("");
    setShowPRReviewModal(true);
  };

  // Plant Head Approval / Rejection
  const handlePRAction = async (id: number, action: "APPROVE" | "REJECT", customRemarks?: string) => {
    let remarks = customRemarks;
    if (remarks === undefined) {
      remarks = window.prompt(
        action === "APPROVE" ? "Plant Head Approval Remarks (optional):" : "Reason for rejection (mandatory):"
      ) || "";
    }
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
          ? "PR approved! Accounts team has been notified to generate PO."
          : "PR permanently rejected. Associated Purchase Orders have been cancelled with no resubmission permitted."
      });
      setShowPRReviewModal(false);
      setSelectedPRForReview(null);
      refreshData();
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Open attachment modal (spreadsheets and quotation PDFs open directly as parsed interactive tables!)
  const handleOpenAttachment = async (att: AttachmentItem) => {
    const fileName = (att.name || att.file_name || "").toLowerCase();
    const isSpreadsheet = fileName.endsWith(".xlsx") || fileName.endsWith(".xls") || fileName.endsWith(".csv");
    const isPdf = fileName.endsWith(".pdf");
    const isImage = fileName.endsWith(".png") || fileName.endsWith(".jpg") || fileName.endsWith(".jpeg") || fileName.endsWith(".webp");

    if (att.id && (isSpreadsheet || isPdf)) {
      setTablePreviewAttachment(att);
      setTablePreviewLoading(true);
      setTablePreviewData(null);
      setActiveSheetIndex(0);
      setTablePreviewFilter("");
      try {
        const res = await fetch(`/api/p2p/attachments?id=${att.id}&parse=table`);
        const json = await res.json();
        if (json.ok && Array.isArray(json.sheets) && json.sheets.length > 0 && json.sheets[0].rows && json.sheets[0].rows.length > 1) {
          setTablePreviewData(json);
          return;
        }
      } catch (e: any) {
        console.warn("Table extraction error, falling back to viewer:", e);
      } finally {
        setTablePreviewLoading(false);
      }

      // If PDF has no tabular items (e.g. pure drawing or scanned image), fallback to media viewer
      if (isPdf) {
        setTablePreviewAttachment(null);
        setMediaPreviewAttachment(att);
        return;
      }
    }

    if (isPdf || isImage) {
      setMediaPreviewAttachment(att);
    } else {
      // Fallback: open in new tab
      window.open(att.url || `/api/p2p/attachments?id=${att.id}`, "_blank");
    }
  };

  // Open direct PO modal (Accounts team)
  const openNewPOModal = () => {
    setRevisingPo(null);
    setPoPrId(null);
    setPoVendorName("");
    setPoVendorCode("");
    setPoDeliveryTerms("Door Delivery - Freight Paid");
    setPoExpectedDelivery("");
    setPoDescription("");
    setPoAttachments([]);
    setPoTaxType("INTRA_CGST_SGST");
    setPoGstRate(18);
    setPoLines([
      {
        lineId: "line-" + Date.now(),
        pr_id: null,
        tool_id: "",
        tool_name: "",
        qty: 1,
        uom: "PCS",
        list_price: 0,
        discount_pct: 0,
        discounted_price: 0,
        taxable_amount: 0,
        unit_price: 0,
        total_price: 0,
        vendor_rated_life: 60,
        life_uom: "Meters",
        notes: "",
      }
    ]);
    setShowPOModal(true);
  };

  // Open PO modal from approved PR (Accounts team)
  const startPOFromPR = (pr: PRItem) => {
    ensureMasterToolsLoaded();
    setRevisingPo(null);
    setPoPrId(pr.id);
    setPoVendorName(pr.vendor_name || pr.default_vendor || "");
    setPoVendorCode("");
    setPoDeliveryTerms("Door Delivery - Freight Paid");
    setPoExpectedDelivery(pr.required_date || "");
    const quoteNote = pr.quotation_no
      ? `Quote #${pr.quotation_no}${pr.quotation_date ? ` dated ${pr.quotation_date}` : ""}`
      : "";
    const combinedDesc = [quoteNote, pr.description, pr.reason].filter(Boolean).join(" - ");
    setPoDescription(combinedDesc);
    setPoAttachments(pr.attachments || []);
    setPoTaxType("INTRA_CGST_SGST");
    setPoGstRate(18);

    if (pr.items && pr.items.length > 0) {
      setPoLines(
        pr.items.map((it, idx) => {
          const qty = Number(it.qty) || 1;
          const listP = Number(it.list_price || it.unit_price) || 0;
          const discPct = Number(it.discount_pct) || 0;
          const netP = Number(it.discounted_price || (listP * (1 - discPct / 100)) || it.unit_price) || 0;
          return {
            lineId: "line-" + Date.now() + "-" + idx,
            pr_id: pr.id,
            pr_no: pr.pr_no,
            tool_id: it.tool_id,
            tool_name: it.tool_name || it.tool_id,
            qty,
            uom: it.uom || "PCS",
            list_price: listP,
            discount_pct: discPct,
            discounted_price: netP,
            taxable_amount: Number((qty * netP).toFixed(2)),
            unit_price: netP,
            total_price: Number((qty * netP).toFixed(2)),
            vendor_rated_life: 60,
            life_uom: "Meters",
            notes: it.notes || pr.reason || "",
            is_new_tool: it.is_new_tool,
            category: it.category || "B",
            tool_type: it.tool_type,
            brand: it.brand || it.tool_brand,
          };
        })
      );
    } else {
      const qty = Number(pr.qty) || 1;
      const price = Number(pr.default_price) || 0;
      setPoLines([
        {
          lineId: "line-" + Date.now(),
          pr_id: pr.id,
          pr_no: pr.pr_no,
          tool_id: pr.tool_id,
          tool_name: pr.tool_name,
          qty,
          uom: "PCS",
          list_price: price,
          discount_pct: 0,
          discounted_price: price,
          taxable_amount: Number((qty * price).toFixed(2)),
          unit_price: price,
          total_price: Number((qty * price).toFixed(2)),
          vendor_rated_life: pr.expected_life > 0 ? pr.expected_life : 60,
          life_uom: "Meters",
          notes: pr.description || pr.reason || "",
        }
      ]);
    }
    setShowPOModal(true);
  };

  // Open PO modal to revise a rejected PO (Accounts team)
  const startRevisePO = (po: POItem) => {
    setRevisingPo(po);
    setPoPrId(po.pr_id || null);
    setPoVendorName(po.vendor_name || "");
    setPoVendorCode(po.vendor_code || "");
    setPoDeliveryTerms(po.delivery_terms || "Door Delivery - Freight Paid");
    setPoExpectedDelivery(po.expected_delivery ? po.expected_delivery.slice(0, 10) : "");
    const rejectionNotice = po.ceo_remarks ? `[Revision after CEO feedback: "${po.ceo_remarks}"]` : "[Revised PO]";
    setPoDescription(po.description ? `${rejectionNotice} - ${po.description}` : rejectionNotice);
    setPoAttachments(po.attachments || []);
    setPoTaxType((po.tax_type as any) || "INTRA_CGST_SGST");
    setPoGstRate(po.gst_rate !== undefined && po.gst_rate !== null ? Number(po.gst_rate) : 18);

    if (po.items && po.items.length > 0) {
      setPoLines(
        po.items.map((it: any, idx: number) => {
          const q = Number(it.qty) || 1;
          const listP = Number(it.list_price || it.unit_price || 0);
          const discPct = Number(it.discount_pct || 0);
          const discP = Number(it.discounted_price || (listP * (1 - discPct / 100)) || it.unit_price || 0);
          const taxable = Number(it.taxable_amount || it.total_price || (q * discP).toFixed(2));
          return {
            lineId: String(it.id || ("line-" + Date.now() + "-" + idx)),
            pr_id: it.pr_id || po.pr_id || null,
            pr_no: it.pr_no || po.pr_no || "",
            tool_id: it.tool_id,
            tool_name: it.tool_name || it.tool_id,
            qty: q,
            uom: it.uom || it.life_uom || "PCS",
            list_price: listP,
            discount_pct: discPct,
            discounted_price: discP,
            taxable_amount: taxable,
            unit_price: discP,
            total_price: taxable,
            vendor_rated_life: it.vendor_rated_life || 60,
            life_uom: it.life_uom || "Meters",
            notes: it.notes || "",
            is_new_tool: it.is_new_tool,
            category: it.category || "B",
            tool_type: it.tool_type,
            brand: it.brand,
          };
        })
      );
    } else {
      const q = Number(po.qty) || 1;
      const listP = Number(po.unit_price) || 0;
      setPoLines([
        {
          lineId: "line-" + Date.now(),
          pr_id: po.pr_id || null,
          pr_no: po.pr_no || "",
          tool_id: po.tool_id,
          tool_name: po.tool_name || po.tool_id,
          qty: q,
          uom: "PCS",
          list_price: listP,
          discount_pct: 0,
          discounted_price: listP,
          taxable_amount: Number((q * listP).toFixed(2)),
          unit_price: listP,
          total_price: Number((q * listP).toFixed(2)),
          vendor_rated_life: po.vendor_rated_life || 60,
          life_uom: po.life_uom || "Meters",
          notes: po.description || "",
        }
      ]);
    }
    setShowPOModal(true);
  };

  // PO Line Management Helpers
  const addPOLine = () => {
    setPoLines((prev) => [
      ...prev,
      {
        lineId: "line-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
        pr_id: null,
        tool_id: "",
        tool_name: "",
        qty: 1,
        uom: "PCS",
        list_price: 0,
        discount_pct: 0,
        discounted_price: 0,
        taxable_amount: 0,
        unit_price: 0,
        total_price: 0,
        vendor_rated_life: 60,
        life_uom: "Meters",
        notes: "",
      }
    ]);
  };

  const updatePOLine = (index: number, field: string, value: any) => {
    setPoLines((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updatePOLineCommercials = (index: number, updates: Partial<typeof poLines[0]>) => {
    setPoLines((prev) => {
      const next = [...prev];
      const current = { ...next[index], ...updates };

      let qty = Number(current.qty) || 1;
      let listPrice = Number(current.list_price) || 0;
      let discPct = Number(current.discount_pct) || 0;
      if (discPct < 0) discPct = 0;
      if (discPct > 100) discPct = 100;

      let discountedPrice = current.discounted_price !== undefined ? Number(current.discounted_price) : listPrice;
      if (updates.discount_pct !== undefined || updates.list_price !== undefined) {
        discountedPrice = Number((listPrice * (1 - discPct / 100)).toFixed(2));
      } else if (updates.discounted_price !== undefined && listPrice > 0) {
        discPct = Number((((listPrice - discountedPrice) / listPrice) * 100).toFixed(2));
      }

      if (discountedPrice <= 0 && listPrice > 0) {
        discountedPrice = Number((listPrice * (1 - discPct / 100)).toFixed(2));
      }

      const taxableAmount = Number((qty * discountedPrice).toFixed(2));

      next[index] = {
        ...current,
        qty,
        list_price: listPrice,
        discount_pct: discPct,
        discounted_price: discountedPrice,
        unit_price: discountedPrice,
        taxable_amount: taxableAmount,
        total_price: taxableAmount,
      };
      return next;
    });
  };

  const removePOLine = (index: number) => {
    if (poLines.length <= 1) return;
    setPoLines((prev) => prev.filter((_, i) => i !== index));
  };

  // Place PO Submit (Accounts team creates multi-line PO -> routes to CEO & MD approval)
  const handlePlacePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poVendorName.trim()) {
      setMsg({ ok: false, text: "Vendor name is required." });
      return;
    }
    if (poLines.length === 0) {
      setMsg({ ok: false, text: "At least one tool line item is required." });
      return;
    }

    for (let i = 0; i < poLines.length; i++) {
      const line = poLines[i];
      if (!line.tool_id.trim()) {
        setMsg({ ok: false, text: `Line #${i + 1}: Tool ID is required.` });
        return;
      }
      if (line.qty <= 0) {
        setMsg({ ok: false, text: `Line #${i + 1}: Quantity must be at least 1.` });
        return;
      }
      const unitP = line.discounted_price || line.unit_price || line.list_price;
      if (unitP <= 0) {
        setMsg({ ok: false, text: `Line #${i + 1}: Unit price must be greater than zero.` });
        return;
      }
    }

    setLoading(true);
    setMsg(null);
    try {
      if (revisingPo) {
        const res = await fetch("/api/p2p/po", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: revisingPo.id,
            action: "revise_and_resubmit",
            tax_type: poTaxType,
            gst_rate: poGstRate,
            delivery_terms: poDeliveryTerms.trim(),
            expected_delivery: poExpectedDelivery || null,
            description: poDescription.trim(),
            remarks: poDescription.trim(),
            items: poLines.map((line) => ({
              id: line.lineId?.startsWith("line-") ? undefined : Number(line.lineId),
              qty: Number(line.qty) || 1,
              uom: line.uom || "PCS",
              list_price: Number(line.list_price || line.unit_price) || 0,
              discount_pct: Number(line.discount_pct) || 0,
              discounted_price: Number(line.discounted_price || line.unit_price) || 0,
              taxable_amount: Number(line.taxable_amount || line.total_price) || 0,
              unit_price: Number(line.discounted_price || line.unit_price) || 0,
              total_price: Number(line.taxable_amount || line.total_price) || 0,
              vendor_rated_life: line.vendor_rated_life,
              life_uom: line.life_uom || "Meters",
              notes: line.notes,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to revise and resubmit PO");

        setMsg({ ok: true, text: data.message });
        setShowPOModal(false);
        setRevisingPo(null);
        setPoLines([]);
        setPoVendorName("");
        setPoDescription("");
        setPoAttachments([]);
        refreshData();
        setActiveTab("PO");
        return;
      }

      const res = await fetch("/api/p2p/po", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pr_id: poPrId,
          vendor_name: poVendorName.trim(),
          vendor_code: poVendorCode.trim(),
          delivery_terms: poDeliveryTerms.trim(),
          expected_delivery: poExpectedDelivery || null,
          description: poDescription.trim(),
          attachments: poAttachments,
          tax_type: poTaxType,
          gst_rate: poGstRate,
          items: poLines.map((line) => ({
            pr_id: line.pr_id,
            tool_id: line.tool_id.trim(),
            tool_name: line.tool_name?.trim() || line.tool_id.trim(),
            qty: line.qty,
            uom: line.uom || "PCS",
            list_price: Number(line.list_price || line.unit_price) || 0,
            discount_pct: Number(line.discount_pct) || 0,
            discounted_price: Number(line.discounted_price || line.unit_price) || 0,
            taxable_amount: Number(line.taxable_amount || line.total_price) || 0,
            unit_price: Number(line.discounted_price || line.unit_price) || 0,
            total_price: Number(line.taxable_amount || line.total_price) || 0,
            vendor_rated_life: line.vendor_rated_life,
            life_uom: line.life_uom || "Meters",
            notes: line.notes,
            is_new_tool: Boolean(line.is_new_tool),
            category: line.category || "B",
            tool_type: line.tool_type || "",
            brand: line.brand || "",
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to place PO");

      setMsg({ ok: true, text: data.message });
      setShowPOModal(false);
      setPoLines([]);
      setPoVendorName("");
      setPoDescription("");
      setPoAttachments([]);
      refreshData();
      setActiveTab("PO");
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Open CEO Review Modal
  const openCEOReview = (po: POItem) => {
    setSelectedPOForCEO(po);
    setCeoRemarks("");
    setShowCEOReviewModal(true);
  };

  // CEO & MD Approval on PO
  const handlePOApproval = async (id: number, action: "ceo_approve" | "ceo_reject", customRemarks?: string) => {
    let remarks = customRemarks;
    if (remarks === undefined) {
      remarks = window.prompt(
        action === "ceo_approve" ? "CEO & MD Approval Remarks (optional):" : "Rejection Reason (mandatory):"
      ) || "";
    }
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
      setShowCEOReviewModal(false);
      setSelectedPOForCEO(null);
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
  const [grnLineItems, setGrnLineItems] = useState<Array<{
    tool_id: string;
    tool_name: string;
    tool_type: string;
    ordered_qty: number;
    received_qty: number;
  }>>([]);
  const [selectedGRNForDetails, setSelectedGRNForDetails] = useState<GRNItem | null>(null);

  const initGRNLinesFromPO = (po: POItem) => {
    const remaining = po.qty - po.total_received_qty;
    if (po.items && po.items.length > 0) {
      const mapped = po.items.map((it) => ({
        tool_id: it.tool_id,
        tool_name: it.tool_name || it.tool_id,
        tool_type: (it as any).tool_type || "Solid Carbide",
        ordered_qty: Number(it.qty) || 1,
        received_qty: Number(it.qty) || 1,
      }));
      setGrnLineItems(mapped);
      setGrnReceivedQty(mapped.reduce((s, l) => s + l.received_qty, 0));
    } else {
      const qtyVal = remaining > 0 ? remaining : 1;
      setGrnLineItems([{
        tool_id: po.tool_id,
        tool_name: po.tool_name || po.tool_id,
        tool_type: po.tool_type || "Solid Carbide",
        ordered_qty: po.qty,
        received_qty: qtyVal,
      }]);
      setGrnReceivedQty(qtyVal);
    }
  };

  const startGRNFromPO = (po: POItem) => {
    setGrnPoId(po.id);
    initGRNLinesFromPO(po);
    setShowGRNModal(true);
  };

  // Submit GRN by Stores team
  const handleCreateGRN = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grnPoId) {
      setMsg({ ok: false, text: "Select a Purchase Order to inward." });
      return;
    }

    const totalFromLines = grnLineItems.length > 0
      ? grnLineItems.reduce((s, l) => s + (Number(l.received_qty) || 0), 0)
      : grnReceivedQty;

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
          received_qty: totalFromLines,
          items: grnLineItems,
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
    setQaStorageLocation(grn.tool_loc || "VSPL store");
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
          storage_location: qaStorageLocation.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit QA");

      setMsg({ ok: true, text: data.message });
      setShowQAModal(false);
      setQaGrnId(null);
      setQaRemarks("");
      refreshData();
      if (!data.isInsert && qaAcceptedQty > 0) {
        setActiveTab("ENGRAVING");
      }
    } catch (err: any) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Engineer / Manager Engraving & Master Inward
  const handleEngravingAction = async (id: number, action: "mark_engraved" | "commit_to_master", storageLoc?: string) => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/p2p/engraving", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          action,
          ...(action === "commit_to_master" && storageLoc ? { storage_location: storageLoc.trim() } : {}),
        }),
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
    return pos.filter((p) => ["APPROVED_BY_CEO", "PLACED", "PARTIAL_RECEIVED"].includes(p.status));
  }, [pos]);

  const pendingGrnList = useMemo(() => {
    return grns.filter((g) => g.status === "PENDING_QA");
  }, [grns]);

  const unpaidGrnList = useMemo(() => {
    return grns.filter((g) => g.payment_status !== "PAYMENT_DONE");
  }, [grns]);

  return (
    <div>
      {/* Header Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h1 className="page-title" style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
              <span>🛒</span> Procure-to-Pay (P2P) Tooling Console
            </h1>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: 999,
                background: "#1e4e5c",
                color: "#ffffff",
                boxShadow: "0 1px 3px rgba(30,78,92,0.3)",
                letterSpacing: "0.03em",
              }}
            >
              {roleBadge}
            </span>
          </div>
          <p className="page-sub" style={{ margin: 0, marginTop: 4 }}>
            Vijay Spheroidals Tooling Requisition, Procurement, Quality Assurance, and Stock Management.
          </p>
        </div>

        {/* Global Toolbar Action Buttons */}
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {canRaisePR && (
            <button
              onClick={() => {
                resetPRForm();
                ensureMasterToolsLoaded();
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

      {/* Admin Department Perspective Filter Switcher */}
      {isGlobalAdmin && (
        <div
          style={{
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: "8px 14px",
            marginBottom: 14,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#475569" }}>
            <span>👁️ Admin Perspective Switcher:</span>
            <span style={{ fontSize: 11, fontWeight: 500, color: "#64748b" }}>(Filter tabs and actions by corporate department)</span>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "ALL", label: "🌐 All Stages (Global)" },
              { id: "PLANT_HEAD", label: "🏭 Plant Head (PR Review)" },
              { id: "CEO", label: "👔 CEO / MD (PO Review)" },
              { id: "ACCOUNTS", label: "💳 Accounts (PO & Pay)" },
              { id: "STORES", label: "📦 Stores (GRN)" },
              { id: "TMS_QA", label: "🔬 TMS QA & Inward Head" },
              { id: "ENGINEER", label: "⚡ Tool Room / Laser" },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setActiveRoleView(r.id as RolePerspective)}
                style={{
                  background: activeRoleView === r.id ? "#1e4e5c" : "#ffffff",
                  color: activeRoleView === r.id ? "#ffffff" : "#334155",
                  border: activeRoleView === r.id ? "1px solid #1e4e5c" : "1px solid #cbd5e1",
                  borderRadius: 5,
                  padding: "4px 10px",
                  fontSize: 11,
                  fontWeight: activeRoleView === r.id ? 700 : 500,
                  cursor: "pointer",
                  boxShadow: activeRoleView === r.id ? "0 1px 3px rgba(30,78,92,0.3)" : "none",
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Role Context & Guidance Banner */}
      <div
        style={{
          background: "#f0fdf4",
          border: "1px solid #bbf7d0",
          borderRadius: 6,
          padding: "10px 14px",
          marginBottom: 16,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <strong style={{ fontSize: 13, color: "#166534" }}>{rolePortalTitle}</strong>
          <div style={{ fontSize: 12, color: "#1e3a2b", marginTop: 2 }}>{rolePortalDesc}</div>
        </div>
        <div style={{ fontSize: 11, fontWeight: 700, background: "#dcfce7", color: "#166534", padding: "4px 10px", borderRadius: 4 }}>
          Signed in: {currentUser.name || currentUser.email} · {roleBadge}
        </div>
      </div>

      {/* Role Action Notification Banners */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
        {/* Plant Head Notification */}
        {canAuthorizePR && stats.pendingPr > 0 && (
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
            <span>🔔 <strong>Plant Head Action Required:</strong> {stats.pendingPr} Requisition(s) are awaiting your operational approval before Accounts can generate POs.</span>
            <button onClick={() => setActiveTab("PR")} style={{ background: "#c8781e", color: "#fff", border: "none", padding: "4px 10px", borderRadius: 4, fontWeight: 700, fontSize: 11, cursor: "pointer" }}>
              Review PRs ➔
            </button>
          </div>
        )}

        {/* CEO & MD Notification */}
        {canApprovePO && stats.pendingCEOApproval > 0 && (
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
            <span>👑 <strong>CEO &amp; MD Action Required:</strong> {stats.pendingCEOApproval} Purchase Order(s) are awaiting your executive authorization before placement with vendors.</span>
            <button onClick={() => setActiveTab("PO")} style={{ background: "#61407e", color: "#fff", border: "none", padding: "4px 10px", borderRadius: 4, fontWeight: 700, fontSize: 11, cursor: "pointer" }}>
              Authorize POs ➔
            </button>
          </div>
        )}

        {/* Accounts Notification */}
        {(canCreatePO || canPlacePO || canRecordPayment) && (stats.approvedPr > 0 || stats.approvedByCEO > 0 || stats.pendingPayment > 0) && (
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
              💳 <strong>Accounts Commercial Queue:</strong>{" "}
              {stats.approvedPr > 0 && <span>• <strong>{stats.approvedPr}</strong> Approved PR(s) ready for PO creation </span>}
              {stats.approvedByCEO > 0 && <span>• <strong>{stats.approvedByCEO}</strong> CEO-Approved PO(s) ready for Order Placement </span>}
              {stats.pendingPayment > 0 && <span>• <strong>{stats.pendingPayment}</strong> Inwarded GRN(s) pending payment sign-off</span>}
            </div>
          </div>
        )}

        {/* Stores Notification */}
        {canInwardGRN && activePoList.length > 0 && (
          <div
            style={{
              background: "#fff3e0",
              border: "1px solid #ffe0b2",
              borderRadius: 6,
              padding: "8px 14px",
              fontSize: 12,
              color: "#e65100",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span>📦 <strong>Stores Inward Queue:</strong> {activePoList.length} Active Purchase Order(s) placed with vendors are pending delivery receipt.</span>
            <button onClick={() => setActiveTab("GRN")} style={{ background: "#e65100", color: "#fff", border: "none", padding: "4px 10px", borderRadius: 4, fontWeight: 700, fontSize: 11, cursor: "pointer" }}>
              Inward GRN ➔
            </button>
          </div>
        )}

        {/* TMS QA Notification */}
        {canConductQA && stats.pendingGrnQa > 0 && (
          <div
            style={{
              background: "#e6f4ea",
              border: "1px solid #b7e1cd",
              borderRadius: 6,
              padding: "8px 14px",
              fontSize: 12,
              color: "#137333",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span>🔬 <strong>TMS Quality Queue:</strong> {stats.pendingGrnQa} Inwarded Consignment(s) are awaiting technical cutting-edge QA inspection.</span>
            <button onClick={() => setActiveTab("QA")} style={{ background: "#1e8e3e", color: "#fff", border: "none", padding: "4px 10px", borderRadius: 4, fontWeight: 700, fontSize: 11, cursor: "pointer" }}>
              Inspect QA ➔
            </button>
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

      {/* Process Tabs - Dynamically filtered to the user's role */}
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
        {allowedTabs.includes("PR") && (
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
        )}

        {allowedTabs.includes("PO") && (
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
        )}

        {allowedTabs.includes("GRN") && (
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
        )}

        {allowedTabs.includes("QA") && (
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
        )}

        {allowedTabs.includes("ENGRAVING") && (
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
        )}

        {allowedTabs.includes("NOTIFICATIONS") && (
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
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontWeight: 800, color: "#0f172a", fontSize: 15 }}>
                Purchase Requisitions (PR) Register
              </span>
              <span
                style={{
                  background: "#f1f5f9",
                  color: "#475569",
                  border: "1px solid #cbd5e1",
                  borderRadius: 12,
                  padding: "1px 8px",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {prs.length} Total
              </span>
            </div>

            {canRaisePR && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {hasSavedPRDraft && (
                  <button
                    onClick={() => {
                      restorePRDraft();
                      ensureMasterToolsLoaded();
                setShowPRModal(true);
                    }}
                    className="btn"
                    style={{
                      fontSize: 12,
                      padding: "5px 12px",
                      background: "#f59e0b",
                      borderColor: "#d97706",
                      color: "#fff",
                      boxShadow: "0 1px 3px rgba(245,158,11,0.3)",
                    }}
                    title="Resume previously saved PR draft"
                  >
                    📝 Resume PR Draft {prDraftSavedAt ? `(${prDraftSavedAt})` : ""}
                  </button>
                )}
                <button
                  onClick={() => {
                    if (hasSavedPRDraft) {
                      restorePRDraft();
                    } else {
                      resetPRForm();
                    }
                    ensureMasterToolsLoaded();
                setShowPRModal(true);
                  }}
                  className="btn"
                  style={{ fontSize: 12, padding: "6px 14px", fontWeight: 700 }}
                >
                  + Raise New PR
                </button>
              </div>
            )}
          </div>

          {/* ================= MODERN PR FILTER BAR & SEARCH ================= */}
          <div
            style={{
              padding: "10px 16px",
              background: "#ffffff",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            {/* Status Filter Tabs */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[
                { id: "ALL", label: "All Requisitions", count: prs.length },
                { id: "PENDING_APPROVAL", label: "⏳ Pending Review", count: prs.filter(p => p.status === "PENDING_APPROVAL").length },
                { id: "APPROVED", label: "✅ Approved", count: prs.filter(p => p.status === "APPROVED").length },
                { id: "ORDERED", label: "🛒 PO Created", count: prs.filter(p => p.status === "ORDERED").length },
                { id: "REJECTED", label: "❌ Rejected", count: prs.filter(p => p.status === "REJECTED").length },
              ].map((tab) => {
                const isActive = prStatusTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPrStatusTab(tab.id as any)}
                    style={{
                      padding: "5px 11px",
                      fontSize: 11,
                      fontWeight: isActive ? 800 : 600,
                      background: isActive ? "#0f766e" : "#f8fafc",
                      color: isActive ? "#ffffff" : "#475569",
                      border: `1px solid ${isActive ? "#0f766e" : "#cbd5e1"}`,
                      borderRadius: 20,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      transition: "all 0.15s ease",
                    }}
                  >
                    <span>{tab.label}</span>
                    <span
                      style={{
                        background: isActive ? "rgba(255,255,255,0.25)" : "#e2e8f0",
                        color: isActive ? "#ffffff" : "#334155",
                        borderRadius: 10,
                        padding: "0 6px",
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Search Input */}
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input
                type="text"
                placeholder="🔍 Search PR #, Tool, Vendor..."
                value={prSearchQuery}
                onChange={(e) => setPrSearchQuery(e.target.value)}
                style={{
                  padding: "5px 10px",
                  fontSize: 12,
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  width: 230,
                  outline: "none",
                }}
              />
              {prSearchQuery && (
                <button
                  type="button"
                  onClick={() => setPrSearchQuery("")}
                  style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: 12 }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="tbl" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                  <th style={{ padding: "10px 12px", width: "14%", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>
                    PR # &amp; Date
                  </th>
                  <th style={{ padding: "10px 12px", width: "18%", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>
                    Supplier &amp; Quote
                  </th>
                  <th style={{ padding: "10px 12px", width: "26%", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>
                    Tools Requested
                  </th>
                  <th className="num" style={{ padding: "10px 10px", width: "8%", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>
                    Qty
                  </th>
                  <th className="num" style={{ padding: "10px 12px", width: "12%", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>
                    Est. Value (₹)
                  </th>
                  <th style={{ padding: "10px 10px", width: "9%", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>
                    Priority
                  </th>
                  <th style={{ padding: "10px 10px", width: "13%", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>
                    Status &amp; Approver
                  </th>
                  <th className="right" style={{ padding: "10px 12px", width: "12%", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase" }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const filteredList = prs.filter((pr) => {
                    if (prStatusTab !== "ALL" && pr.status !== prStatusTab) return false;
                    if (!prSearchQuery.trim()) return true;
                    const q = prSearchQuery.toLowerCase();
                    const matchPrNo = (pr.pr_no || "").toLowerCase().includes(q);
                    const matchVendor = (pr.vendor_name || "").toLowerCase().includes(q);
                    const matchQuote = (pr.quotation_no || "").toLowerCase().includes(q);
                    const matchReq = (pr.requested_by || "").toLowerCase().includes(q);
                    const matchTool = (pr.tool_id || "").toLowerCase().includes(q) || (pr.tool_name || "").toLowerCase().includes(q);
                    const matchItemTool = pr.items?.some(it => (it.tool_id || "").toLowerCase().includes(q) || (it.tool_name || "").toLowerCase().includes(q));
                    return matchPrNo || matchVendor || matchQuote || matchReq || matchTool || matchItemTool;
                  });

                  if (filteredList.length === 0) {
                    return (
                      <tr>
                        <td colSpan={8} style={{ textAlign: "center", padding: 40, color: "var(--ink-soft)" }}>
                          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
                            {prSearchQuery || prStatusTab !== "ALL" ? "No requisitions match your filter." : "No purchase requisitions raised yet."}
                          </div>
                          <div style={{ fontSize: 12, color: "#64748b" }}>
                            {prSearchQuery || prStatusTab !== "ALL"
                              ? "Try clearing your search query or selecting 'All Requisitions'."
                              : "Click '+ Raise New PR' to raise your first requisition."}
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return filteredList.map((pr) => {
                    const isExpanded = expandedPRId === pr.id;
                    const totalQty = pr.items && pr.items.length > 1
                      ? pr.items.reduce((s, it) => s + (Number(it.qty) || 0), 0)
                      : pr.qty;
                    const estValue = Number(
                      pr.total_estimated_value ||
                      (pr.items?.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unit_price) || 0), 0)) ||
                      (pr.qty * (pr.default_price || 0))
                    );
                    const itemsCount = pr.items?.length || 1;
                    const primaryTool = pr.items?.[0]?.tool_id || pr.tool_id;
                    const primaryToolName = pr.items?.[0]?.tool_name || pr.tool_name || primaryTool;
                    const hasNewTool = pr.items?.some(it => it.is_new_tool);

                    return (
                      <React.Fragment key={pr.id}>
                        <tr
                          style={{
                            borderBottom: isExpanded ? "none" : "1px solid #e2e8f0",
                            background: isExpanded ? "#f8fafc" : undefined,
                            transition: "background 0.15s ease",
                          }}
                        >
                          {/* Col 1: PR Number & Metadata */}
                          <td style={{ verticalAlign: "top", paddingTop: 10, paddingBottom: 10 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span
                                style={{
                                  fontFamily: "var(--mono)",
                                  fontWeight: 800,
                                  color: "#0f766e",
                                  background: "#f0fdfa",
                                  border: "1px solid #ccfbf1",
                                  padding: "2px 7px",
                                  borderRadius: 4,
                                  fontSize: 12,
                                }}
                              >
                                {pr.pr_no}
                              </span>
                            </div>
                            <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
                              <span>{new Date(pr.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span>
                              <span style={{ margin: "0 4px" }}>·</span>
                              <span style={{ fontWeight: 600, color: "#334155" }}>{pr.requested_by}</span>
                            </div>
                          </td>

                          {/* Col 2: Vendor & Quotation */}
                          <td style={{ verticalAlign: "top", paddingTop: 10, paddingBottom: 10 }}>
                            <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 13 }}>
                              {pr.vendor_name || pr.default_vendor || "General Tooling"}
                            </div>
                            {pr.quotation_no ? (
                              <div style={{ fontSize: 11, color: "#475569", marginTop: 2, display: "flex", alignItems: "center", gap: 4 }}>
                                <span style={{ color: "#0369a1", fontWeight: 700 }}>Quote:</span>
                                <strong style={{ color: "#0f172a" }}>{pr.quotation_no}</strong>
                              </div>
                            ) : (
                              <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>No Quotation #</div>
                            )}
                          </td>

                          {/* Col 3: Tools Requested Scope (Clean & Scannable!) */}
                          <td style={{ verticalAlign: "top", paddingTop: 10, paddingBottom: 10 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <span style={{ fontWeight: 700, color: "#1e293b", fontSize: 13 }}>
                                {primaryTool}
                              </span>
                              {hasNewTool && (
                                <span style={{ background: "#dbeafe", color: "#1e40af", padding: "1px 5px", borderRadius: 3, fontSize: 9, fontWeight: 700 }}>
                                  ✨ New
                                </span>
                              )}
                              {itemsCount > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedPRForTableView(pr)}
                                  style={{
                                    background: "#e0f2fe",
                                    color: "#0369a1",
                                    border: "1px solid #bae6fd",
                                    padding: "1px 6px",
                                    borderRadius: 4,
                                    fontSize: 10,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                  title="Click to view full line items as interactive table"
                                >
                                  +{itemsCount - 1} more items ➔
                                </button>
                              )}
                            </div>

                            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                              {primaryToolName !== primaryTool && <span>{primaryToolName} · </span>}
                              <span>{pr.items?.[0] ? `${pr.items[0].qty} ${pr.items[0].uom || "pcs"} @ ₹${Number(pr.items[0].unit_price || 0).toLocaleString("en-IN")}` : `${pr.qty} pcs`}</span>
                            </div>

                            {/* Clean Attachments Bar */}
                            {pr.attachments && pr.attachments.length > 0 && (
                              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 5 }}>
                                {pr.attachments.map((att) => {
                                  const fName = att.name || att.file_name || "Attachment";
                                  return (
                                    <button
                                      key={att.id}
                                      type="button"
                                      onClick={() => handleOpenAttachment(att)}
                                      style={{
                                        fontSize: 10,
                                        fontWeight: 700,
                                        color: "#047857",
                                        background: "#dcfce7",
                                        border: "1px solid #86efac",
                                        borderRadius: 4,
                                        padding: "2px 6px",
                                        cursor: "pointer",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 3,
                                      }}
                                      title={`Click to open ${fName} directly as table / viewer`}
                                    >
                                      📎 {fName.length > 22 ? fName.slice(0, 20) + "..." : fName}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </td>

                          {/* Col 4: Total Qty */}
                          <td className="num" style={{ verticalAlign: "top", paddingTop: 10, paddingBottom: 10, fontWeight: 700, fontSize: 13, color: "#0f172a" }}>
                            <div>{totalQty} <span style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>pcs</span></div>
                            {itemsCount > 1 && (
                              <div style={{ fontSize: 10, color: "#64748b", fontWeight: 500 }}>across {itemsCount} lines</div>
                            )}
                          </td>

                          {/* Col 5: Estimated Value */}
                          <td className="num" style={{ verticalAlign: "top", paddingTop: 10, paddingBottom: 10, fontWeight: 700, fontSize: 13, color: "#0f766e", fontFamily: "var(--mono)" }}>
                            ₹{estValue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>

                          {/* Col 6: Priority */}
                          <td style={{ verticalAlign: "top", paddingTop: 10, paddingBottom: 10 }}>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "2px 8px",
                                borderRadius: 12,
                                fontSize: 11,
                                fontWeight: 700,
                                background: pr.priority === "Urgent" ? "#fee2e2" : pr.priority === "High" ? "#fef3c7" : "#f1f5f9",
                                color: pr.priority === "Urgent" ? "#991b1b" : pr.priority === "High" ? "#92400e" : "#475569",
                                border: `1px solid ${pr.priority === "Urgent" ? "#fecaca" : pr.priority === "High" ? "#fde68a" : "#e2e8f0"}`,
                                whiteSpace: "nowrap",
                              }}
                            >
                              <span style={{ fontSize: 8 }}>●</span> {pr.priority}
                            </span>
                          </td>

                          {/* Col 7: Status & Approver */}
                          <td style={{ verticalAlign: "top", paddingTop: 10, paddingBottom: 10 }}>
                            <div>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                  padding: "2px 8px",
                                  borderRadius: 12,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  background:
                                    pr.status === "APPROVED"
                                      ? "#dcfce7"
                                      : pr.status === "ORDERED"
                                      ? "#f3e8ff"
                                      : pr.status === "REJECTED"
                                      ? "#fee2e2"
                                      : "#fef3c7",
                                  color:
                                    pr.status === "APPROVED"
                                      ? "#15803d"
                                      : pr.status === "ORDERED"
                                      ? "#6b21a8"
                                      : pr.status === "REJECTED"
                                      ? "#b91c1c"
                                      : "#b45309",
                                  border: `1px solid ${
                                    pr.status === "APPROVED"
                                      ? "#bbf7d0"
                                      : pr.status === "ORDERED"
                                      ? "#e9d5ff"
                                      : pr.status === "REJECTED"
                                      ? "#fecaca"
                                      : "#fde68a"
                                  }`,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {pr.status === "PENDING_APPROVAL" ? "⏳ Pending Review" : pr.status === "APPROVED" ? "✅ Approved" : pr.status === "ORDERED" ? "🛒 PO Created" : "❌ Rejected"}
                              </span>
                            </div>
                            {pr.approved_by && (
                              <div style={{ fontSize: 10, color: "#64748b", marginTop: 3 }}>
                                Approved by: <strong>{pr.approved_by}</strong>
                              </div>
                            )}
                            {pr.po_no && (
                              <div style={{ marginTop: 4 }}>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab("PO")}
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    padding: "2px 6px",
                                    borderRadius: 4,
                                    cursor: "pointer",
                                    border: "1px solid",
                                    background:
                                      pr.po_status === "PENDING_CEO_APPROVAL"
                                        ? "#fffbeb"
                                        : ["REJECTED_BY_CEO", "CANCELLED"].includes(pr.po_status || "")
                                        ? "#fef2f2"
                                        : "#f0fdf4",
                                    color:
                                      pr.po_status === "PENDING_CEO_APPROVAL"
                                        ? "#b45309"
                                        : ["REJECTED_BY_CEO", "CANCELLED"].includes(pr.po_status || "")
                                        ? "#b91c1c"
                                        : "#15803d",
                                    borderColor:
                                      pr.po_status === "PENDING_CEO_APPROVAL"
                                        ? "#fde68a"
                                        : ["REJECTED_BY_CEO", "CANCELLED"].includes(pr.po_status || "")
                                        ? "#fecaca"
                                        : "#bbf7d0",
                                  }}
                                  title="Click to open Purchase Orders tab"
                                >
                                  {pr.po_no} ·{" "}
                                  {pr.po_status === "PENDING_CEO_APPROVAL"
                                    ? "⏳ Pending CEO"
                                    : pr.po_status === "APPROVED_BY_CEO"
                                    ? "✅ CEO Approved"
                                    : pr.po_status === "PLACED"
                                    ? "✅ Placed"
                                    : pr.po_status === "RECEIVED"
                                    ? "✅ Received"
                                    : pr.po_status === "REJECTED_BY_CEO"
                                    ? "❌ PO Rejected"
                                    : pr.po_status}
                                </button>
                              </div>
                            )}
                          </td>

                          {/* Col 8: Actions */}
                          <td className="right" style={{ verticalAlign: "top", paddingTop: 10, paddingBottom: 10 }}>
                            <div style={{ display: "flex", gap: 5, justifyContent: "flex-end", alignItems: "center" }}>
                              {/* Quick Details Toggle */}
                              <button
                                type="button"
                                onClick={() => setExpandedPRId(isExpanded ? null : pr.id)}
                                style={{
                                  background: isExpanded ? "#e2e8f0" : "#ffffff",
                                  border: "1px solid #cbd5e1",
                                  borderRadius: 4,
                                  padding: "4px 8px",
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  color: "#334155",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 3,
                                }}
                                title="Expand full breakdown and engineering notes"
                              >
                                {isExpanded ? "▲ Hide" : "▼ Details"}
                              </button>

                              {/* Plant Head Review & Approval Buttons */}
                              {pr.status === "PENDING_APPROVAL" && canAuthorizePR && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openPRReview(pr)}
                                    style={{
                                      background: "#1e4e5c",
                                      color: "#ffffff",
                                      border: "none",
                                      borderRadius: 4,
                                      padding: "4px 9px",
                                      fontSize: 11,
                                      fontWeight: 700,
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 4,
                                    }}
                                    title="Review Requisition Details & Quotations"
                                  >
                                    📋 Review
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePRAction(pr.id, "APPROVE")}
                                    style={{
                                      background: "#15803d",
                                      color: "#fff",
                                      border: "none",
                                      borderRadius: 4,
                                      padding: "4px 8px",
                                      fontSize: 11,
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                    title="Quick Approve PR"
                                  >
                                    ✓
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePRAction(pr.id, "REJECT")}
                                    style={{
                                      background: "#b91c1c",
                                      color: "#fff",
                                      border: "none",
                                      borderRadius: 4,
                                      padding: "4px 8px",
                                      fontSize: 11,
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                    title="Reject PR"
                                  >
                                    ✕
                                  </button>
                                </>
                              )}

                              {/* Accounts Team Convert to PO Button */}
                              {pr.status === "APPROVED" && (
                                canCreatePO ? (
                                  <button
                                    type="button"
                                    onClick={() => startPOFromPR(pr)}
                                    style={{
                                      background: "#6366f1",
                                      color: "#fff",
                                      border: "none",
                                      borderRadius: 4,
                                      padding: "4px 10px",
                                      fontSize: 11,
                                      fontWeight: 700,
                                      cursor: "pointer",
                                      whiteSpace: "nowrap",
                                    }}
                                    title="Create Purchase Order from approved requisition"
                                  >
                                    🛒 Create PO ➔
                                  </button>
                                ) : (
                                  <span style={{ fontSize: 11, color: "#15803d", fontWeight: 600 }}>
                                    ✓ Approved
                                  </span>
                                )
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Expandable Sub-Row Drawer */}
                        {isExpanded && (
                          <tr style={{ background: "#f8fafc", borderBottom: "2px solid #cbd5e1" }}>
                            <td colSpan={8} style={{ padding: "12px 16px 16px" }}>
                              <div
                                style={{
                                  background: "#ffffff",
                                  border: "1px solid #e2e8f0",
                                  borderRadius: 6,
                                  padding: 14,
                                  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
                                }}
                              >
                                {/* Top Banner: Reason & Description */}
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 4, padding: "8px 10px" }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 2 }}>
                                      🎯 Requisition Justification / Component:
                                    </div>
                                    <div style={{ fontSize: 12, color: "#0f172a" }}>
                                      {pr.reason || "Standard production tooling requirement."}
                                    </div>
                                  </div>

                                  <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 4, padding: "8px 10px" }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 2 }}>
                                      📝 Requester Operational Note:
                                    </div>
                                    <div style={{ fontSize: 12, color: "#0f172a" }}>
                                      {pr.description || "No additional technical notes provided."}
                                    </div>
                                  </div>
                                </div>

                                {/* Full Line Items Table */}
                                <div style={{ marginBottom: 10 }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                    <div style={{ fontSize: 12, fontWeight: 800, color: "#1e293b" }}>
                                      Requisition Line Items ({itemsCount})
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedPRForTableView(pr)}
                                      style={{
                                        background: "#e0f2fe",
                                        color: "#0369a1",
                                        border: "1px solid #bae6fd",
                                        borderRadius: 4,
                                        padding: "3px 8px",
                                        fontSize: 11,
                                        fontWeight: 700,
                                        cursor: "pointer",
                                      }}
                                    >
                                      📊 Open in Dedicated Modal
                                    </button>
                                  </div>

                                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11, border: "1px solid #e2e8f0" }}>
                                    <thead>
                                      <tr style={{ background: "#f1f5f9", borderBottom: "1px solid #cbd5e1" }}>
                                        <th style={{ padding: "6px 8px", textAlign: "center", width: 35 }}>#</th>
                                        <th style={{ padding: "6px 8px", textAlign: "left" }}>Tool ID &amp; Description</th>
                                        <th style={{ padding: "6px 8px", textAlign: "center", width: 80 }}>Category</th>
                                        <th style={{ padding: "6px 8px", textAlign: "center", width: 90 }}>Qty &amp; UOM</th>
                                        <th style={{ padding: "6px 8px", textAlign: "right", width: 100 }}>List Price (₹)</th>
                                        <th style={{ padding: "6px 8px", textAlign: "right", width: 80 }}>Disc %</th>
                                        <th style={{ padding: "6px 8px", textAlign: "right", width: 110 }}>Net Price (₹)</th>
                                        <th style={{ padding: "6px 8px", textAlign: "right", width: 120 }}>Total (₹)</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {(pr.items && pr.items.length > 0 ? pr.items : [
                                        {
                                          tool_id: pr.tool_id,
                                          tool_name: pr.tool_name,
                                          qty: pr.qty,
                                          uom: "PCS",
                                          list_price: pr.default_price || 0,
                                          discount_pct: 0,
                                          discounted_price: pr.default_price || 0,
                                          unit_price: pr.default_price || 0,
                                          total_price: (pr.qty || 1) * (pr.default_price || 0),
                                          category: "B",
                                        }
                                      ]).map((it, idx) => {
                                        const lineQty = Number(it.qty) || 1;
                                        const rawList = Number(it.list_price || it.unit_price) || 0;
                                        const discPct = Number(it.discount_pct) || 0;
                                        const linePrice = Number(it.discounted_price || it.unit_price) || 0;
                                        const lineTotal = Number(it.total_price) || (lineQty * linePrice);
                                        return (
                                          <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9", background: idx % 2 === 1 ? "#fafafa" : "#ffffff" }}>
                                            <td style={{ padding: "6px 8px", textAlign: "center", color: "#94a3b8" }}>{idx + 1}</td>
                                            <td style={{ padding: "6px 8px" }}>
                                              <strong style={{ color: "#0f766e" }}>{it.tool_id}</strong>
                                              {it.tool_name && it.tool_name !== it.tool_id && (
                                                <span style={{ color: "#64748b", marginLeft: 6 }}>· {it.tool_name}</span>
                                              )}
                                              {it.is_new_tool && (
                                                <span style={{ background: "#dbeafe", color: "#1e40af", padding: "0 4px", borderRadius: 3, fontSize: 9, fontWeight: 700, marginLeft: 6 }}>
                                                  New Tool
                                                </span>
                                              )}
                                            </td>
                                            <td style={{ padding: "6px 8px", textAlign: "center" }}>
                                              <span style={{ background: "#f1f5f9", color: "#475569", padding: "1px 5px", borderRadius: 3, fontWeight: 700, fontSize: 10 }}>
                                                Cat {it.category || "B"}
                                              </span>
                                            </td>
                                            <td style={{ padding: "6px 8px", textAlign: "center", fontWeight: 700 }}>
                                              {lineQty} {it.uom || "PCS"}
                                            </td>
                                            <td style={{ padding: "6px 8px", textAlign: "right", fontFamily: "var(--mono)" }}>
                                              ₹{rawList.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                            </td>
                                            <td style={{ padding: "6px 8px", textAlign: "right", fontWeight: 700, color: discPct > 0 ? "#16a34a" : "#94a3b8" }}>
                                              {discPct > 0 ? `-${discPct}%` : "—"}
                                            </td>
                                            <td style={{ padding: "6px 8px", textAlign: "right", fontFamily: "var(--mono)" }}>
                                              ₹{linePrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                            </td>
                                            <td style={{ padding: "6px 8px", textAlign: "right", fontWeight: 700, color: "#0f766e", fontFamily: "var(--mono)" }}>
                                              ₹{lineTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  });
                })()}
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
            {canCreateDirectPO ? (
              <button
                onClick={openNewPOModal}
                className="btn"
                style={{ fontSize: 12, padding: "5px 12px" }}
              >
                + Create Multi-Line PO (Admin Direct)
              </button>
            ) : canCreatePO ? (
              <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>
                To create a PO, select an Approved PR in Tab 1 and click &ldquo;Accounts: Create PO&rdquo;.
              </span>
            ) : null}
          </div>

          {/* PO Filter Tabs & Search Bar */}
          <div
            style={{
              padding: "10px 16px",
              background: "#ffffff",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[
                { id: "ALL", label: "All POs", count: pos.length },
                { id: "PENDING_CEO_APPROVAL", label: "⏳ Pending CEO Approval", count: pos.filter(p => p.status === "PENDING_CEO_APPROVAL").length },
                { id: "APPROVED", label: "✅ Approved / Placed", count: pos.filter(p => ["APPROVED_BY_CEO", "PLACED", "PARTIAL_RECEIVED", "RECEIVED"].includes(p.status)).length },
                { id: "REJECTED", label: "❌ Rejected / Cancelled", count: pos.filter(p => ["REJECTED_BY_CEO", "CANCELLED"].includes(p.status)).length },
              ].map((tab) => {
                const isActive = poStatusTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPoStatusTab(tab.id as any)}
                    style={{
                      padding: "5px 11px",
                      fontSize: 11,
                      fontWeight: isActive ? 800 : 600,
                      background: isActive ? "#61407e" : "#f8fafc",
                      color: isActive ? "#ffffff" : "#475569",
                      border: `1px solid ${isActive ? "#61407e" : "#cbd5e1"}`,
                      borderRadius: 20,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      transition: "all 0.15s ease",
                    }}
                  >
                    <span>{tab.label}</span>
                    <span
                      style={{
                        background: isActive ? "rgba(255,255,255,0.25)" : "#e2e8f0",
                        color: isActive ? "#ffffff" : "#334155",
                        borderRadius: 10,
                        padding: "0 6px",
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input
                type="text"
                placeholder="🔍 Search PO #, Tool, Vendor..."
                value={poSearchQuery}
                onChange={(e) => setPoSearchQuery(e.target.value)}
                style={{
                  padding: "5px 10px",
                  fontSize: 12,
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  width: 230,
                  outline: "none",
                }}
              />
              {poSearchQuery && (
                <button
                  type="button"
                  onClick={() => setPoSearchQuery("")}
                  style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: 12 }}
                >
                  ✕
                </button>
              )}
            </div>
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
                {(() => {
                  const filteredPos = pos.filter((po) => {
                    if (poStatusTab === "PENDING_CEO_APPROVAL" && po.status !== "PENDING_CEO_APPROVAL") return false;
                    if (poStatusTab === "APPROVED" && !["APPROVED_BY_CEO", "PLACED", "PARTIAL_RECEIVED", "RECEIVED"].includes(po.status)) return false;
                    if (poStatusTab === "REJECTED" && !["REJECTED_BY_CEO", "CANCELLED"].includes(po.status)) return false;
                    if (!poSearchQuery.trim()) return true;
                    const q = poSearchQuery.toLowerCase();
                    const matchPoNo = (po.po_no || "").toLowerCase().includes(q);
                    const matchPrNo = (po.pr_no || "").toLowerCase().includes(q);
                    const matchVendor = (po.vendor_name || "").toLowerCase().includes(q);
                    const matchTool = (po.tool_id || "").toLowerCase().includes(q) || (po.tool_name || "").toLowerCase().includes(q);
                    const matchItemTool = po.items?.some(it => (it.tool_id || "").toLowerCase().includes(q) || (it.tool_name || "").toLowerCase().includes(q));
                    return matchPoNo || matchPrNo || matchVendor || matchTool || matchItemTool;
                  });

                  if (filteredPos.length === 0) {
                    return (
                      <tr>
                        <td colSpan={9} style={{ textAlign: "center", padding: 32, color: "var(--ink-soft)" }}>
                          {poSearchQuery || poStatusTab !== "ALL"
                            ? "No purchase orders match your current filter."
                            : "No purchase orders recorded yet. Accounts team creates POs from approved PRs."}
                        </td>
                      </tr>
                    );
                  }

                  return filteredPos.map((po) => {
                    const balance = po.qty - po.total_received_qty;
                    const isApprovedOrPlaced = ["APPROVED_BY_CEO", "PLACED", "PARTIAL_RECEIVED", "RECEIVED"].includes(po.status);
                    return (
                      <tr key={po.id}>
                        <td className="id">
                          <button
                            type="button"
                            onClick={() => openCEOReview(po)}
                            style={{
                              background: "#f3e8ff",
                              border: "1px solid #d8b4fe",
                              color: "#61407e",
                              fontWeight: 800,
                              fontFamily: "var(--mono)",
                              fontSize: 12,
                              padding: "3px 8px",
                              borderRadius: 4,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                            title="Click to view full PO pricing, discount & GST breakdown"
                          >
                            {po.po_no}
                          </button>
                        </td>
                        <td>
                          {po.items && po.items.length > 1 ? (
                            <div>
                              <div style={{ fontWeight: 700, color: "#61407e", display: "flex", alignItems: "center", gap: 6 }}>
                                <span>📦 {po.items.length} Tool Lines</span>
                                <span style={{ fontSize: 10, background: "#f3e8ff", color: "#61407e", padding: "1px 5px", borderRadius: 3, fontWeight: 800 }}>
                                  MULTI-ITEM
                                </span>
                              </div>
                              <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
                                {po.items.map(it => it.tool_id).slice(0, 3).join(", ")}{po.items.length > 3 ? "..." : ""}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="id" style={{ fontWeight: 700 }}>{po.tool_id}</div>
                              <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                                {po.tool_name} {po.pr_no ? `(PR: ${po.pr_no})` : ""}
                              </div>
                            </div>
                          )}
                          {po.description && (
                            <div style={{ fontSize: 11, color: "#475569", marginTop: 2, fontStyle: "italic" }}>
                              {po.description.length > 45 ? po.description.slice(0, 45) + "..." : po.description}
                            </div>
                          )}
                          {po.attachments && po.attachments.length > 0 && (
                            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
                              {po.attachments.map((att) => {
                                const fileName = att.name || att.file_name || "Attachment";
                                return (
                                  <button
                                    key={att.id}
                                    type="button"
                                    onClick={() => handleOpenAttachment(att)}
                                    style={{
                                      fontSize: 10,
                                      fontWeight: 700,
                                      color: "#047857",
                                      background: "#dcfce7",
                                      border: "1px solid #86efac",
                                      borderRadius: 4,
                                      padding: "2px 6px",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 3,
                                    }}
                                    title={`Click to open ${fileName} as interactive table / preview`}
                                  >
                                    📎 {fileName}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{po.vendor_name}</div>
                          <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>{po.vendor_code || "Direct"}</div>
                        </td>
                        <td className="num" style={{ fontWeight: 700 }}>{po.qty}</td>
                        <td className="num" style={{ color: "#1b5e20", fontWeight: 700 }}>{po.total_received_qty}</td>
                        <td className="num" style={{ fontWeight: 700 }}>
                          <div>₹{Number(po.total_price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
                          {(Number(po.discount_amount || 0) > 0 || Number(po.tax_amount || 0) > 0) && (
                            <div style={{ fontSize: 10, color: "#64748b", fontWeight: 500, marginTop: 2 }}>
                              {Number(po.discount_amount || 0) > 0 && (
                                <span style={{ color: "#16a34a" }}>-₹{Number(po.discount_amount).toLocaleString("en-IN")} disc · </span>
                              )}
                              <span>{po.tax_type === "EXEMPT" ? "0% GST" : "Incl. GST"}</span>
                            </div>
                          )}
                        </td>
                        <td>
                          <span style={{ fontWeight: 700, color: "#c8781e" }}>
                            {po.vendor_rated_life} {po.life_uom}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`chip ${
                              isApprovedOrPlaced
                                ? "chip-avail"
                                : po.status === "PENDING_CEO_APPROVAL"
                                ? "chip-wregr"
                                : "chip-wscrap"
                            }`}
                          >
                            {po.status === "PENDING_CEO_APPROVAL"
                              ? "⏳ PENDING CEO APPROVAL"
                              : po.status === "APPROVED_BY_CEO"
                              ? "✅ CEO APPROVED"
                              : po.status === "PLACED"
                              ? "✅ APPROVED · PLACED"
                              : po.status === "PARTIAL_RECEIVED"
                              ? "✅ APPROVED · PARTIAL GRN"
                              : po.status === "RECEIVED"
                              ? "✅ APPROVED · RECEIVED"
                              : po.status === "REJECTED_BY_CEO"
                              ? "❌ REJECTED BY CEO"
                              : po.status === "CANCELLED"
                              ? "🚫 CANCELLED"
                              : po.status}
                          </span>
                          {po.status === "REJECTED_BY_CEO" && (
                            <div style={{ fontSize: 11, color: "#b91c1c", marginTop: 4, background: "#fef2f2", padding: "4px 8px", borderRadius: 4, border: "1px solid #fecaca" }}>
                              <strong>CEO Remarks:</strong> {po.ceo_remarks || "Rejected during executive review. Please review pricing/terms and revise."}
                            </div>
                          )}
                          {po.status === "CANCELLED" && (
                            <div style={{ fontSize: 11, color: "#991b1b", marginTop: 4, background: "#fef2f2", padding: "4px 8px", borderRadius: 4, border: "1px solid #fecaca" }}>
                              <strong>🚫 Cancelled:</strong> {po.ceo_remarks || "Associated PR was permanently rejected by CEO. No resubmission permitted."}
                            </div>
                          )}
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
                            {/* Universal View Pricing / Discount / GST Details Button */}
                            {!(po.status === "PENDING_CEO_APPROVAL" && canApprovePO) && (
                              <button
                                type="button"
                                onClick={() => openCEOReview(po)}
                                style={{
                                  background: "#f3e8ff",
                                  color: "#61407e",
                                  border: "1px solid #d8b4fe",
                                  borderRadius: 4,
                                  padding: "5px 10px",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                                title="View full PO pricing, discount & GST breakdown"
                              >
                                👁️ View Details
                              </button>
                            )}

                            {/* CEO & MD Approval Gate */}
                            {po.status === "PENDING_CEO_APPROVAL" && canApprovePO && (
                              <>
                                <button
                                  onClick={() => openCEOReview(po)}
                                  style={{
                                    background: "#61407e",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 4,
                                    padding: "5px 12px",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 4,
                                  }}
                                  title="Review PO Line Items, Quotations & Authorize"
                                >
                                  👑 Review &amp; Authorize (CEO)
                                </button>
                                <button
                                  onClick={() => handlePOApproval(po.id, "ceo_approve")}
                                  style={{
                                    background: "#2e7d32",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 4,
                                    padding: "5px 8px",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                  title="Quick Approve PO"
                                >
                                  ✓
                                </button>
                                <button
                                  onClick={() => handlePOApproval(po.id, "ceo_reject")}
                                  style={{
                                    background: "#c62828",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: 4,
                                    padding: "5px 8px",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                  title="Reject PO"
                                >
                                  ✕
                                </button>
                              </>
                            )}

                            {/* Accounts: Order Placed Action */}
                            {po.status === "APPROVED_BY_CEO" && canPlacePO && (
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

                            {/* Accounts: Revise & Resubmit Rejected PO */}
                            {po.status === "REJECTED_BY_CEO" && canCreatePO && (
                              <button
                                onClick={() => startRevisePO(po)}
                                style={{
                                  background: "#b45309",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: 4,
                                  padding: "5px 12px",
                                  fontSize: 12,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  boxShadow: "0 2px 4px rgba(180,83,9,0.3)",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 4,
                                }}
                                title="Open PO with CEO remarks to adjust pricing, terms, quantities or attachment and re-submit"
                              >
                                🔄 Revise &amp; Re-submit PO
                              </button>
                            )}

                            {/* Stores Team: Inward GRN Action */}
                            {["APPROVED_BY_CEO", "PLACED", "PARTIAL_RECEIVED"].includes(po.status) && balance > 0 && canInwardGRN && (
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
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 3: GOODS RECEIPT & PAYMENTS ================= */}
      {activeTab === "GRN" && (
        <div className="panel">
          <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <span>Stores Goods Receipt Notes (GRN) &amp; Accounts Payment ({grns.length})</span>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {canInwardGRN && (
                <button
                  onClick={() => {
                    if (activePoList.length > 0) {
                      startGRNFromPO(activePoList[0]);
                    } else {
                      alert("No placed or CEO-approved Purchase Orders pending inward receipt. A PO must be approved by the CEO before Stores can generate a GRN.");
                    }
                  }}
                  className="btn"
                  style={{ fontSize: 12, padding: "5px 12px" }}
                >
                  📥 + Record Inward GRN (Stores)
                </button>
              )}
              {canRecordPayment && unpaidGrnList.length > 0 && (
                <button
                  onClick={() => {
                    openPaymentModal(unpaidGrnList[0]);
                  }}
                  style={{
                    background: "#1e4e5c",
                    color: "#fff",
                    border: "none",
                    borderRadius: 4,
                    padding: "5px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  💳 Record Vendor Payment (Accounts) ({unpaidGrnList.length})
                </button>
              )}
            </div>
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
                      <div style={{ marginBottom: 12 }}>
                        No goods receipt notes recorded yet. Stores team inwards tools against approved/placed POs.
                      </div>
                      {canInwardGRN && activePoList.length > 0 && (
                        <button
                          onClick={() => startGRNFromPO(activePoList[0])}
                          className="btn"
                          style={{ fontSize: 12, padding: "6px 16px" }}
                        >
                          📥 Record First Inward GRN Against PO #{activePoList[0]?.po_no} ({activePoList.length} Active POs)
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  grns.map((grn) => {
                    const lineCount = grn.items?.length || 1;
                    return (
                    <tr key={grn.id}>
                      <td className="id">
                        <button
                          type="button"
                          onClick={() => setSelectedGRNForDetails(grn)}
                          style={{
                            background: "#fef3c7",
                            border: "1px solid #fcd34d",
                            color: "#92400e",
                            fontWeight: 800,
                            fontFamily: "var(--mono)",
                            fontSize: 12,
                            padding: "3px 8px",
                            borderRadius: 4,
                            cursor: "pointer",
                          }}
                          title="Click to view all tools received in this GRN"
                        >
                          {grn.grn_no}
                        </button>
                      </td>
                      <td className="id" style={{ color: "#61407e" }}>{grn.po_no}</td>
                      <td>
                        {lineCount > 1 && grn.items ? (
                          <div>
                            <div style={{ fontWeight: 700, color: "#8a5a12", display: "flex", alignItems: "center", gap: 6 }}>
                              <span>📦 {lineCount} Tools</span>
                            </div>
                            <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
                              {grn.items.map((it) => `${it.tool_id} (${it.received_qty})`).join(", ")}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="id" style={{ fontWeight: 700 }}>{grn.tool_id}</div>
                            <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>{grn.tool_name}</div>
                          </div>
                        )}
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
                          <button
                            type="button"
                            onClick={() => setSelectedGRNForDetails(grn)}
                            style={{
                              background: "#fef3c7",
                              color: "#92400e",
                              border: "1px solid #fcd34d",
                              borderRadius: 4,
                              padding: "4px 8px",
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            👁️ Details
                          </button>

                          {/* Accounts Record Payment */}
                          {grn.payment_status !== "PAYMENT_DONE" && canRecordPayment && (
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
                          {grn.status === "PENDING_QA" && canConductQA && (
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
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 4: QA INSPECTION ================= */}
      {activeTab === "QA" && (
        <div className="panel">
          <div className="panel-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <span>Technical QA Inspection Register (TMS QA / Inward Head) ({qas.length})</span>
            {canConductQA && (
              <button
                onClick={() => {
                  if (pendingGrnList.length > 0) {
                    const first = pendingGrnList[0];
                    startQAFromGRN(first);
                  } else {
                    alert("No pending inward consignments awaiting QA inspection. All inwarded goods have been inspected.");
                  }
                }}
                className="btn"
                style={{ fontSize: 12, padding: "5px 12px", background: "#2e7d5b" }}
              >
                🔬 + Conduct QA Inspection {pendingGrnList.length > 0 ? `(${pendingGrnList.length} Pending)` : ""}
              </button>
            )}
          </div>

          {/* Alert for Consignments awaiting QA */}
          {pendingGrnList.length > 0 && (
            <div
              style={{
                background: "#e6f4ea",
                border: "1px solid #b7e1cd",
                borderRadius: 6,
                padding: "12px 16px",
                margin: "12px 16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div>
                <strong style={{ color: "#137333", fontSize: 13 }}>
                  🔬 {pendingGrnList.length} Inwarded Consignment(s) Awaiting Technical QA Inspection
                </strong>
                <div style={{ fontSize: 12, color: "#3c4043", marginTop: 2 }}>
                  Stores team has inwarded these tools. Inspect cutting edge, coating, dimensions, and sign off to add tools to stock.
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {pendingGrnList.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => startQAFromGRN(g)}
                    style={{
                      background: "#1e8e3e",
                      color: "#fff",
                      border: "none",
                      borderRadius: 4,
                      padding: "6px 12px",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Inspect {g.grn_no} ({g.tool_id} · {g.received_qty} pcs) ➔
                  </button>
                ))}
              </div>
            </div>
          )}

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
                      <div style={{ marginBottom: 12 }}>
                        No QA inspections recorded yet. TMS Manager conducts inspections from inwarded GRNs.
                      </div>
                      {canConductQA && pendingGrnList.length > 0 && (
                        <button
                          onClick={() => startQAFromGRN(pendingGrnList[0])}
                          className="btn"
                          style={{ fontSize: 12, padding: "6px 16px", background: "#2e7d5b" }}
                        >
                          🔬 Inspect First Pending Consignment (GRN #{pendingGrnList[0].grn_no})
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  qas.map((qa) => {
                    const isInsert = Boolean(
                      qa.tool_name?.toLowerCase().includes("insert") ||
                      qa.tool_id?.toLowerCase().includes("insert")
                    );
                    return (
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
                            isInsert ? (
                              <span
                                className="chip chip-avail"
                                style={{ background: "#e6f4ea", color: "#137333", border: "1px solid #ceead6" }}
                                title="Carbide inserts have no shank — bypassed engraving directly into Tool Inventory"
                              >
                                ✨ Direct Inward (Insert)
                              </span>
                            ) : (
                              <span className="chip chip-avail">Queued for Laser Engraving</span>
                            )
                          )}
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

      {/* ================= TAB 5: SHANK ENGRAVING & MASTER INWARD ================= */}
      {activeTab === "ENGRAVING" && (
        <div className="panel">
          <div className="panel-head">
            <span>Laser Shank Marking &amp; Tool Master Inward (Admin / Manager / Engineer) ({engravings.length})</span>
          </div>

          <div
            style={{
              background: "#fff8e1",
              border: "1px solid #ffe082",
              borderRadius: 6,
              padding: "10px 14px",
              margin: "12px 16px 0 16px",
              fontSize: 12,
              color: "#b06000",
              lineHeight: 1.45,
            }}
          >
            <strong>💡 Engineering Rule (Inserts vs Shank Tools):</strong> Indexable carbide inserts (turning/milling tips e.g. CNMG, WNMG) have <strong>no shank</strong>. They bypass laser engraving upon QA clearance and are committed directly to active Tool Inventory. Only solid tools with cylindrical/conical steel/carbide shanks (e.g. drills, end mills, reamers) require laser shank marking.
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
                  engravings.map((eng) => {
                    const isInsert = Boolean(
                      eng.tool_name?.toLowerCase().includes("insert") ||
                      eng.tool_id?.toLowerCase().includes("insert") ||
                      eng.engraving_text?.toLowerCase().includes("insert") ||
                      eng.engraving_text?.toLowerCase().includes("no shank")
                    );
                    return (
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
                              background: isInsert ? "#e8f5e9" : "#eef3f4",
                              padding: "3px 8px",
                              borderRadius: 4,
                              border: isInsert ? "1px solid #c8e6c9" : "1px solid #d3d9de",
                              fontSize: 12,
                              fontWeight: 700,
                              color: isInsert ? "#2e7d32" : "#1e4e5c",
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
                          {isInsert ? (
                            <span className="chip chip-avail" style={{ background: "#e6f4ea", color: "#137333", border: "1px solid #ceead6" }}>
                              ✨ Insert (In Stock)
                            </span>
                          ) : (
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
                          )}
                        </td>
                        <td className="right">
                          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                            {isInsert ? (
                              <span style={{ color: "#1f6a4a", fontWeight: 700, fontSize: 12 }}>
                                ✓ Bypassed Shank (Avail: {eng.current_avail})
                              </span>
                            ) : (
                              <>
                                {eng.status === "PENDING_ENGRAVING" && canEngrave && (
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

                                {eng.status === "ENGRAVED" && canEngrave && (
                                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                                    <input
                                      type="text"
                                      className="input"
                                      placeholder="Rack / Bin Location"
                                      value={engravingLocations[eng.id] ?? eng.storage_loc ?? "VSPL store"}
                                      onChange={(e) =>
                                        setEngravingLocations((prev) => ({ ...prev, [eng.id]: e.target.value }))
                                      }
                                      style={{ width: 135, padding: "5px 8px", fontSize: 11 }}
                                      title="Enter permanent Tool Storage Location before inwarding to Tool Master"
                                    />
                                    <button
                                      onClick={() =>
                                        handleEngravingAction(
                                          eng.id,
                                          "commit_to_master",
                                          engravingLocations[eng.id] ?? eng.storage_loc ?? "VSPL store"
                                        )
                                      }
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
                                  </div>
                                )}

                                {eng.status === "ADDED_TO_MASTER" && (
                                  <span style={{ color: "#1f6a4a", fontWeight: 700, fontSize: 12 }}>
                                    ✓ In Stock (Avail: {eng.current_avail})
                                  </span>
                                )}
                              </>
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
              width: 860,
              maxWidth: "98%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "92vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#1e4e5c" }}>
                  📝 Raise Purchase Requisition (PR)
                </h2>
                <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 2 }}>
                  Single Supplier Requisition: Specify vendor quotation details and add multiple tool lines.
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {prDraftSavedAt && (
                  <span style={{ fontSize: 11, color: "#16a34a", fontWeight: 600 }}>
                    ● Auto-saved {prDraftSavedAt}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    savePRDraftManually();
                    setShowPRModal(false);
                  }}
                  style={{
                    background: "#f1f5f9",
                    border: "1px solid #cbd5e1",
                    borderRadius: 4,
                    padding: "4px 10px",
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#334155",
                    cursor: "pointer",
                  }}
                  title="Save current progress and close modal"
                >
                  💾 Save Draft &amp; Close
                </button>
                <button
                  onClick={() => setShowPRModal(false)}
                  style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
                >
                  ✕
                </button>
              </div>
            </div>

            {prDraftRestoredAt && (
              <div
                style={{
                  background: "#fef3c7",
                  border: "1px solid #fde68a",
                  borderRadius: 6,
                  padding: "10px 14px",
                  marginBottom: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: 12,
                  color: "#92400e",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 16 }}>💾</span>
                  <span>
                    <strong>Unsaved PR Draft Restored:</strong> Recovered your previous form progress from{" "}
                    {new Date(prDraftRestoredAt).toLocaleTimeString()} ({prLines.filter((l) => l.tool_id).length} tool item(s) for vendor &ldquo;{prVendorName || "Unnamed"}&rdquo;).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={discardPRDraft}
                  style={{
                    background: "#fff",
                    border: "1px solid #f59e0b",
                    borderRadius: 4,
                    padding: "3px 8px",
                    color: "#dc2626",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Discard Draft
                </button>
              </div>
            )}

            <div
              style={{
                background: "#e8f0fe",
                border: "1px solid #c2d7fa",
                borderRadius: 6,
                padding: "10px 14px",
                fontSize: 12,
                color: "#174ea6",
                marginBottom: 16,
                lineHeight: 1.45,
              }}
            >
              <strong>Supplier Rule &amp; Approval Flow:</strong> A single PR is raised for <strong>one Supplier / Vendor</strong> (e.g. CERATIZET, Widia, Aayudh). For that vendor, you can add <strong>multiple tool lines</strong> from their quotation. If you need tools from different vendors, raise separate PRs per vendor. Requisitions route to <strong>Plant Head</strong> for authorization, then <strong>Accounts</strong> converts them to a PO.
              <div style={{ marginTop: 6, fontWeight: 700, color: "#1e40af" }}>
                💡 Important: Saving as Draft stores progress in your current browser. You must click &ldquo;🚀 Submit to Plant Head for Approval&rdquo; at the bottom for the requisition to be visible to Plant Head, Accounts &amp; CEO.
              </div>
            </div>

            <form onSubmit={handleRaisePR}>
              {/* SECTION 1: Supplier & Quotation Details */}
              <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 6, padding: 14, marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#1e4e5c", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>
                  1. Supplier / Vendor &amp; Quotation Details
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Supplier / Vendor Name *
                    </label>
                    <input
                      list="known-pr-vendors"
                      className="input"
                      placeholder="e.g. CERATIZET, Widia, Kennametal..."
                      value={prVendorName}
                      onChange={(e) => setPrVendorName(e.target.value)}
                      required
                      style={{ fontWeight: 600 }}
                    />
                    <datalist id="known-pr-vendors">
                      {knownVendors.map((v) => (
                        <option key={v} value={v} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Quotation Number
                    </label>
                    <input
                      type="text"
                      className="input"
                      placeholder="e.g. QT-2026-094"
                      value={prQuotationNo}
                      onChange={(e) => setPrQuotationNo(e.target.value)}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                      Quotation Date
                    </label>
                    <input
                      type="date"
                      className="input"
                      value={prQuotationDate}
                      onChange={(e) => setPrQuotationDate(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.4fr", gap: 12 }}>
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
              </div>

              {/* SECTION 2: Tool Line Items for this Supplier */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, flexWrap: "wrap", gap: 8 }}>
                  <label style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", margin: 0 }}>
                    📦 Tool Line Items for this Supplier ({prLines.length})
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => addPRLine(false)}
                      style={{
                        background: "#f0fdf4",
                        color: "#166534",
                        border: "1px solid #bbf7d0",
                        borderRadius: 4,
                        padding: "5px 12px",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                      title="Add a tool that already exists in TMS Tool Master"
                    >
                      📦 + Add Master Tool
                    </button>
                    <button
                      type="button"
                      onClick={() => addPRLine(true)}
                      style={{
                        background: "#eff6ff",
                        color: "#1d4ed8",
                        border: "1px solid #bfdbfe",
                        borderRadius: 4,
                        padding: "5px 12px",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                      title="Add a brand-new tool not yet in Tool Master"
                    >
                      ✨ + Add New Tool (Not in Master)
                    </button>
                  </div>
                </div>

                <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, overflow: "hidden" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1", textAlign: "left", color: "#475569" }}>
                        <th style={{ padding: "8px 10px", width: "4%" }}>#</th>
                        <th style={{ padding: "8px 10px", width: "36%" }}>Tool Identification &amp; Technical Specs *</th>
                        <th style={{ padding: "8px 10px", width: "10%" }}>Req Qty *</th>
                        <th style={{ padding: "8px 10px", width: "15%" }}>List Price (₹) *</th>
                        <th style={{ padding: "8px 10px", width: "13%" }}>Disc % / Net</th>
                        <th style={{ padding: "8px 10px", width: "15%", textAlign: "right" }}>Subtotal (₹)</th>
                        <th style={{ padding: "8px 10px", width: "7%", textAlign: "center" }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {prLines.map((line, idx) => {
                        const rawListP = Number(line.list_price || line.unit_price || 0);
                        const discPct = Number(line.discount_pct || 0);
                        const netUnitP = Number(line.discounted_price ?? (rawListP * (1 - discPct / 100)));
                        const lineSubtotal = (Number(line.qty) || 0) * netUnitP;
                        const matchedTool = masterToolOptions.find(
                          (m) => m.tool_id.toLowerCase() === line.tool_id.toLowerCase()
                        );
                        return (
                          <tr key={line.lineId} style={{ borderBottom: "1px solid #f1f5f9", background: line.is_new_tool ? "#f0fdfa" : idx % 2 === 1 ? "#fafafa" : "#ffffff" }}>
                            <td style={{ padding: "8px 10px", color: "var(--ink-soft)", fontWeight: 700, verticalAlign: "top" }}>
                              {idx + 1}
                            </td>
                            <td style={{ padding: "8px 10px", verticalAlign: "top" }}>
                              {line.is_new_tool ? (
                                <div>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                    <span style={{ background: "#dbeafe", color: "#1e40af", border: "1px solid #bfdbfe", padding: "1px 6px", borderRadius: 4, fontSize: 10, fontWeight: 800 }}>
                                      ✨ NEW TOOL (Will be registered in Master)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => updatePRLine(idx, "is_new_tool", false)}
                                      style={{ background: "none", border: "none", color: "#64748b", textDecoration: "underline", fontSize: 10, cursor: "pointer", padding: 0 }}
                                    >
                                      Switch to Master Tool
                                    </button>
                                  </div>

                                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: 6, marginBottom: 6 }}>
                                    <input
                                      type="text"
                                      className="input"
                                      placeholder="New Tool ID (e.g. DRL-CARB-12)"
                                      value={line.tool_id}
                                      onChange={(e) => updatePRLine(idx, "tool_id", e.target.value)}
                                      style={{ padding: "5px 8px", fontSize: 12, fontWeight: 700 }}
                                      required
                                    />
                                    <input
                                      type="text"
                                      className="input"
                                      placeholder="Tool Name & Tech Specs (e.g. Solid Carbide End Mill 12mm)"
                                      value={line.tool_name}
                                      onChange={(e) => updatePRLine(idx, "tool_name", e.target.value)}
                                      style={{ padding: "5px 8px", fontSize: 12 }}
                                      required
                                    />
                                  </div>

                                  <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 6 }}>
                                    <select
                                      className="input"
                                      value={line.tool_type || "Solid Carbide"}
                                      onChange={(e) => updatePRLine(idx, "tool_type", e.target.value)}
                                      style={{ padding: "4px 6px", fontSize: 11 }}
                                    >
                                      <option value="Solid Carbide">Solid Carbide</option>
                                      <option value="Insert">Insert</option>
                                      <option value="Holder">Holder</option>
                                      <option value="Drill">Drill</option>
                                      <option value="End Mill">End Mill</option>
                                      <option value="Reamer">Reamer</option>
                                      <option value="Tap">Tap</option>
                                      <option value="Boring Bar">Boring Bar</option>
                                      <option value="Other">Other</option>
                                    </select>

                                    <input
                                      type="text"
                                      className="input"
                                      placeholder="Brand / Make (e.g. Kennametal)"
                                      value={line.brand || ""}
                                      onChange={(e) => updatePRLine(idx, "brand", e.target.value)}
                                      style={{ padding: "4px 6px", fontSize: 11 }}
                                    />

                                    <select
                                      className="input"
                                      value={line.category || "B"}
                                      onChange={(e) => updatePRLine(idx, "category", e.target.value)}
                                      style={{ padding: "4px 6px", fontSize: 11, fontWeight: 600 }}
                                    >
                                      <option value="A">🔴 Cat A (High)</option>
                                      <option value="B">🟡 Cat B (Med)</option>
                                      <option value="C">🔵 Cat C (Rare)</option>
                                    </select>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                                    <span style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #e2e8f0", padding: "1px 6px", borderRadius: 4, fontSize: 10, fontWeight: 700 }}>
                                      📦 MASTER CATALOG TOOL
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updatePRLine(idx, "is_new_tool", true);
                                        if (!line.tool_name && line.tool_id) updatePRLine(idx, "tool_name", line.tool_id);
                                      }}
                                      style={{ background: "none", border: "none", color: "#2563eb", textDecoration: "underline", fontSize: 10, cursor: "pointer", padding: 0 }}
                                    >
                                      Not in master? Switch to New Tool
                                    </button>
                                  </div>

                                  <input
                                    list={`pr-tool-datalist-${idx}`}
                                    className="input"
                                    placeholder="Type or select Tool ID (e.g. DRILL-001)"
                                    value={line.tool_id}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const matched = masterToolOptions.find(
                                        (m) => m.tool_id.toLowerCase() === val.toLowerCase()
                                      );
                                      updatePRLine(idx, "tool_id", val);
                                      if (matched) {
                                        updatePRLine(idx, "tool_name", matched.name);
                                        if (matched.category) updatePRLine(idx, "category", matched.category);
                                        if (matched.type) updatePRLine(idx, "tool_type", matched.type);
                                        if (matched.brand) updatePRLine(idx, "brand", matched.brand);
                                        if (!line.list_price && !line.unit_price && matched.default_price) {
                                          updatePRLineCommercials(idx, { list_price: matched.default_price });
                                        }
                                        if (!prVendorName && matched.default_vendor) {
                                          setPrVendorName(matched.default_vendor);
                                        }
                                      }
                                    }}
                                    style={{ padding: "6px 8px", fontSize: 12, fontWeight: 600 }}
                                    required
                                  />
                                  <datalist id={`pr-tool-datalist-${idx}`}>
                                    {masterToolOptions.map((t) => (
                                      <option key={t.tool_id} value={t.tool_id}>
                                        {t.name} ({t.type}) {t.default_price ? `· ₹${t.default_price}` : ""} {t.default_vendor ? `· ${t.default_vendor}` : ""} {t.category ? `· [Cat ${t.category}]` : ""}
                                      </option>
                                    ))}
                                  </datalist>

                                  {matchedTool ? (
                                    <div style={{ fontSize: 11, color: "#475569", marginTop: 4, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                      <span style={{ color: "#1e4e5c", fontWeight: 600 }}>{matchedTool.name}</span>
                                      {matchedTool.category && (
                                        <span style={{
                                          fontSize: 9,
                                          fontWeight: 700,
                                          padding: "1px 5px",
                                          borderRadius: 4,
                                          background: matchedTool.category === "A" ? "#fee2e2" : matchedTool.category === "B" ? "#fef3c7" : "#e0f2fe",
                                          color: matchedTool.category === "A" ? "#991b1b" : matchedTool.category === "B" ? "#92400e" : "#075985",
                                        }}>
                                          Cat {matchedTool.category}
                                        </span>
                                      )}
                                      <span style={{ color: "#166534" }}>Store Avail: {matchedTool.current_avail}</span>
                                      <span style={{ color: "var(--ink-soft)" }}>Bin: {matchedTool.storage_location || "Store"}</span>
                                    </div>
                                  ) : line.tool_id.trim() ? (
                                    <div style={{ fontSize: 11, color: "#b45309", marginTop: 4, background: "#fffbeb", padding: "4px 8px", borderRadius: 4, border: "1px solid #fde68a", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                      <span>⚠️ <strong>{line.tool_id}</strong> is not in Master catalog</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          updatePRLine(idx, "is_new_tool", true);
                                          if (!line.tool_name) updatePRLine(idx, "tool_name", line.tool_id);
                                        }}
                                        style={{ color: "#1d4ed8", fontWeight: 700, textDecoration: "underline", background: "none", border: "none", cursor: "pointer", fontSize: 11 }}
                                      >
                                        Click to add as New Tool ✨
                                      </button>
                                    </div>
                                  ) : null}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: "8px 10px", verticalAlign: "top" }}>
                              <input
                                type="number"
                                min="1"
                                className="input"
                                value={line.qty}
                                onChange={(e) => updatePRLine(idx, "qty", parseInt(e.target.value, 10) || 1)}
                                style={{ padding: "6px 8px", fontSize: 12 }}
                                required
                              />
                            </td>
                            <td style={{ padding: "8px 10px", verticalAlign: "top" }}>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                className="input"
                                placeholder="0.00"
                                value={line.list_price || line.unit_price || ""}
                                onChange={(e) => updatePRLineCommercials(idx, { list_price: parseFloat(e.target.value) || 0 })}
                                style={{ padding: "6px 8px", fontSize: 12 }}
                                required
                              />
                            </td>
                            <td style={{ padding: "8px 10px", verticalAlign: "top" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  max="100"
                                  className="input"
                                  placeholder="0"
                                  value={line.discount_pct || ""}
                                  onChange={(e) => updatePRLineCommercials(idx, { discount_pct: parseFloat(e.target.value) || 0 })}
                                  style={{ padding: "6px 4px", fontSize: 11, width: 52 }}
                                />
                                <span style={{ fontSize: 11, color: "#64748b" }}>%</span>
                              </div>
                              <div style={{ fontSize: 10, color: "#0f766e", fontWeight: 600, marginTop: 3 }}>
                                Net: ₹{netUnitP.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </div>
                            </td>
                            <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#0f766e", verticalAlign: "top" }}>
                              ₹{lineSubtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td style={{ padding: "8px 10px", textAlign: "center", verticalAlign: "top" }}>
                              <button
                                type="button"
                                disabled={prLines.length <= 1}
                                onClick={() => removePRLine(idx)}
                                style={{
                                  background: "none",
                                  border: "none",
                                  color: prLines.length <= 1 ? "#cbd5e1" : "#ef4444",
                                  cursor: prLines.length <= 1 ? "not-allowed" : "pointer",
                                  fontWeight: 700,
                                  fontSize: 14,
                                }}
                                title={prLines.length <= 1 ? "Cannot remove last line" : "Remove line"}
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Grand Total Estimated Requisition Value Card */}
                {(() => {
                  const prGross = prLines.reduce((sum, l) => sum + (Number(l.qty) || 0) * Number(l.list_price || l.unit_price || 0), 0);
                  const prNet = prLines.reduce((sum, l) => sum + (Number(l.qty) || 0) * Number(l.discounted_price ?? l.unit_price ?? 0), 0);
                  const prDisc = Math.max(0, prGross - prNet);
                  return (
                    <div
                      style={{
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        borderRadius: 6,
                        padding: "10px 16px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 8,
                        marginTop: 10,
                      }}
                    >
                      <div style={{ fontSize: 12, color: "#166534" }}>
                        Total Lines: <strong>{prLines.length}</strong> | Total Qty:{" "}
                        <strong>{prLines.reduce((sum, l) => sum + (Number(l.qty) || 0), 0)}</strong> pcs
                        {prDisc > 0 && (
                          <span style={{ marginLeft: 10, color: "#15803d" }}>
                            (Gross: ₹{prGross.toLocaleString("en-IN", { minimumFractionDigits: 2 })} · Saved: -₹{prDisc.toLocaleString("en-IN", { minimumFractionDigits: 2 })})
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: "#0f766e" }}>
                        Grand Total Estimated Value: ₹{prNet.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* SECTION 3: Detailed Technical Specifications & Notes */}
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Detailed Description &amp; Technical Specifications
                </label>
                <textarea
                  className="input"
                  rows={3}
                  placeholder="Specify insert geometry, coating grade, machining parameters, tolerance criteria, or wear urgency details..."
                  value={prDescription}
                  onChange={(e) => setPrDescription(e.target.value)}
                  style={{ width: "100%", padding: 8, fontSize: 12, resize: "vertical" }}
                />
              </div>

              {/* SECTION 4: Quotation & Drawing Attachments */}
              <div style={{ marginBottom: 18, background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: 6, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, margin: 0, color: "#1e4e5c", display: "block" }}>
                      📎 Attach Quotations / Drawings (PDF, Images, Docs)
                    </label>
                    <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                      Attached files are preserved and visible to Plant Head, Accounts &amp; CEO throughout authorization.
                    </div>
                  </div>
                  <label
                    style={{
                      background: "#1e4e5c",
                      color: "#fff",
                      padding: "5px 12px",
                      borderRadius: 4,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: isUploadingPRAttachment ? "not-allowed" : "pointer",
                      display: "inline-block",
                    }}
                  >
                    {isUploadingPRAttachment ? "Uploading..." : "+ Choose Files"}
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                      style={{ display: "none" }}
                      disabled={isUploadingPRAttachment}
                      onChange={(e) =>
                        handleFileUpload(
                          e,
                          "PR",
                          (att) => setPrAttachments((prev) => [...prev, att]),
                          setIsUploadingPRAttachment
                        )
                      }
                    />
                  </label>
                </div>

                {prAttachments.length === 0 ? (
                  <div style={{ fontSize: 11, color: "var(--ink-soft)", fontStyle: "italic" }}>
                    No files attached yet. Attach vendor quotation PDF or technical drawing if available.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {prAttachments.map((att, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          background: "#ffffff",
                          border: "1px solid #e2e8f0",
                          borderRadius: 4,
                          padding: "6px 10px",
                          fontSize: 12,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 6, overflow: "hidden" }}>
                          <span>📄</span>
                          <span style={{ fontWeight: 600, color: "#0f172a" }}>{att.name}</span>
                          {att.size && (
                            <span style={{ fontSize: 11, color: "#64748b" }}>
                              ({Math.round(att.size / 1024)} KB)
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setPrAttachments((prev) => prev.filter((_, i) => i !== idx))}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#ef4444",
                            cursor: "pointer",
                            fontWeight: 700,
                            fontSize: 13,
                          }}
                          title="Remove file"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    type="button"
                    onClick={savePRDraftManually}
                    style={{
                      background: "#ffffff",
                      border: "1px solid #cbd5e1",
                      borderRadius: 6,
                      padding: "8px 14px",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      color: "#1e293b",
                    }}
                  >
                    💾 Save as Draft
                  </button>
                  {prDraftSavedAt && (
                    <span style={{ fontSize: 11, color: "#16a34a" }}>
                      ✓ Saved {prDraftSavedAt}
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", gap: 10 }}>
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
              width: 900,
              maxWidth: "96%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "92vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#61407e" }}>
                  {revisingPo ? `🔄 Revise Rejected Purchase Order (${revisingPo.po_no})` : "🏷️ Accounts: Generate Purchase Order (PO)"}
                </h2>
                <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 2 }}>
                  {revisingPo ? "Update pricing, quantities, or terms according to CEO feedback and re-submit for approval." : "Create single or multi-line POs with attached vendor quotations for CEO & MD authorization."}
                </div>
              </div>
              <button
                onClick={() => {
                  setShowPOModal(false);
                  setRevisingPo(null);
                }}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            {revisingPo && (
              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: 6,
                  padding: "10px 14px",
                  fontSize: 12,
                  color: "#991b1b",
                  marginBottom: 16,
                  lineHeight: 1.45,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 2 }}>
                  ⚠️ CEO &amp; MD Rejection Feedback:
                </div>
                <div>{revisingPo.ceo_remarks || "Please review pricing or terms and revise accordingly."}</div>
              </div>
            )}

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
              <strong>Approval Chain:</strong> Once {revisingPo ? "revised" : "created"} by Accounts, this PO routes directly to the <strong>CEO &amp; MD</strong> for final financial authorization before the order can be placed with the vendor.
            </div>

            <form onSubmit={handlePlacePO}>
              {/* Vendor & Terms Information */}
              <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1.5fr 1.2fr", gap: 12, marginBottom: 14 }}>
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
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Vendor Code</label>
                  <input
                    className="input"
                    placeholder="e.g. VEND-001"
                    value={poVendorCode}
                    onChange={(e) => setPoVendorCode(e.target.value)}
                  />
                </div>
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

              {/* Commercial & Technical Notes */}
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Commercial Notes &amp; Specifications (Optional)
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Rate negotiated as per Nov 2026 contract; 30 days payment credit terms"
                  value={poDescription}
                  onChange={(e) => setPoDescription(e.target.value)}
                />
              </div>

              {/* Quotation & Spec Attachments */}
              <div style={{ marginBottom: 18, background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: 6, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#61407e" }}>
                      📎 Attach Vendor Quotation / Proforma / Spec Sheet
                    </span>
                    <span style={{ fontSize: 11, color: "var(--ink-soft)", marginLeft: 6 }}>
                      (Visible to CEO &amp; MD during approval)
                    </span>
                  </div>
                  <label
                    style={{
                      background: "#61407e",
                      color: "#fff",
                      padding: "4px 10px",
                      borderRadius: 4,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: isUploadingPOAttachment ? "not-allowed" : "pointer",
                      display: "inline-block",
                    }}
                  >
                    {isUploadingPOAttachment ? "Uploading..." : "+ Attach Quotation"}
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                      style={{ display: "none" }}
                      disabled={isUploadingPOAttachment}
                      onChange={(e) =>
                        handleFileUpload(
                          e,
                          "PO",
                          (att) => setPoAttachments((prev) => [...prev, att]),
                          setIsUploadingPOAttachment
                        )
                      }
                    />
                  </label>
                </div>

                {poAttachments.length === 0 ? (
                  <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                    No quotation files attached. Upload vendor quotation PDFs or negotiated pricing documents so CEO/MD can review them.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {poAttachments.map((att, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          background: "#ffffff",
                          border: "1px solid #e2e8f0",
                          borderRadius: 4,
                          padding: "6px 10px",
                          fontSize: 12,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span>📄</span>
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            style={{ fontWeight: 600, color: "#0f766e", textDecoration: "underline" }}
                          >
                            {att.name}
                          </a>
                          {att.size && (
                            <span style={{ fontSize: 11, color: "#64748b" }}>
                              ({Math.round(att.size / 1024)} KB)
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setPoAttachments((prev) => prev.filter((_, i) => i !== idx))}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#ef4444",
                            cursor: "pointer",
                            fontWeight: 700,
                            fontSize: 13,
                          }}
                          title="Remove file"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* PO Line Items Section */}
              <div style={{ marginBottom: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                  <label style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", margin: 0 }}>
                    📦 Purchase Order Line Items ({poLines.length})
                  </label>
                  <button
                    type="button"
                    onClick={addPOLine}
                    style={{
                      background: "#f3e8ff",
                      color: "#61407e",
                      border: "1px solid #d8b4fe",
                      borderRadius: 4,
                      padding: "4px 10px",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    + Add Another Tool Line
                  </button>
                </div>

                {/* GST & Tax Configuration Bar */}
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    borderRadius: 6,
                    padding: "10px 14px",
                    marginBottom: 12,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>🏛️ Tax / GST Structure:</span>
                    <select
                      className="select"
                      value={poTaxType}
                      onChange={(e) => setPoTaxType(e.target.value as any)}
                      style={{ padding: "5px 10px", fontSize: 12, fontWeight: 700, borderColor: "#61407e", color: "#61407e" }}
                    >
                      <option value="INTRA_CGST_SGST">Intra-State: CGST (9%) + SGST (9%) = 18% GST</option>
                      <option value="INTER_IGST">Inter-State: IGST (18% Integrated GST)</option>
                      <option value="EXEMPT">Exempted / Zero Tax (0% GST)</option>
                    </select>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>GST Rate:</span>
                      <select
                        className="select"
                        value={poGstRate}
                        onChange={(e) => setPoGstRate(Number(e.target.value))}
                        disabled={poTaxType === "EXEMPT"}
                        style={{ padding: "5px 8px", fontSize: 12, fontWeight: 600, width: 85 }}
                      >
                        <option value={18}>18%</option>
                        <option value={12}>12%</option>
                        <option value={28}>28%</option>
                        <option value={5}>5%</option>
                        <option value={0}>0%</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: "#475569", background: "#f1f5f9", padding: "4px 8px", borderRadius: 4 }}>
                    {poTaxType === "INTRA_CGST_SGST" && `Intra-State: CGST ${(poGstRate / 2).toFixed(1)}% + SGST ${(poGstRate / 2).toFixed(1)}%`}
                    {poTaxType === "INTER_IGST" && `Inter-State: IGST ${poGstRate}%`}
                    {poTaxType === "EXEMPT" && "Exempted / Nil Tax"}
                  </div>
                </div>

                <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, overflow: "hidden" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1", textAlign: "left", color: "#475569" }}>
                        <th style={{ padding: "8px 8px", width: "3%" }}>#</th>
                        <th style={{ padding: "8px 8px", width: "26%" }}>Master Tool ID &amp; Specs *</th>
                        <th style={{ padding: "8px 8px", width: "15%" }}>Qty &amp; UOM *</th>
                        <th style={{ padding: "8px 8px", width: "14%" }}>List Price (₹) *</th>
                        <th style={{ padding: "8px 8px", width: "13%" }}>Disc % / Net Price</th>
                        <th style={{ padding: "8px 8px", width: "13%" }}>Rated Life</th>
                        <th style={{ padding: "8px 8px", width: "13%", textAlign: "right" }}>Taxable Total (₹)</th>
                        <th style={{ padding: "8px 6px", width: "3%", textAlign: "center" }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {poLines.map((line, idx) => {
                        const rawListP = Number(line.list_price || line.unit_price || 0);
                        const discPct = Number(line.discount_pct || 0);
                        const discPrice = Number(line.discounted_price || (rawListP * (1 - discPct / 100)) || rawListP);
                        const taxableLineTotal = Number(line.taxable_amount || (Number(line.qty) * discPrice) || 0);
                        const totalSaved = Math.max(0, (Number(line.qty) * rawListP) - taxableLineTotal);

                        return (
                          <tr key={line.lineId} style={{ borderBottom: "1px solid #f1f5f9", background: idx % 2 === 1 ? "#fafafa" : "#ffffff" }}>
                            <td style={{ padding: "8px 8px", color: "var(--ink-soft)", fontWeight: 700 }}>
                              {idx + 1}
                            </td>
                            <td style={{ padding: "8px 8px" }}>
                              <input
                                list={`tool-list-${idx}`}
                                className="input"
                                placeholder="Type Tool ID (e.g. DRILL-001)"
                                value={line.tool_id}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const matched = masterToolOptions.find((m) => m.tool_id.toLowerCase() === val.toLowerCase());
                                  updatePOLine(idx, "tool_id", val);
                                  if (matched) {
                                    updatePOLine(idx, "tool_name", matched.name);
                                    if (!line.list_price && matched.default_price) {
                                      updatePOLineCommercials(idx, { list_price: matched.default_price });
                                    }
                                    if (!line.vendor_rated_life && matched.expected_life) {
                                      updatePOLine(idx, "vendor_rated_life", matched.expected_life);
                                    }
                                  }
                                }}
                                style={{ padding: "6px 8px", fontSize: 12, fontWeight: 600 }}
                                required
                              />
                              <datalist id={`tool-list-${idx}`}>
                                {masterToolOptions.map((t) => (
                                  <option key={t.tool_id} value={t.tool_id}>
                                    {t.name} ({t.type})
                                  </option>
                                ))}
                              </datalist>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3, flexWrap: "wrap" }}>
                                {line.is_new_tool && (
                                  <span style={{ background: "#dbeafe", color: "#1e40af", border: "1px solid #bfdbfe", padding: "1px 5px", borderRadius: 4, fontSize: 9, fontWeight: 800 }}>
                                    ✨ NEW TOOL
                                  </span>
                                )}
                                {line.category && (
                                  <span style={{
                                    fontSize: 9,
                                    fontWeight: 700,
                                    padding: "1px 5px",
                                    borderRadius: 4,
                                    background: line.category === "A" ? "#fee2e2" : line.category === "B" ? "#fef3c7" : "#e0f2fe",
                                    color: line.category === "A" ? "#991b1b" : line.category === "B" ? "#92400e" : "#075985",
                                  }}>
                                    Cat {line.category}
                                  </span>
                                )}
                                {line.pr_no && (
                                  <div style={{ fontSize: 10, color: "#61407e" }}>
                                    Linked PR: <strong>{line.pr_no}</strong>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: "8px 8px" }}>
                              <div style={{ display: "flex", gap: 4 }}>
                                <input
                                  type="number"
                                  min="1"
                                  className="input"
                                  value={line.qty}
                                  onChange={(e) => updatePOLineCommercials(idx, { qty: parseInt(e.target.value, 10) || 1 })}
                                  style={{ padding: "6px 6px", fontSize: 12, width: 55 }}
                                  required
                                />
                                <select
                                  className="select"
                                  value={line.uom || "PCS"}
                                  onChange={(e) => updatePOLine(idx, "uom", e.target.value)}
                                  style={{ padding: "6px 4px", fontSize: 11, width: 65, fontWeight: 600 }}
                                >
                                  <option value="PCS">PCS</option>
                                  <option value="NOS">NOS</option>
                                  <option value="SET">SET</option>
                                  <option value="MTR">MTR</option>
                                  <option value="PKT">PKT</option>
                                  <option value="ROLL">ROLL</option>
                                  <option value="KG">KG</option>
                                </select>
                              </div>
                            </td>
                            <td style={{ padding: "8px 8px" }}>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                className="input"
                                value={line.list_price || line.unit_price || ""}
                                onChange={(e) => updatePOLineCommercials(idx, { list_price: parseFloat(e.target.value) || 0 })}
                                placeholder="0.00"
                                style={{ padding: "6px 8px", fontSize: 12, fontWeight: 600 }}
                                required
                              />
                            </td>
                            <td style={{ padding: "8px 8px" }}>
                              <div style={{ fontSize: 11, fontWeight: 700, color: discPct > 0 ? "#16a34a" : "#64748b" }}>
                                {discPct > 0 ? `-${discPct}% (From PR)` : "0% (From PR)"}
                              </div>
                              <div style={{ fontSize: 11, color: "#0f766e", fontWeight: 700, marginTop: 2 }}>
                                Net: ₹{discPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </div>
                            </td>
                            <td style={{ padding: "8px 8px" }}>
                              <div style={{ display: "flex", gap: 3 }}>
                                <input
                                  type="number"
                                  step="0.1"
                                  className="input"
                                  value={line.vendor_rated_life}
                                  onChange={(e) => updatePOLine(idx, "vendor_rated_life", parseFloat(e.target.value) || 0)}
                                  style={{ padding: "6px 6px", fontSize: 11, width: 50 }}
                                />
                                <select
                                  className="select"
                                  value={line.life_uom || "Meters"}
                                  onChange={(e) => updatePOLine(idx, "life_uom", e.target.value)}
                                  style={{ padding: "6px 2px", fontSize: 10 }}
                                >
                                  <option value="Meters">M</option>
                                  <option value="Pieces">Pcs</option>
                                  <option value="Holes">Holes</option>
                                  <option value="Hours">Hrs</option>
                                </select>
                              </div>
                            </td>
                            <td style={{ padding: "8px 8px", textAlign: "right", fontWeight: 700, color: "#0f766e" }}>
                              ₹{taxableLineTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              {totalSaved > 0 && (
                                <div style={{ fontSize: 9, color: "#16a34a", fontWeight: 600 }}>
                                  Saved ₹{totalSaved.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: "8px 6px", textAlign: "center" }}>
                              <button
                                type="button"
                                disabled={poLines.length <= 1}
                                onClick={() => removePOLine(idx)}
                                style={{
                                  background: "none",
                                  border: "none",
                                  color: poLines.length <= 1 ? "#cbd5e1" : "#ef4444",
                                  cursor: poLines.length <= 1 ? "not-allowed" : "pointer",
                                  fontWeight: 700,
                                  fontSize: 14,
                                }}
                                title={poLines.length <= 1 ? "Cannot remove last line" : "Remove line"}
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Grand Total & GST Breakdown Bar */}
                {(() => {
                  const grossList = poLines.reduce(
                    (s, l) => s + (Number(l.qty) || 0) * (Number(l.list_price || l.unit_price) || 0),
                    0
                  );
                  const taxableSubtotal = poLines.reduce(
                    (s, l) =>
                      s +
                      (Number(l.taxable_amount) ||
                        (Number(l.qty) || 0) * (Number(l.discounted_price || l.unit_price) || 0)),
                    0
                  );
                  const totalDiscount = Math.max(0, grossList - taxableSubtotal);

                  let cgst = 0;
                  let sgst = 0;
                  let igst = 0;
                  let taxTotal = 0;

                  if (poTaxType === "INTER_IGST") {
                    igst = Number(((taxableSubtotal * poGstRate) / 100).toFixed(2));
                    taxTotal = igst;
                  } else if (poTaxType === "EXEMPT" || poGstRate === 0) {
                    taxTotal = 0;
                  } else {
                    cgst = Number(((taxableSubtotal * (poGstRate / 2)) / 100).toFixed(2));
                    sgst = Number(((taxableSubtotal * (poGstRate / 2)) / 100).toFixed(2));
                    taxTotal = Number((cgst + sgst).toFixed(2));
                  }
                  const grandTotal = Number((taxableSubtotal + taxTotal).toFixed(2));

                  return (
                    <div
                      style={{
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        borderRadius: 6,
                        padding: "12px 16px",
                        marginTop: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                          gap: 10,
                          fontSize: 12,
                          borderBottom: "1px solid #dcfce7",
                          paddingBottom: 10,
                          marginBottom: 10,
                        }}
                      >
                        <div>
                          <span style={{ color: "#64748b" }}>Gross List Total:</span>
                          <div style={{ fontWeight: 700, color: "#1e293b", fontSize: 13 }}>
                            ₹{grossList.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                        <div>
                          <span style={{ color: "#64748b" }}>Total Discount (-):</span>
                          <div style={{ fontWeight: 700, color: totalDiscount > 0 ? "#16a34a" : "#64748b", fontSize: 13 }}>
                            -₹{totalDiscount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                        <div>
                          <span style={{ color: "#64748b" }}>Taxable Subtotal:</span>
                          <div style={{ fontWeight: 700, color: "#0f766e", fontSize: 13 }}>
                            ₹{taxableSubtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                        {poTaxType === "INTRA_CGST_SGST" ? (
                          <>
                            <div>
                              <span style={{ color: "#64748b" }}>CGST ({(poGstRate / 2).toFixed(1)}%):</span>
                              <div style={{ fontWeight: 700, color: "#61407e", fontSize: 13 }}>
                                +₹{cgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </div>
                            </div>
                            <div>
                              <span style={{ color: "#64748b" }}>SGST ({(poGstRate / 2).toFixed(1)}%):</span>
                              <div style={{ fontWeight: 700, color: "#61407e", fontSize: 13 }}>
                                +₹{sgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </div>
                            </div>
                          </>
                        ) : poTaxType === "INTER_IGST" ? (
                          <div>
                            <span style={{ color: "#64748b" }}>IGST ({poGstRate}%):</span>
                            <div style={{ fontWeight: 700, color: "#61407e", fontSize: 13 }}>
                              +₹{igst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span style={{ color: "#64748b" }}>GST:</span>
                            <div style={{ fontWeight: 700, color: "#64748b", fontSize: 13 }}>Exempt (0%)</div>
                          </div>
                        )}
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <div style={{ fontSize: 12, color: "#166534" }}>
                          Total Lines: <strong>{poLines.length}</strong> | Total Quantity:{" "}
                          <strong>{poLines.reduce((sum, l) => sum + (Number(l.qty) || 0), 0)}</strong> {poLines[0]?.uom || "pcs"}
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 800, color: "#0f766e" }}>
                          Grand Total Order Value (Incl. GST): ₹{grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Action Buttons */}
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
                    background: revisingPo ? "#b45309" : "#61407e",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "9px 24px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                    boxShadow: "0 2px 4px rgba(97,64,126,0.3)",
                  }}
                >
                  {loading ? "Processing..." : revisingPo ? `🚀 Resubmit Revised ${revisingPo.po_no} to CEO & MD` : "📦 Submit PO for CEO & MD Approval"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: PLANT HEAD PR REVIEW & APPROVAL ================= */}
      {showPRReviewModal && selectedPRForReview && (() => {
        const reviewItems = selectedPRForReview.items && selectedPRForReview.items.length > 0
          ? selectedPRForReview.items
          : [
              {
                tool_id: selectedPRForReview.tool_id,
                tool_name: selectedPRForReview.tool_name,
                qty: selectedPRForReview.qty,
                unit_price: selectedPRForReview.default_price || 0,
                total_price: (selectedPRForReview.qty || 1) * (selectedPRForReview.default_price || 0),
                notes: selectedPRForReview.description || selectedPRForReview.reason || "",
              }
            ];

        const reviewTotalValue = Number(
          selectedPRForReview.total_estimated_value ||
          reviewItems.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.unit_price) || 0), 0)
        );

        const reviewTotalQty = reviewItems.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);

        return (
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
                width: 780,
                maxWidth: "96%",
                boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
                maxHeight: "92vh",
                overflowY: "auto",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#1e4e5c" }}>
                    📋 Plant Head Review: {selectedPRForReview.pr_no}
                  </h2>
                  <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 2 }}>
                    Verify supplier quotation, tool requirements, and estimated commercial value before authorizing.
                  </div>
                </div>
                <button
                  onClick={() => setShowPRReviewModal(false)}
                  style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
                >
                  ✕
                </button>
              </div>

              {/* Supplier & Header Overview */}
              <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 6, padding: 14, marginBottom: 16 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1.2fr 1.4fr", gap: 10, fontSize: 13 }}>
                  <div>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Supplier / Vendor: </span>
                    <strong style={{ color: "#0f172a" }}>
                      {selectedPRForReview.vendor_name || selectedPRForReview.default_vendor || "General Tooling"}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Quotation #: </span>
                    <strong>{selectedPRForReview.quotation_no || "N/A"}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Quotation Date: </span>
                    <span>
                      {selectedPRForReview.quotation_date
                        ? new Date(selectedPRForReview.quotation_date).toLocaleDateString()
                        : "N/A"}
                    </span>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1.2fr 1.4fr", gap: 10, fontSize: 13, marginTop: 10, borderTop: "1px solid #e2e8f0", paddingTop: 8 }}>
                  <div>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Raised By: </span>
                    <span>{selectedPRForReview.requested_by}</span>
                  </div>
                  <div>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Required Date: </span>
                    <span>{selectedPRForReview.required_date || "Earliest"}</span>
                  </div>
                  <div>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Priority: </span>
                    <span
                      className={`chip ${
                        selectedPRForReview.priority === "Urgent"
                          ? "chip-wscrap"
                          : selectedPRForReview.priority === "High"
                          ? "chip-wregr"
                          : "chip-scrap"
                      }`}
                    >
                      {selectedPRForReview.priority}
                    </span>
                  </div>
                </div>

                {selectedPRForReview.reason && (
                  <div style={{ marginTop: 10, fontSize: 13, borderTop: "1px solid #e2e8f0", paddingTop: 8 }}>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>Reason / Line: </span>
                    <span style={{ color: "#0f172a" }}>{selectedPRForReview.reason}</span>
                  </div>
                )}
              </div>

              {/* Tool Line Items Table */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 6 }}>
                  📦 Tool Requisition Lines ({reviewItems.length})
                </div>
                <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, overflow: "hidden" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1", textAlign: "left", color: "#475569" }}>
                        <th style={{ padding: "8px 10px", width: "5%" }}>#</th>
                        <th style={{ padding: "8px 10px" }}>Master Tool ID &amp; Specs</th>
                        <th style={{ padding: "8px 10px", width: "14%", textAlign: "center" }}>Req Qty</th>
                        <th style={{ padding: "8px 10px", width: "20%", textAlign: "right" }}>Pricing / Unit (₹)</th>
                        <th style={{ padding: "8px 10px", width: "20%", textAlign: "right" }}>Subtotal (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reviewItems.map((line, idx) => (
                        <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9", background: idx % 2 === 1 ? "#fafafa" : "#ffffff" }}>
                          <td style={{ padding: "8px 10px", color: "var(--ink-soft)" }}>{idx + 1}</td>
                          <td style={{ padding: "8px 10px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <strong style={{ color: "#1e4e5c" }}>{line.tool_id}</strong>
                              {line.is_new_tool && (
                                <span style={{ background: "#dbeafe", color: "#1e40af", border: "1px solid #bfdbfe", padding: "1px 6px", borderRadius: 4, fontSize: 10, fontWeight: 800 }}>
                                  ✨ NEW TOOL
                                </span>
                              )}
                              {line.category && (
                                <span style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: "1px 5px",
                                  borderRadius: 4,
                                  background: line.category === "A" ? "#fee2e2" : line.category === "B" ? "#fef3c7" : "#e0f2fe",
                                  color: line.category === "A" ? "#991b1b" : line.category === "B" ? "#92400e" : "#075985",
                                }}>
                                  Cat {line.category}
                                </span>
                              )}
                            </div>
                            {line.tool_name && (
                              <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>
                                {line.tool_name} {line.tool_type ? `· ${line.tool_type}` : ""} {line.brand || line.tool_brand ? `· ${line.brand || line.tool_brand}` : ""}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: 700 }}>{line.qty} pcs</td>
                          <td style={{ padding: "8px 10px", textAlign: "right" }}>
                            ₹{Number(line.unit_price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#0f766e" }}>
                            ₹{(Number(line.total_price) || Number(line.qty) * Number(line.unit_price)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Total Value Banner */}
                <div
                  style={{
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: 6,
                    padding: "10px 16px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: 10,
                  }}
                >
                  <div style={{ fontSize: 12, color: "#166534" }}>
                    Total Lines: <strong>{reviewItems.length}</strong> | Total Requisition Quantity:{" "}
                    <strong>{reviewTotalQty}</strong> pcs
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: "#0f766e" }}>
                    Total Estimated Requisition Value: ₹
                    {reviewTotalValue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* Detailed Description */}
              {selectedPRForReview.description && (
                <div style={{ marginBottom: 14, background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 6, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", marginBottom: 4 }}>
                    📝 Detailed Technical Specifications &amp; Notes
                  </div>
                  <div style={{ fontSize: 13, color: "#1e293b", whiteSpace: "pre-wrap" }}>
                    {selectedPRForReview.description}
                  </div>
                </div>
              )}

              {/* Attachments */}
              {selectedPRForReview.attachments && selectedPRForReview.attachments.length > 0 && (
                <div style={{ marginBottom: 16, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 6, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", marginBottom: 6 }}>
                    📎 Attached Quotations &amp; Technical Drawings ({selectedPRForReview.attachments.length})
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {selectedPRForReview.attachments.map((att) => {
                      const fileName = att.name || att.file_name || "Attachment";
                      const fileSize = att.size || att.file_size;
                      return (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => handleOpenAttachment(att)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "8px 12px",
                            background: "#ffffff",
                            border: "1px solid #cbd5e1",
                            borderRadius: 6,
                            color: "#047857",
                            fontWeight: 700,
                            fontSize: 12,
                            cursor: "pointer",
                            textAlign: "left",
                            width: "100%",
                          }}
                        >
                          <span style={{ fontSize: 16 }}>📄</span>
                          <span style={{ wordBreak: "break-all" }}>{fileName}</span>
                          {fileSize && <span style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>({Math.round(fileSize / 1024)} KB)</span>}
                          <span style={{ marginLeft: "auto", fontSize: 11, color: "#2563eb", fontWeight: 700, flexShrink: 0 }}>📊 Click to Open Table / Preview ➔</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Remarks Input */}
              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Plant Head Authorization Remarks
                </label>
                <textarea
                  className="input"
                  rows={2}
                  placeholder="Optional approval notes or mandatory rejection reason..."
                  value={plantHeadRemarks}
                  onChange={(e) => setPlantHeadRemarks(e.target.value)}
                  style={{ width: "100%", padding: 8, fontSize: 12 }}
                />
                <div style={{ fontSize: 11, color: "#b91c1c", marginTop: 4 }}>
                  ⚠️ Note: Rejecting a PR permanently cancels the entire requisition and all associated Purchase Orders. No resubmission will be permitted.
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowPRReviewModal(false)}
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
                  type="button"
                  disabled={loading}
                  onClick={() => handlePRAction(selectedPRForReview.id, "REJECT", plantHeadRemarks)}
                  style={{
                    background: "#dc2626",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "9px 18px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  ✕ Reject PR &amp; Cancel PO
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handlePRAction(selectedPRForReview.id, "APPROVE", plantHeadRemarks)}
                  style={{
                    background: "#16a34a",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "9px 22px",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                    boxShadow: "0 2px 4px rgba(22,163,74,0.3)",
                  }}
                >
                  {loading ? "Processing..." : "✓ Authorize PR (Plant Head)"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= MODAL: CEO & MD PO REVIEW & AUTHORIZATION ================= */}
      {showCEOReviewModal && selectedPOForCEO && (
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
              width: 820,
              maxWidth: "96%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "92vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#61407e" }}>
                  {selectedPOForCEO.status === "PENDING_CEO_APPROVAL" && canApprovePO
                    ? `👑 Executive Financial Authorization: ${selectedPOForCEO.po_no}`
                    : `📄 Purchase Order Details: ${selectedPOForCEO.po_no}`}
                </h2>
                <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 2 }}>
                  Full line-item pricing, discount breakdown, GST calculation, and vendor quotation attachments.
                </div>
              </div>
              <button
                onClick={() => setShowCEOReviewModal(false)}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            {/* Approval Status Banner */}
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 6,
                marginBottom: 12,
                fontSize: 12,
                fontWeight: 700,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                background:
                  selectedPOForCEO.status === "PENDING_CEO_APPROVAL"
                    ? "#fffbeb"
                    : ["REJECTED_BY_CEO", "CANCELLED"].includes(selectedPOForCEO.status)
                    ? "#fef2f2"
                    : "#f0fdf4",
                border:
                  selectedPOForCEO.status === "PENDING_CEO_APPROVAL"
                    ? "1px solid #fde68a"
                    : ["REJECTED_BY_CEO", "CANCELLED"].includes(selectedPOForCEO.status)
                    ? "1px solid #fecaca"
                    : "1px solid #bbf7d0",
                color:
                  selectedPOForCEO.status === "PENDING_CEO_APPROVAL"
                    ? "#92400e"
                    : ["REJECTED_BY_CEO", "CANCELLED"].includes(selectedPOForCEO.status)
                    ? "#991b1b"
                    : "#166534",
              }}
            >
              <span>
                {selectedPOForCEO.status === "PENDING_CEO_APPROVAL"
                  ? "⏳ Status: Pending CEO & MD Approval"
                  : selectedPOForCEO.status === "REJECTED_BY_CEO"
                  ? "❌ Status: Rejected by CEO"
                  : selectedPOForCEO.status === "CANCELLED"
                  ? "🚫 Status: Cancelled"
                  : `✅ Status: Approved (${selectedPOForCEO.status})`}
              </span>
              {selectedPOForCEO.ceo_approved_by && (
                <span>Authorized by: {selectedPOForCEO.ceo_approved_by}</span>
              )}
            </div>

            {/* PO Header Overview */}
            <div style={{ background: "#faf5ff", border: "1px solid #e9d5ff", borderRadius: 6, padding: 14, marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1.2fr 1.6fr", gap: 10, fontSize: 13 }}>
                <div>
                  <span style={{ color: "#6b21a8", fontWeight: 600 }}>Vendor: </span>
                  <strong style={{ color: "#0f172a" }}>{selectedPOForCEO.vendor_name}</strong>
                  {selectedPOForCEO.vendor_code && <span style={{ fontSize: 11, color: "#64748b" }}> ({selectedPOForCEO.vendor_code})</span>}
                </div>
                <div>
                  <span style={{ color: "#6b21a8", fontWeight: 600 }}>Prepared By: </span>
                  <span>{selectedPOForCEO.placed_by || "Accounts"}</span>
                </div>
                <div>
                  <span style={{ color: "#6b21a8", fontWeight: 600 }}>Expected Delivery: </span>
                  <span>{selectedPOForCEO.expected_delivery || "Standard Schedule"}</span>
                </div>
              </div>

              {selectedPOForCEO.delivery_terms && (
                <div style={{ marginTop: 8, fontSize: 12, color: "#475569" }}>
                  <strong>Delivery Terms:</strong> {selectedPOForCEO.delivery_terms}
                </div>
              )}

              {selectedPOForCEO.description && (
                <div style={{ marginTop: 8, fontSize: 12, color: "#6b21a8", background: "#f3e8ff", padding: "4px 8px", borderRadius: 4 }}>
                  <strong>Commercial Notes:</strong> {selectedPOForCEO.description}
                </div>
              )}
            </div>

            {/* Line Items Table */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 6 }}>
                📦 PO Line Items Breakdown ({selectedPOForCEO.items?.length || 1})
              </div>
              <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1", textAlign: "left", color: "#475569" }}>
                      <th style={{ padding: "8px 10px", width: "4%" }}>#</th>
                      <th style={{ padding: "8px 10px" }}>Tool ID &amp; Specs</th>
                      <th style={{ padding: "8px 10px", width: "14%", textAlign: "center" }}>Qty &amp; UOM</th>
                      <th style={{ padding: "8px 10px", width: "15%", textAlign: "right" }}>List Price (₹)</th>
                      <th style={{ padding: "8px 10px", width: "15%", textAlign: "right" }}>Disc % / Net Price</th>
                      <th style={{ padding: "8px 10px", width: "18%", textAlign: "right" }}>Taxable Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedPOForCEO.items && selectedPOForCEO.items.length > 0
                      ? selectedPOForCEO.items
                      : [
                          {
                            tool_id: selectedPOForCEO.tool_id,
                            tool_name: selectedPOForCEO.tool_name,
                            qty: selectedPOForCEO.qty,
                            uom: selectedPOForCEO.life_uom || "PCS",
                            list_price: selectedPOForCEO.unit_price,
                            discount_pct: 0,
                            discounted_price: selectedPOForCEO.unit_price,
                            taxable_amount: selectedPOForCEO.total_price,
                            unit_price: selectedPOForCEO.unit_price,
                            total_price: selectedPOForCEO.total_price,
                          },
                        ]
                    ).map((line, idx) => {
                      const rawListP = Number((line as any).list_price || line.unit_price || 0);
                      const discPct = Number((line as any).discount_pct || 0);
                      const netP = Number((line as any).discounted_price || (rawListP * (1 - discPct / 100)) || line.unit_price || 0);
                      const taxable = Number((line as any).taxable_amount || line.total_price || (line.qty * netP) || 0);

                      return (
                        <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9", background: idx % 2 === 1 ? "#fafafa" : "#ffffff" }}>
                          <td style={{ padding: "8px 10px", color: "var(--ink-soft)" }}>{idx + 1}</td>
                          <td style={{ padding: "8px 10px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <strong style={{ color: "#0f172a" }}>{line.tool_id}</strong>
                              {(line as any).is_new_tool && (
                                <span style={{ background: "#dbeafe", color: "#1e40af", border: "1px solid #bfdbfe", padding: "1px 6px", borderRadius: 4, fontSize: 10, fontWeight: 800 }}>
                                  ✨ NEW TOOL
                                </span>
                              )}
                              {(line as any).category && (
                                <span style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: "1px 5px",
                                  borderRadius: 4,
                                  background: (line as any).category === "A" ? "#fee2e2" : (line as any).category === "B" ? "#fef3c7" : "#e0f2fe",
                                  color: (line as any).category === "A" ? "#991b1b" : (line as any).category === "B" ? "#92400e" : "#075985",
                                }}>
                                  Cat {(line as any).category}
                                </span>
                              )}
                            </div>
                            {line.tool_name && (
                              <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                                {line.tool_name} {(line as any).tool_type ? `· ${(line as any).tool_type}` : ""}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: 700 }}>
                            {line.qty} {(line as any).uom || "PCS"}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "right" }}>
                            ₹{rawListP.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "right" }}>
                            {discPct > 0 ? (
                              <div>
                                <span style={{ color: "#16a34a", fontWeight: 700 }}>-{discPct}%</span>
                                <div style={{ fontSize: 11, color: "#475569" }}>
                                  ₹{netP.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </div>
                              </div>
                            ) : (
                              <span>-</span>
                            )}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#0f766e" }}>
                            ₹{taxable.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Total Order Value & Tax Breakdown Box */}
              <div
                style={{
                  background: "#f0fdf4",
                  border: "2px solid #86efac",
                  borderRadius: 6,
                  padding: "12px 18px",
                  marginTop: 10,
                }}
              >
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, fontSize: 12, borderBottom: "1px solid #bbf7d0", paddingBottom: 8, marginBottom: 8 }}>
                  <div>
                    <span style={{ color: "#64748b" }}>Gross Total:</span>
                    <div style={{ fontWeight: 700, color: "#1e293b", fontSize: 13 }}>
                      ₹{Number(selectedPOForCEO.subtotal_amount || selectedPOForCEO.total_price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Total Discount (-):</span>
                    <div style={{ fontWeight: 700, color: selectedPOForCEO.discount_amount ? "#16a34a" : "#64748b", fontSize: 13 }}>
                      -₹{Number(selectedPOForCEO.discount_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Taxable Subtotal:</span>
                    <div style={{ fontWeight: 700, color: "#0f766e", fontSize: 13 }}>
                      ₹{(Number(selectedPOForCEO.subtotal_amount || selectedPOForCEO.total_price) - Number(selectedPOForCEO.discount_amount || 0)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  {selectedPOForCEO.tax_type === "INTER_IGST" ? (
                    <div>
                      <span style={{ color: "#64748b" }}>IGST ({selectedPOForCEO.igst_pct || 18}%):</span>
                      <div style={{ fontWeight: 700, color: "#61407e", fontSize: 13 }}>
                        +₹{Number(selectedPOForCEO.igst_amount || selectedPOForCEO.tax_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  ) : selectedPOForCEO.tax_type === "EXEMPT" ? (
                    <div>
                      <span style={{ color: "#64748b" }}>GST:</span>
                      <div style={{ fontWeight: 700, color: "#64748b", fontSize: 13 }}>Exempt (0%)</div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <span style={{ color: "#64748b" }}>
                          CGST ({selectedPOForCEO.cgst_pct || (Number(selectedPOForCEO.gst_rate ?? 18) / 2)}%):
                        </span>
                        <div style={{ fontWeight: 700, color: "#61407e", fontSize: 13 }}>
                          +₹{Number(selectedPOForCEO.cgst_amount || (Number(selectedPOForCEO.tax_amount || 0) / 2)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                      <div>
                        <span style={{ color: "#64748b" }}>
                          SGST ({selectedPOForCEO.sgst_pct || (Number(selectedPOForCEO.gst_rate ?? 18) / 2)}%):
                        </span>
                        <div style={{ fontWeight: 700, color: "#61407e", fontSize: 13 }}>
                          +₹{Number(selectedPOForCEO.sgst_amount || (Number(selectedPOForCEO.tax_amount || 0) / 2)).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ fontSize: 13, color: "#166534", fontWeight: 600 }}>
                    Total Authorized Procurement Value (Incl. GST)
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "#047857" }}>
                    ₹{Number(selectedPOForCEO.total_price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>

            {/* Quotation & Spec Attachments */}
            {selectedPOForCEO.attachments && selectedPOForCEO.attachments.length > 0 && (
              <div style={{ marginBottom: 16, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 6, padding: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", marginBottom: 6 }}>
                  📎 Attached Vendor Quotations &amp; Commercial Proformas ({selectedPOForCEO.attachments.length})
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {selectedPOForCEO.attachments.map((att) => {
                    const fileName = att.name || att.file_name || "Attachment";
                    const fileSize = att.size || att.file_size;
                    return (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => handleOpenAttachment(att)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "8px 12px",
                          background: "#ffffff",
                          border: "1px solid #cbd5e1",
                          borderRadius: 6,
                          color: "#047857",
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: "pointer",
                          textAlign: "left",
                          width: "100%",
                        }}
                      >
                        <span style={{ fontSize: 16 }}>📄</span>
                        <span style={{ wordBreak: "break-all" }}>{fileName}</span>
                        {fileSize && <span style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>({Math.round(fileSize / 1024)} KB)</span>}
                        <span style={{ marginLeft: "auto", fontSize: 11, color: "#2563eb", fontWeight: 700, flexShrink: 0 }}>📊 Click to Open Table / Preview ➔</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CEO Authorization Remarks (editable only when pending CEO approval) */}
            {selectedPOForCEO.status === "PENDING_CEO_APPROVAL" && canApprovePO ? (
              <>
                <div style={{ marginBottom: 18 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    CEO &amp; MD Authorization Remarks
                  </label>
                  <textarea
                    className="input"
                    rows={2}
                    placeholder="Optional executive authorization remarks or mandatory rejection reason..."
                    value={ceoRemarks}
                    onChange={(e) => setCeoRemarks(e.target.value)}
                    style={{ width: "100%", padding: 8, fontSize: 12 }}
                  />
                </div>

                {/* Action Buttons */}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setShowCEOReviewModal(false)}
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
                    type="button"
                    disabled={loading}
                    onClick={() => handlePOApproval(selectedPOForCEO.id, "ceo_reject", ceoRemarks)}
                    style={{
                      background: "#dc2626",
                      color: "#fff",
                      border: "none",
                      borderRadius: 6,
                      padding: "9px 18px",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: loading ? "not-allowed" : "pointer",
                    }}
                  >
                    ✕ Reject PO
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handlePOApproval(selectedPOForCEO.id, "ceo_approve", ceoRemarks)}
                    style={{
                      background: "#16a34a",
                      color: "#fff",
                      border: "none",
                      borderRadius: 6,
                      padding: "9px 24px",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: loading ? "not-allowed" : "pointer",
                      boxShadow: "0 2px 4px rgba(22,163,74,0.3)",
                    }}
                  >
                    👑 ✓ Authorize &amp; Approve PO (CEO &amp; MD)
                  </button>
                </div>
              </>
            ) : (
              <>
                {selectedPOForCEO.ceo_remarks && (
                  <div style={{ marginBottom: 16, padding: "8px 12px", background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 12 }}>
                    <strong>CEO Remarks:</strong> {selectedPOForCEO.ceo_remarks}
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    onClick={() => setShowCEOReviewModal(false)}
                    style={{
                      background: "#1e4e5c",
                      color: "#fff",
                      border: "none",
                      borderRadius: 6,
                      padding: "9px 20px",
                      cursor: "pointer",
                      fontWeight: 700,
                    }}
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL: PR LINE ITEMS TABLE VIEWER ================= */}
      {selectedPRForTableView && (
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
              width: 950,
              maxWidth: "96%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "92vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#1e4e5c" }}>
                  📊 Purchase Requisition Items: {selectedPRForTableView.pr_no}
                </h2>
                <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 2 }}>
                  Full requisition line items, specifications, inventory stock, and attached files.
                </div>
              </div>
              <button
                onClick={() => setSelectedPRForTableView(null)}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            {/* PR Header Summary */}
            <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 6, padding: 12, marginBottom: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr 1fr", gap: 10, fontSize: 12 }}>
                <div>
                  <span style={{ color: "#166534", fontWeight: 600 }}>Supplier / Vendor: </span>
                  <strong>{selectedPRForTableView.vendor_name || selectedPRForTableView.default_vendor || "General Tooling"}</strong>
                </div>
                <div>
                  <span style={{ color: "#166534", fontWeight: 600 }}>Quotation #: </span>
                  <strong>{selectedPRForTableView.quotation_no || "N/A"}</strong>
                </div>
                <div>
                  <span style={{ color: "#166534", fontWeight: 600 }}>Raised By: </span>
                  <span>{selectedPRForTableView.requested_by}</span>
                </div>
                <div>
                  <span style={{ color: "#166534", fontWeight: 600 }}>Status: </span>
                  <span className={`chip ${selectedPRForTableView.status === "APPROVED" ? "chip-avail" : selectedPRForTableView.status === "ORDERED" ? "chip-inuse" : selectedPRForTableView.status === "REJECTED" ? "chip-scrap" : "chip-wregr"}`}>
                    {selectedPRForTableView.status}
                  </span>
                </div>
              </div>
              {selectedPRForTableView.reason && (
                <div style={{ marginTop: 8, fontSize: 12, borderTop: "1px solid #dcfce7", paddingTop: 6 }}>
                  <span style={{ color: "#166534", fontWeight: 600 }}>Requisition Reason / Component: </span>
                  <span>{selectedPRForTableView.reason}</span>
                </div>
              )}
            </div>

            {/* Line Items Table */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, overflow: "hidden", marginBottom: 16 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1", textAlign: "left", color: "#475569" }}>
                    <th style={{ padding: "8px 10px", width: "4%" }}>#</th>
                    <th style={{ padding: "8px 10px" }}>Tool ID &amp; Specs</th>
                    <th style={{ padding: "8px 10px", width: "10%" }}>Category</th>
                    <th style={{ padding: "8px 10px", width: "12%", textAlign: "center" }}>Req Qty</th>
                    <th style={{ padding: "8px 10px", width: "16%", textAlign: "right" }}>Est. Price / Unit</th>
                    <th style={{ padding: "8px 10px", width: "18%", textAlign: "right" }}>Line Total (₹)</th>
                    <th style={{ padding: "8px 10px", width: "16%" }}>Notes / Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedPRForTableView.items && selectedPRForTableView.items.length > 0
                    ? selectedPRForTableView.items
                    : [
                        {
                          tool_id: selectedPRForTableView.tool_id,
                          tool_name: selectedPRForTableView.tool_name,
                          qty: selectedPRForTableView.qty,
                          uom: "PCS",
                          unit_price: selectedPRForTableView.default_price || 0,
                          total_price: (selectedPRForTableView.qty || 1) * (selectedPRForTableView.default_price || 0),
                          notes: selectedPRForTableView.description || selectedPRForTableView.reason || "",
                          category: "B",
                        },
                      ]
                  ).map((it, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9", background: idx % 2 === 1 ? "#fafafa" : "#ffffff" }}>
                      <td style={{ padding: "8px 10px", color: "var(--ink-soft)" }}>{idx + 1}</td>
                      <td style={{ padding: "8px 10px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <strong style={{ color: "#1e4e5c" }}>{it.tool_id}</strong>
                          {it.is_new_tool && (
                            <span style={{ background: "#dbeafe", color: "#1e40af", padding: "1px 5px", borderRadius: 4, fontSize: 10, fontWeight: 800 }}>
                              ✨ NEW TOOL
                            </span>
                          )}
                        </div>
                        {it.tool_name && (
                          <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                            {it.tool_name} {it.tool_type ? `· ${it.tool_type}` : ""}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "8px 10px" }}>
                        <span style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: "2px 6px",
                          borderRadius: 4,
                          background: it.category === "A" ? "#fee2e2" : it.category === "B" ? "#fef3c7" : "#e0f2fe",
                          color: it.category === "A" ? "#991b1b" : it.category === "B" ? "#92400e" : "#075985",
                        }}>
                          Cat {it.category || "B"}
                        </span>
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: 700 }}>
                        {it.qty} {it.uom || "PCS"}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        ₹{Number(it.unit_price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#0f766e" }}>
                        ₹{(Number(it.total_price) || (Number(it.qty) * Number(it.unit_price))).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: "8px 10px", fontSize: 11, color: "#475569" }}>
                        {it.notes || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Attached Documents in Table Modal */}
            {selectedPRForTableView.attachments && selectedPRForTableView.attachments.length > 0 && (
              <div style={{ marginBottom: 16, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 6, padding: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", marginBottom: 6 }}>
                  📎 Attached Files ({selectedPRForTableView.attachments.length})
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {selectedPRForTableView.attachments.map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => handleOpenAttachment(att)}
                      style={{
                        padding: "6px 12px",
                        background: "#ffffff",
                        border: "1px solid #cbd5e1",
                        borderRadius: 6,
                        color: "#047857",
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                      title="Click to view file as parsed table / preview"
                    >
                      <span>📊</span>
                      <span>{att.name || att.file_name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setSelectedPRForTableView(null)}
                style={{
                  background: "#1e4e5c",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 20px",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Close Table View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: SPREADSHEET TABLE VIEWER ================= */}
      {tablePreviewAttachment && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1100,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              padding: 20,
              width: 1100,
              maxWidth: "98%",
              boxShadow: "0 10px 35px rgba(0,0,0,0.3)",
              maxHeight: "94vh",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Modal Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, borderBottom: "1px solid #e2e8f0", paddingBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 24 }}>📊</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#0f766e" }}>
                    {tablePreviewAttachment.name || tablePreviewAttachment.file_name || "Spreadsheet Table Viewer"}
                  </h3>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                    In-browser interactive table preview · No file download required
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    const att = tablePreviewAttachment;
                    setTablePreviewAttachment(null);
                    setTablePreviewData(null);
                    setMediaPreviewAttachment(att);
                  }}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#4338ca",
                    background: "#e0e7ff",
                    border: "1px solid #c7d2fe",
                    borderRadius: 4,
                    padding: "4px 10px",
                    cursor: "pointer",
                  }}
                  title="View original visual document or PDF viewer"
                >
                  📄 Raw Visual View
                </button>
                <a
                  href={tablePreviewAttachment.url || `/api/p2p/attachments?id=${tablePreviewAttachment.id}`}
                  download={tablePreviewAttachment.name || tablePreviewAttachment.file_name}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#0369a1",
                    background: "#e0f2fe",
                    border: "1px solid #bae6fd",
                    borderRadius: 4,
                    padding: "4px 10px",
                    textDecoration: "none",
                  }}
                  title="Download file to computer"
                >
                  ⬇️ Download
                </a>
                <button
                  onClick={() => {
                    setTablePreviewAttachment(null);
                    setTablePreviewData(null);
                  }}
                  style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "var(--ink-soft)" }}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Vendor & Quotation Header Badge if extracted */}
            {tablePreviewData && (tablePreviewData.quote_no || tablePreviewData.vendor) && (
              <div
                style={{
                  display: "flex",
                  gap: 16,
                  alignItems: "center",
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  borderRadius: 6,
                  padding: "6px 12px",
                  marginBottom: 10,
                  fontSize: 12,
                  flexWrap: "wrap",
                }}
              >
                {tablePreviewData.quote_no && (
                  <div>
                    <span style={{ color: "#166534", fontWeight: 700 }}>Quotation Ref:</span>{" "}
                    <strong style={{ color: "#0f172a" }}>{tablePreviewData.quote_no}</strong>
                  </div>
                )}
                {tablePreviewData.quote_date && (
                  <div>
                    <span style={{ color: "#166534", fontWeight: 700 }}>Quote Date:</span>{" "}
                    <strong>{tablePreviewData.quote_date}</strong>
                  </div>
                )}
                {tablePreviewData.vendor && (
                  <div>
                    <span style={{ color: "#166534", fontWeight: 700 }}>Supplier:</span>{" "}
                    <strong style={{ color: "#1e40af" }}>{tablePreviewData.vendor}</strong>
                  </div>
                )}
              </div>
            )}

            {/* Sheets Tabs & Search Filter */}
            {tablePreviewData && tablePreviewData.sheets && tablePreviewData.sheets.length > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {tablePreviewData.sheets.map((sheet, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveSheetIndex(idx)}
                      style={{
                        padding: "5px 12px",
                        fontSize: 12,
                        fontWeight: activeSheetIndex === idx ? 800 : 600,
                        background: activeSheetIndex === idx ? "#0f766e" : "#f1f5f9",
                        color: activeSheetIndex === idx ? "#ffffff" : "#475569",
                        border: "1px solid",
                        borderColor: activeSheetIndex === idx ? "#0f766e" : "#cbd5e1",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      📄 {sheet.name || `Sheet ${idx + 1}`} ({sheet.rows?.length || 0} rows)
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input
                    type="text"
                    placeholder="🔍 Filter rows..."
                    value={tablePreviewFilter}
                    onChange={(e) => setTablePreviewFilter(e.target.value)}
                    style={{
                      padding: "4px 8px",
                      fontSize: 12,
                      border: "1px solid #cbd5e1",
                      borderRadius: 4,
                      width: 180,
                    }}
                  />
                  {tablePreviewFilter && (
                    <button
                      type="button"
                      onClick={() => setTablePreviewFilter("")}
                      style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: 12 }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Table Body Area */}
            <div style={{ flex: 1, overflow: "auto", border: "1px solid #e2e8f0", borderRadius: 6, minHeight: 280, maxHeight: "72vh" }}>
              {tablePreviewLoading ? (
                <div style={{ textAlign: "center", padding: 60, color: "#64748b" }}>
                  <div style={{ fontSize: 24, marginBottom: 10 }}>⏳</div>
                  <div style={{ fontWeight: 700 }}>Parsing spreadsheet into interactive table...</div>
                </div>
              ) : tablePreviewData && tablePreviewData.sheets && tablePreviewData.sheets[activeSheetIndex] ? (() => {
                const sheet = tablePreviewData.sheets[activeSheetIndex];
                const rawRows = sheet.rows || [];
                const filteredRows = tablePreviewFilter.trim()
                  ? rawRows.filter((r) =>
                      r.some((cell: any) =>
                        String(cell || "").toLowerCase().includes(tablePreviewFilter.trim().toLowerCase())
                      )
                    )
                  : rawRows;

                if (rawRows.length === 0) {
                  return (
                    <div style={{ textAlign: "center", padding: 40, color: "#64748b" }}>
                      This sheet is empty.
                    </div>
                  );
                }

                const headerRow = rawRows[0] || [];
                const dataRows = filteredRows.slice(1);

                return (
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead style={{ position: "sticky", top: 0, background: "#f8fafc", zIndex: 2 }}>
                      <tr style={{ borderBottom: "2px solid #cbd5e1" }}>
                        <th style={{ padding: "8px 10px", width: 45, background: "#f1f5f9", textAlign: "center", color: "#64748b", borderRight: "1px solid #e2e8f0" }}>
                          #
                        </th>
                        {headerRow.map((col: any, cIdx: number) => (
                          <th
                            key={cIdx}
                            style={{
                              padding: "8px 12px",
                              textAlign: "left",
                              fontWeight: 800,
                              color: "#1e293b",
                              borderRight: "1px solid #e2e8f0",
                              background: "#f8fafc",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {col !== undefined && col !== null ? String(col) : `Col ${cIdx + 1}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {dataRows.map((row: any[], rIdx: number) => (
                        <tr
                          key={rIdx}
                          style={{
                            borderBottom: "1px solid #f1f5f9",
                            background: rIdx % 2 === 1 ? "#fafafa" : "#ffffff",
                          }}
                        >
                          <td style={{ padding: "6px 10px", textAlign: "center", color: "#94a3b8", fontWeight: 600, borderRight: "1px solid #f1f5f9" }}>
                            {rIdx + 1}
                          </td>
                          {headerRow.map((_: any, cIdx: number) => {
                            const val = row[cIdx];
                            return (
                              <td
                                key={cIdx}
                                style={{
                                  padding: "6px 12px",
                                  borderRight: "1px solid #f1f5f9",
                                  color: "#334155",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {val !== undefined && val !== null ? String(val) : ""}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })() : (
                <div style={{ textAlign: "center", padding: 40, color: "#64748b" }}>
                  No table data available.
                </div>
              )}
            </div>

            {/* Footer Summary */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, fontSize: 11, color: "#64748b" }}>
              <div>
                {tablePreviewData?.sheets?.[activeSheetIndex]?.rows?.length
                  ? `Showing ${tablePreviewData.sheets[activeSheetIndex].rows.length} total row(s)`
                  : ""}
              </div>
              <button
                type="button"
                onClick={() => {
                  setTablePreviewAttachment(null);
                  setTablePreviewData(null);
                }}
                style={{
                  padding: "6px 14px",
                  background: "#f1f5f9",
                  border: "1px solid #cbd5e1",
                  borderRadius: 4,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Close Viewer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: PDF & MEDIA INLINE PREVIEWER ================= */}
      {mediaPreviewAttachment && (() => {
        const fileUrl = mediaPreviewAttachment.url || `/api/p2p/attachments?id=${mediaPreviewAttachment.id}`;
        const fileName = (mediaPreviewAttachment.name || mediaPreviewAttachment.file_name || "").toLowerCase();
        const isPdf = fileName.endsWith(".pdf");

        return (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.75)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1100,
              padding: 16,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 8,
                padding: 16,
                width: 1000,
                maxWidth: "98%",
                maxHeight: "95vh",
                display: "flex",
                flexDirection: "column",
                boxShadow: "0 10px 40px rgba(0,0,0,0.4)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, borderBottom: "1px solid #e2e8f0", paddingBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 20 }}>{isPdf ? "📄" : "🖼️"}</span>
                  <strong style={{ fontSize: 14, color: "#0f172a" }}>
                    {mediaPreviewAttachment.name || mediaPreviewAttachment.file_name}
                  </strong>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => {
                      const att = mediaPreviewAttachment;
                      setMediaPreviewAttachment(null);
                      handleOpenAttachment(att);
                    }}
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#0f766e",
                      background: "#ccfbf1",
                      border: "1px solid #99f6e4",
                      borderRadius: 4,
                      padding: "4px 10px",
                      cursor: "pointer",
                    }}
                    title="Switch to interactive parsed table view"
                  >
                    📊 View as Table
                  </button>
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#475569",
                      background: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: 4,
                      padding: "4px 10px",
                      textDecoration: "none",
                    }}
                    title="Open document in a dedicated full browser tab"
                  >
                    ↗️ Open in Tab
                  </a>
                  <a
                    href={fileUrl}
                    download={mediaPreviewAttachment.name || mediaPreviewAttachment.file_name}
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#0369a1",
                      background: "#e0f2fe",
                      border: "1px solid #bae6fd",
                      borderRadius: 4,
                      padding: "4px 10px",
                      textDecoration: "none",
                    }}
                  >
                    ⬇️ Download
                  </a>
                  <button
                    onClick={() => setMediaPreviewAttachment(null)}
                    style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "var(--ink-soft)" }}
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div style={{ flex: 1, minHeight: 480, height: "78vh", overflow: "hidden", background: "#f8fafc", borderRadius: 4 }}>
                {isPdf ? (
                  <iframe
                    src={`${fileUrl}#view=FitH&toolbar=1`}
                    style={{ width: "100%", height: "100%", border: "none" }}
                    title={mediaPreviewAttachment.name || "PDF Document"}
                  />
                ) : (
                  <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", overflow: "auto" }}>
                    <img
                      src={fileUrl}
                      alt={mediaPreviewAttachment.name || "Preview Image"}
                      style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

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
                      initGRNLinesFromPO(targetPo);
                    } else {
                      setGrnLineItems([]);
                    }
                  }}
                  required
                >
                  <option value="">-- Choose Placed PO --</option>
                  {activePoList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.po_no} — {p.items && p.items.length > 1 ? `${p.items.length} Tools` : p.tool_id} ({p.qty - p.total_received_qty} remaining)
                    </option>
                  ))}
                </select>
              </div>

              {/* Per-Tool PO Line Items Table for GRN */}
              {grnLineItems.length > 0 && (
                <div style={{ marginBottom: 12, border: "1px solid #e2e8f0", borderRadius: 6, overflow: "hidden" }}>
                  <div style={{ background: "#fef3c7", padding: "6px 10px", fontSize: 11, fontWeight: 800, color: "#92400e", borderBottom: "1px solid #fde68a" }}>
                    📦 Tools in this PO ({grnLineItems.length}) — Enter Received Qty per Tool
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#475569", textAlign: "left" }}>
                        <th style={{ padding: "6px 8px" }}>Tool ID &amp; Specs</th>
                        <th style={{ padding: "6px 8px", textAlign: "center", width: 70 }}>Ordered</th>
                        <th style={{ padding: "6px 8px", textAlign: "center", width: 90 }}>Receiving *</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grnLineItems.map((line, idx) => (
                        <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                          <td style={{ padding: "6px 8px" }}>
                            <div style={{ fontWeight: 700, color: "#0f172a" }}>{line.tool_id}</div>
                            {line.tool_name && line.tool_name !== line.tool_id && (
                              <div style={{ fontSize: 10, color: "#64748b" }}>{line.tool_name}</div>
                            )}
                          </td>
                          <td style={{ padding: "6px 8px", textAlign: "center", fontWeight: 600 }}>
                            {line.ordered_qty}
                          </td>
                          <td style={{ padding: "6px 8px", textAlign: "center" }}>
                            <input
                              type="number"
                              min="0"
                              max={line.ordered_qty}
                              className="input"
                              value={line.received_qty}
                              onChange={(e) => {
                                const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                setGrnLineItems((prev) => {
                                  const next = prev.map((it, i) => (i === idx ? { ...it, received_qty: val } : it));
                                  setGrnReceivedQty(next.reduce((s, it) => s + (Number(it.received_qty) || 0), 0));
                                  return next;
                                });
                              }}
                              style={{ padding: "4px 6px", fontSize: 12, width: 64, textAlign: "center", fontWeight: 700 }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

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

      {/* ================= MODAL: GRN DETAILS (MULTI-TOOL BREAKDOWN) ================= */}
      {selectedGRNForDetails && (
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
              width: 720,
              maxWidth: "96%",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "#8a5a12" }}>
                  📥 GRN Details: {selectedGRNForDetails.grn_no}
                </h2>
                <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 2 }}>
                  Linked PO: <strong>{selectedGRNForDetails.po_no}</strong> · Vendor: <strong>{selectedGRNForDetails.vendor_name}</strong>
                </div>
              </div>
              <button
                onClick={() => setSelectedGRNForDetails(null)}
                style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--ink-soft)" }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, background: "#fefce8", border: "1px solid #fde68a", borderRadius: 6, padding: 12, marginBottom: 16, fontSize: 12 }}>
              <div><span style={{ color: "#64748b" }}>DC #:</span> <strong>{selectedGRNForDetails.dc_no || "—"}</strong></div>
              <div><span style={{ color: "#64748b" }}>Invoice #:</span> <strong>{selectedGRNForDetails.invoice_no || "—"}</strong></div>
              <div><span style={{ color: "#64748b" }}>Received By:</span> <strong>{selectedGRNForDetails.received_by}</strong></div>
              <div><span style={{ color: "#64748b" }}>Received Date:</span> <strong>{new Date(selectedGRNForDetails.received_date).toLocaleDateString()}</strong></div>
              <div><span style={{ color: "#64748b" }}>QA Status:</span> <strong>{selectedGRNForDetails.status}</strong></div>
              <div><span style={{ color: "#64748b" }}>Payment:</span> <strong>{selectedGRNForDetails.payment_status}</strong></div>
            </div>

            <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 8 }}>
              📦 Tools Included in this GRN ({selectedGRNForDetails.items?.length || 1})
            </div>
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, overflow: "hidden", marginBottom: 16 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1", textAlign: "left", color: "#475569" }}>
                    <th style={{ padding: "8px 10px", width: 35 }}>#</th>
                    <th style={{ padding: "8px 10px" }}>Tool ID &amp; Description</th>
                    <th style={{ padding: "8px 10px" }}>Inward Route</th>
                    <th style={{ padding: "8px 10px", textAlign: "center" }}>Ordered</th>
                    <th style={{ padding: "8px 10px", textAlign: "center" }}>Received</th>
                    <th style={{ padding: "8px 10px" }}>Bin / Location</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedGRNForDetails.items && selectedGRNForDetails.items.length > 0
                    ? selectedGRNForDetails.items
                    : [{
                        tool_id: selectedGRNForDetails.tool_id,
                        tool_name: selectedGRNForDetails.tool_name,
                        tool_type: selectedGRNForDetails.tool_type,
                        ordered_qty: selectedGRNForDetails.ordered_qty,
                        received_qty: selectedGRNForDetails.received_qty,
                        tool_loc: selectedGRNForDetails.tool_loc,
                      }]
                  ).map((it, idx) => {
                    const isInsert = Boolean(
                      (it.tool_type || "").toLowerCase().includes("insert") ||
                      (it.tool_name || "").toLowerCase().includes("insert") ||
                      (it.tool_name || "").toLowerCase().includes("isert") ||
                      (it.tool_id || "").toLowerCase().includes("insert") ||
                      /^(sdi|ti|mi)\b/i.test((it.tool_id || "").trim())
                    );
                    return (
                      <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                        <td style={{ padding: "8px 10px", color: "#94a3b8" }}>{idx + 1}</td>
                        <td style={{ padding: "8px 10px" }}>
                          <strong style={{ color: "#0f172a" }}>{it.tool_id}</strong>
                          {it.tool_name && it.tool_name !== it.tool_id && (
                            <div style={{ fontSize: 11, color: "#64748b" }}>{it.tool_name}</div>
                          )}
                        </td>
                        <td style={{ padding: "8px 10px" }}>
                          {isInsert ? (
                            <span style={{ background: "#dcfce7", color: "#166534", padding: "2px 6px", borderRadius: 4, fontSize: 10, fontWeight: 700 }}>
                              ✨ Insert → Direct Stock
                            </span>
                          ) : (
                            <span style={{ background: "#fef3c7", color: "#92400e", padding: "2px 6px", borderRadius: 4, fontSize: 10, fontWeight: 700 }}>
                              ⚡ Tool → QA &amp; Laser Engrave
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "8px 10px", textAlign: "center" }}>{it.ordered_qty}</td>
                        <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: 800, color: "#0f766e" }}>{it.received_qty}</td>
                        <td style={{ padding: "8px 10px", fontSize: 11, color: "#475569" }}>{it.tool_loc || "VSPL store"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setSelectedGRNForDetails(null)}
                style={{ background: "#1e4e5c", color: "#fff", border: "none", borderRadius: 6, padding: "8px 18px", fontWeight: 700, cursor: "pointer" }}
              >
                Close
              </button>
            </div>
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
              {(() => {
                const targetGrn = grns.find((g) => g.id === qaGrnId);
                const isInsert = Boolean(
                  targetGrn?.tool_name?.toLowerCase().includes("insert") ||
                  targetGrn?.tool_id?.toLowerCase().includes("insert")
                );
                return (
                  <>
                    {isInsert && (
                      <div
                        style={{
                          background: "#e6f4ea",
                          border: "1px solid #b7e1cd",
                          borderRadius: 6,
                          padding: "10px 14px",
                          marginBottom: 14,
                          fontSize: 12,
                          color: "#137333",
                          lineHeight: 1.45,
                        }}
                      >
                        <strong>✓ Carbide Insert Rule Detected:</strong> Inserts do not have shanks. Upon QA approval, these tools will <strong>bypass laser shank engraving</strong> and be committed directly to active Tool Inventory (Store Stock +{qaAcceptedQty || 0}).
                      </div>
                    )}
                  </>
                );
              })()}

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

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  Tool Storage Location (Rack / Bin)
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Rack A-01, Bin 7-D, VSPL store"
                  value={qaStorageLocation}
                  onChange={(e) => setQaStorageLocation(e.target.value)}
                />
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
                {(() => {
                  const targetGrn = grns.find((g) => g.id === qaGrnId);
                  const isInsert = Boolean(
                    targetGrn?.tool_name?.toLowerCase().includes("insert") ||
                    targetGrn?.tool_id?.toLowerCase().includes("insert")
                  );
                  return (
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
                      {loading
                        ? "Signing off..."
                        : isInsert
                        ? "✓ Approve QA & Direct Inward to Inventory (Insert)"
                        : "✓ Complete QA & Route to Shank Engraving"}
                    </button>
                  );
                })()}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
