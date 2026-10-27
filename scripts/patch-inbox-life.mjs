import { readFileSync, writeFileSync } from "node:fs";

let forms = readFileSync("app/dashboard/inbox/InboxForms.tsx", "utf8").replace(/\r\n/g, "\n");

const target = `                        if (isInward && f.key === "remarks") {
                          return (
                            <td key={f.key}>
                              <Field f={f} value={r.vals[f.key] ?? ""} onChange={(v) => setRVal(i, f.key, v)} />
                              {remarksEmpty && (
                                <div className="muted" style={{ fontSize: 10, color: "var(--warn)" }}>Add a note for this restock</div>
                              )}
                            </td>
                          );
                        }
                        return (
                          <td key={f.key}>
                            <Field f={f} value={r.vals[f.key] ?? ""} onChange={(v) => setRVal(i, f.key, v)} />
                          </td>
                        );`;

const replacement = `                        if (isInward && f.key === "remarks") {
                          return (
                            <td key={f.key}>
                              <Field f={f} value={r.vals[f.key] ?? ""} onChange={(v) => setRVal(i, f.key, v)} />
                              {remarksEmpty && (
                                <div className="muted" style={{ fontSize: 10, color: "var(--warn)" }}>Add a note for this restock</div>
                              )}
                            </td>
                          );
                        }
                        if (f.maps === "life" && active.key === "return") {
                          const currentLife = r.recordedLife !== undefined && r.recordedLife !== null ? r.recordedLife : 0;
                          const runVal = Number(r.vals[f.key]) || 0;
                          const newCumulative = runVal > 0 ? (currentLife + runVal).toFixed(2) : null;
                          return (
                            <td key={f.key} style={{ minWidth: 140 }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 10, color: "#1e4e5c" }}>
                                  <span>Recorded: <b>{currentLife}m</b></span>
                                  {newCumulative && <span style={{ color: "#2e7d5b", fontWeight: 700 }}>↳ Total: {newCumulative}m</span>}
                                </div>
                                <input
                                  className="input num"
                                  type="number"
                                  step="0.01"
                                  placeholder={currentLife > 0 ? "+ run (e.g. 0.2m)" : "e.g. 0.5m"}
                                  value={r.vals[f.key] ?? ""}
                                  onChange={(e) => setRVal(i, f.key, e.target.value)}
                                />
                              </div>
                            </td>
                          );
                        }
                        return (
                          <td key={f.key}>
                            <Field f={f} value={r.vals[f.key] ?? ""} onChange={(v) => setRVal(i, f.key, v)} />
                          </td>
                        );`;

forms = forms.replace(target, replacement);
writeFileSync("app/dashboard/inbox/InboxForms.tsx", forms, "utf8");
console.log("Patched InboxForms.tsx with life preview and live calculator!");
