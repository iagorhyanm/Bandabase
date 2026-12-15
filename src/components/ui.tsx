/** Peças repetidas entre as telas. */
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, ChevronLeft, ChevronRight, ShieldCheck, X } from "lucide-react";
import { Logo } from "./Logo";
import { useDb } from "../data/store";
import { canAdmin, unread } from "../data/selectors";

/** Topo das telas principais no celular: logo, escudo de Administrar e avisos. */
export function TopBar() {
  const s = useDb();
  return (
    <div className="row" style={{ gap: 10 }}>
      <Logo />
      <span className="grow" />
      {canAdmin(s) && (
        <Link to="/admin" className="icon-btn accent pr" aria-label="Administrar a banda">
          <ShieldCheck size={20} aria-hidden="true" />
        </Link>
      )}
      <BellButton count={unread(s)} />
    </div>
  );
}

export function BellButton({ count, size = 44 }: { count: number; size?: number }) {
  return (
    <Link to="/conversa" className="icon-btn pr" style={{ width: size, height: size }} aria-label={count ? `Avisos, ${count} ${count === 1 ? "novo" : "novos"}` : "Avisos"}>
      <Bell size={20} aria-hidden="true" />
      {count > 0 && (
        <span className="count" aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}

/** Botão de voltar: volta na história ou vai para `fallback` se abriu direto. */
export function BackButton({ fallback, label = "Voltar" }: { fallback: string; label?: string }) {
  const nav = useNavigate();
  return (
    <button
      type="button"
      className="icon-btn pr"
      aria-label={label}
      onClick={() => (window.history.state?.idx > 0 ? nav(-1) : nav(fallback))}
    >
      <ChevronLeft size={20} aria-hidden="true" />
    </button>
  );
}

/** Cabeçalho com voltar, sobretítulo e título. */
export function BackHeader({ eyebrow, title, fallback, right }: { eyebrow: string; title: string; fallback: string; right?: ReactNode }) {
  return (
    <header className="row st" style={{ gap: 12 }}>
      <BackButton fallback={fallback} />
      <div className="grow">
        <div className="eyebrow" style={{ fontSize: 11 }}>
          {eyebrow}
        </div>
        <h1 className="ellipsis" style={{ fontSize: 26, fontWeight: 900, letterSpacing: -0.8, lineHeight: 1.05 }}>
          {title}
        </h1>
      </div>
      {right}
    </header>
  );
}

export type TabItem<T extends string> = { id: T; label: string };

/** Abas em forma de chip (Próximas, Minhas...). */
export function Tabs<T extends string>({ items, value, onChange, label }: { items: TabItem<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="chips" role="tablist" aria-label={label}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button key={it.id} type="button" role="tab" aria-selected={on} className={`chip pr${on ? " on" : ""}`} onClick={() => onChange(it.id)}>
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

/** Chave liga/desliga. */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch${on ? " on" : ""}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

/** Painel que sobe de baixo (celular) ou abre no meio (iPad e PC). Fecha com Esc ou tocando fora. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="sheet-body">
          <div className="row" style={{ marginBottom: 12 }}>
            <h2 className="grow" style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.4 }}>
              {title}
            </h2>
            <button type="button" className="icon-btn pr" aria-label="Fechar" onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** Pílula de status (Confirmou, Pendente, Não pode). */
export function StatusPill({ status }: { status: "confirmado" | "pendente" | "nao" }) {
  const map = {
    confirmado: ["Confirmou", "var(--teal)", "var(--accent-ink)"],
    pendente: ["Pendente", "var(--surface-2)", "var(--accent)"],
    nao: ["Não pode", "var(--coral)", "var(--accent-ink)"],
  } as const;
  const [label, bg, fg] = map[status];
  return (
    <span style={{ fontSize: 11, fontWeight: 900, padding: "4px 8px", borderRadius: 8, background: bg, color: fg, whiteSpace: "nowrap" }}>{label}</span>
  );
}

export const DOW_LETTER = ["S", "T", "Q", "Q", "S", "S", "D"];

/**
 * Grade de um mês (segunda a domingo). `cell` desenha cada dia.
 * Os dias fora do mês ficam vazios.
 */
export function MonthGrid({ year, month, cell }: { year: number; month: number; cell: (day: number) => ReactNode }) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: ReactNode[] = [];
  for (let i = 0; i < offset; i++) cells.push(<span key={`e${i}`} aria-hidden="true" />);
  for (let d = 1; d <= days; d++) cells.push(<span key={d} style={{ display: "flex", justifyContent: "center" }}>{cell(d)}</span>);
  return (
    <div>
      <div className="month-grid" aria-hidden="true" style={{ marginBottom: 4 }}>
        {DOW_LETTER.map((l, i) => (
          <span key={i} style={{ textAlign: "center", fontSize: 11, fontWeight: 800, color: "var(--text-muted)" }}>
            {l}
          </span>
        ))}
      </div>
      <div className="month-grid">{cells}</div>
    </div>
  );
}

/** Setas para trocar o mês. */
export function MonthNav({ label, onPrev, onNext }: { label: string; onPrev: () => void; onNext: () => void }) {
  return (
    <span className="row" style={{ gap: 4 }}>
      <button type="button" className="mini-btn pr" aria-label="Mês anterior" onClick={onPrev}>
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
      <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", minWidth: 64, textAlign: "center" }} aria-live="polite">
        {label}
      </span>
      <button type="button" className="mini-btn pr" aria-label="Próximo mês" onClick={onNext}>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </span>
  );
}
