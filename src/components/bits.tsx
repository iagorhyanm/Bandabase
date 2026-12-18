/** Peças da coordenação: cabeçalho de página e cartão de link. */
import type { ReactNode } from "react";
import { Copy, Link2 } from "lucide-react";
import { toast } from "../data/store";
import { whatsapp } from "../data/sel";

export function PageHead({ eyebrow, title, right }: { eyebrow: string; title: string; right?: ReactNode }) {
  return (
    <header className="head st">
      <div className="grow">
        <div className="eyebrow" style={{ fontSize: 11, color: "var(--text-muted)" }}>{eyebrow}</div>
        <h1>
          {title}
          <span className="dot">.</span>
        </h1>
      </div>
      {right}
    </header>
  );
}

export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Link copiado.");
  } catch {
    prompt("Copie o link:", text);
  }
}

export function WaIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21l1.65-3.8A9 9 0 1 1 7.7 20.4L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

/** Cartão "Link da …" com copiar e mandar no WhatsApp. */
export function LinkCard({ title, sub, url, message }: { title: string; sub: string; url: string; message: string }) {
  return (
    <section className="card stack" style={{ gap: 12 }} aria-label={title}>
      <div className="row">
        <span className="icon-btn" aria-hidden="true" style={{ color: "var(--accent)" }}>
          <Link2 size={18} />
        </span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>{title}</div>
          <div className="small muted ellipsis">{sub}</div>
        </div>
      </div>
      <div className="row" style={{ gap: 8, padding: 6, paddingLeft: 14, borderRadius: 16, border: "1px dashed var(--border)", background: "var(--bg)" }}>
        <span className="grow ellipsis small" style={{ fontWeight: 700 }}>{url.replace(/^https?:\/\//, "")}</span>
        <button type="button" className="btn btn-soft btn-sm pr" onClick={() => copy(url)}>
          <Copy size={15} aria-hidden="true" /> Copiar
        </button>
      </div>
      <a className="btn btn-wa pr" href={whatsapp(`${message}\n${url}`)} target="_blank" rel="noreferrer">
        <WaIcon /> Mandar no grupo do WhatsApp
      </a>
    </section>
  );
}
