/**
 * Moldura da área da coordenação.
 * Celular: barra inferior com Início, Escala, Músicas, Ensaios e Pessoas.
 * iPad: barra lateral só com ícones. PC (1280+): barra de 264 px com logo, as 5 áreas, "Links ativos" e o perfil.
 */
import { Link, NavLink, Outlet } from "react-router-dom";
import { Calendar, House, ListMusic, Music, UsersRound } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Logo } from "../components/Logo";
import { Avatar } from "../components/Avatar";
import { MODE, startSession, useDb, useSession } from "../data/store";
import { Entrar } from "../screens/Entrar";
import { Toast } from "../components/Toast";
import { meStaff, month, monthName, nextYm, ROLE_LABEL } from "../data/sel";
import { isoDate } from "../utils/dates";

type Item = { to: string; label: string; icon: (n: number) => ReactNode; end?: boolean };
const ITEMS: Item[] = [
  { to: "/", label: "Início", icon: (n) => <House size={n} aria-hidden="true" />, end: true },
  { to: "/escala", label: "Escala", icon: (n) => <Calendar size={n} aria-hidden="true" /> },
  { to: "/musicas", label: "Músicas", icon: (n) => <Music size={n} aria-hidden="true" /> },
  { to: "/ensaios", label: "Ensaios", icon: (n) => <ListMusic size={n} aria-hidden="true" /> },
  { to: "/pessoas", label: "Pessoas", icon: (n) => <UsersRound size={n} aria-hidden="true" /> },
];

export function Shell() {
  const { status } = useSession();
  useEffect(startSession, []);
  if (MODE === "server" && status !== "ready") return <Entrar />;
  return <ShellReady />;
}

function ShellReady() {
  const s = useDb();
  const user = meStaff(s) ?? { name: "Coordenação", role: "coordenador" as const };
  const ym = nextYm();
  const today = isoDate(new Date());
  const nextR = [...s.rehearsals].filter((r) => r.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const hasMonth = !!month(s, ym).token;

  return (
    <div className="shell">
      <aside className="side" aria-label="Menu">
        <Link to="/" className="side-brand" aria-label="Banda Base, início">
          <Logo />
        </Link>
        <nav aria-label="Navegação principal" style={{ display: "contents" }}>
          {ITEMS.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `side-item pr${isActive ? " active" : ""}`} aria-label={it.label}>
              {it.icon(22)}
              <span className="short">{it.label}</span>
              <span className="long">{it.label}</span>
            </NavLink>
          ))}
        </nav>
        <span className="side-spacer" />
        {(hasMonth || nextR) && (
          <div className="side-links">
            <div className="eyebrow" style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 6 }}>LINKS ATIVOS</div>
            {hasMonth && (
              <Link to="/escala" className="side-link pr">
                <Calendar size={15} aria-hidden="true" style={{ color: "var(--accent)" }} /> Escala de {monthName(ym)}
              </Link>
            )}
            {nextR && (
              <Link to={`/ensaios/${nextR.id}`} className="side-link pr">
                <ListMusic size={15} aria-hidden="true" style={{ color: "var(--teal)" }} /> {nextR.title || "Ensaio de sexta"}
              </Link>
            )}
          </div>
        )}
        <Link to="/pessoas?aba=link" className="side-user pr" aria-label={`${user.name}, ${ROLE_LABEL[user.role]}`}>
          <Avatar p={{ name: user.name, tags: ["voz"] }} size={44} />
          <span className="who">
            <span style={{ fontWeight: 700, fontSize: 14 }}>{user.name}</span>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{ROLE_LABEL[user.role]}</span>
          </span>
        </Link>
      </aside>

      <main className="main" id="conteudo">
        <Outlet />
      </main>

      <Toast />
      <nav className="bottom-nav" aria-label="Navegação principal">
        {ITEMS.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => (isActive ? "active pr" : "pr")} aria-label={it.label}>
            {it.icon(20)}
            {it.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
