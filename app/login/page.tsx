"use client";
import { useState } from "react";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn() {
    if (!email.trim() || !pw) return;
    setErr("");
    setBusy(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password: pw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Invalid email or password.");
        setBusy(false);
        return;
      }
      // Force full window navigation to guarantee new auth cookies are attached
      window.location.href = "/dashboard";
    } catch (e: any) {
      setErr(e.message || "Failed to sign in. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 360, margin: "12vh auto", fontFamily: "system-ui" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>AI-TMS</h1>
      <p style={{ color: "#5b636e", marginBottom: 20 }}>Sign in with your company account.</p>
      <input
        placeholder="you@vijayspheroidals.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && signIn()}
        style={{ width: "100%", padding: 11, marginBottom: 10, border: "1px solid #c7cdd4", borderRadius: 6 }}
      />
      <input
        type="password"
        placeholder="Password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && signIn()}
        style={{ width: "100%", padding: 11, marginBottom: 12, border: "1px solid #c7cdd4", borderRadius: 6 }}
      />
      {err && <div style={{ color: "#c0392b", fontSize: 13, marginBottom: 10 }}>{err}</div>}
      <button
        onClick={signIn}
        disabled={busy || !email.trim() || !pw}
        style={{
          width: "100%",
          padding: 12,
          background: "#1e4e5c",
          color: "#fff",
          border: "none",
          borderRadius: 6,
          fontWeight: 700,
          cursor: busy ? "not-allowed" : "pointer",
        }}
      >
        {busy ? "Signing in..." : "Sign in"}
      </button>
      <p style={{ fontSize: 13, marginTop: 14 }}>
        No account? <Link href="/register">Create one</Link>
      </p>
    </div>
  );
}
