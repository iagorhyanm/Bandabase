import { useEffect, useState } from "react";
import { onToast } from "../data/store";

/** Aviso curto no rodapé (erros de permissão, envio...). */
export function Toast() {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    let t: number | undefined;
    onToast((m) => {
      setMsg(m);
      clearTimeout(t);
      t = window.setTimeout(() => setMsg(""), 3500);
    });
  }, []);
  return (
    <div role="status" aria-live="polite" style={{ position: "fixed", left: 16, right: 16, bottom: 104, display: "flex", justifyContent: "center", zIndex: 50, pointerEvents: "none" }}>
      {msg && (
        <span className="pop" style={{ background: "var(--cream)", color: "var(--accent-ink)", fontWeight: 800, fontSize: 14, padding: "10px 16px", borderRadius: 14, boxShadow: "0 8px 24px rgba(0,0,0,.4)" }}>
          {msg}
        </span>
      )}
    </div>
  );
}

