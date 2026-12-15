import type { Person } from "../data/types";

export function Avatar({ p, size = 32, square = false, className = "" }: { p: Person; size?: number; square?: boolean; className?: string }) {
  return (
    <span
      className={`avatar${square ? " sq" : ""} ${className}`}
      style={{ width: size, height: size, background: p.color, fontSize: size >= 40 ? 13 : 11, borderRadius: square ? Math.round(size / 3) : undefined }}
      title={p.fullName}
      aria-hidden="true"
    >
      {p.initials}
    </span>
  );
}

/** Rostinhos sobrepostos ("AC PE JU..."). */
export function Faces({ people, size = 32, max = 6, label }: { people: Person[]; size?: number; max?: number; label?: string }) {
  const shown = people.slice(0, max);
  return (
    <span className="faces" role="img" aria-label={label ?? people.map((p) => p.name).join(", ")}>
      {shown.map((p, i) => (
        <span key={p.id} style={{ marginLeft: i ? -Math.round(size * 0.22) : 0, display: "inline-flex" }}>
          <Avatar p={p} size={size} />
        </span>
      ))}
    </span>
  );
}
