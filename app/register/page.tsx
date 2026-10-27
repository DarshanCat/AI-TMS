"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

function isAllowedCompanyDomain(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return (
    normalized.endsWith("@vijayspheroidals.com") ||
    normalized.endsWith("@vijayspheroidals.onmicrosoft.com") ||
    normalized.endsWith(".vijayspheroidals.com")
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function register() {
    setMsg(null);
    if (!isAllowedCompanyDomain(email)) {
      setMsg({ ok: false, t: "Only @vijayspheroidals.com or @vijayspheroidals.onmicrosoft.com accounts can register." }); return;
    }
    if (pw.length < 6) { setMsg({ ok: false, t: "Password must be at least 6 characters." }); return; }
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password: pw, options: { data: { full_name: name } },
    });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, t: error.message });
    } else if (data?.pendingApproval) {
      setMsg({
        ok: true,
        t: "Account request submitted! Your account is pending administrator approval. Please contact the administrator (data.analyst@vijayspheroidals.com) to grant you access.",
      });
    } else {
      router.push("/dashboard");
      router.refresh();
    }
  }

  return (
    <div style={{ maxWidth: 380, margin: "10vh auto", fontFamily: "system-ui", padding: 24, background: "#fff", borderRadius: 8, border: "1px solid #e1e4e8" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>Create account</h1>
      <p style={{ color: "#5b636e", marginBottom: 20 }}>Company email required (@vijayspheroidals.com or @vijayspheroidals.onmicrosoft.com).</p>
      <input placeholder="Full name (e.g. Ramesh K)" value={name} onChange={(e) => setName(e.target.value)}
        style={{ width: "100%", padding: 11, marginBottom: 10, border: "1px solid #c7cdd4", borderRadius: 6 }} />
      <input placeholder="you@vijayspheroidals.com" value={email} onChange={(e) => setEmail(e.target.value)}
        style={{ width: "100%", padding: 11, marginBottom: 10, border: "1px solid #c7cdd4", borderRadius: 6 }} />
      <input type="password" placeholder="Password (min 6)" value={pw} onChange={(e) => setPw(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && register()}
        style={{ width: "100%", padding: 11, marginBottom: 12, border: "1px solid #c7cdd4", borderRadius: 6 }} />
      {msg && (
        <div style={{
          color: msg.ok ? "#155724" : "#721c24",
          backgroundColor: msg.ok ? "#d4edda" : "#f8d7da",
          borderColor: msg.ok ? "#c3e6cb" : "#f5c6cb",
          borderWidth: 1,
          borderStyle: "solid",
          padding: "10px 14px",
          borderRadius: 6,
          fontSize: 13,
          marginBottom: 14,
          lineHeight: 1.4
        }}>
          {msg.t}
        </div>
      )}
      <button onClick={register} disabled={busy}
        style={{ width: "100%", padding: 12, background: "#1e4e5c", color: "#fff", border: "none", borderRadius: 6, fontWeight: 700, cursor: busy ? "not-allowed" : "pointer" }}>
        {busy ? "Submitting..." : "Submit Registration"}
      </button>
      <p style={{ fontSize: 13, marginTop: 14, textAlign: "center" }}>
        Already have an account? <Link href="/login" style={{ color: "#1e4e5c", fontWeight: 600 }}>Sign in</Link>
      </p>
    </div>
  );
}
