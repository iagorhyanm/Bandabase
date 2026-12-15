/**
 * Moldura do app nos três tamanhos:
 * celular (até 767 px): barra inferior com Início, Escalas, Músicas, Conversa e Eu;
 * iPad (768–1279 px): barra lateral estreita, só com ícones;
 * PC (1280 px ou mais): barra lateral com nome, atalho "App da Base Jovem" e usuário embaixo.
 */
import { Link, NavLink, Outlet } from "react-router-dom";
import { AudioLines, Calendar, House, MessageCircle, Music, ShieldCheck, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "../components/Logo";
import { Avatar } from "../components/Avatar";
import { MODE, useDb, useSession } from "../data/store";
import { Entrar } from "../screens/Entrar";
import { Toast } from "../components/Toast";
import { canAdmin, me, ROLE_LABEL } from "../data/selectors";

export const BASE_APP_URL = import.meta.env.VITE_BASE_APP_URL || "https://base.bylab21.com";

type Item = { to: string; label: string; short?: string; icon: ReactNode; end?: boolean };

export function Shell() {
  const { status } = useSession();
  if (MODE === "server" && status !== "ready") return <Entrar />;
  return <ShellReady />;
}

function ShellReady() {
  const s = useDb();
  const admin = canAdmin(s);
  const user = me(s);

  const side: Item[] = [
    { to: "/", label: "Início", icon: <House size={22} aria-hidden="true" />, end: true },
    { to: "/escalas", label: "Escalas", icon: <Calendar size={22} aria-hidden="true" /> },
    { to: "/musicas", label: "Músicas", icon: <Music size={22} aria-hidden="true" /> },
    { to: "/estudio", label: "Estúdio", icon: <AudioLines size={22} aria-hidden="true" /> },
    { to: "/conversa", label: "Conversa", icon: <MessageCircle size={22} aria-hidden="true" /> },
    ...(admin ? [{ to: "/admin", label: "Administrar", short: "Admin.", icon: <ShieldCheck size={22} aria-hidden="true" /> }] : []),
  ];

  const bottom: Item[] = [
    { to: "/", label: "Início", icon: <House size={20} aria-hidden="true" />, end: true },
    { to: "/escalas", label: "Escalas", icon: <Calendar size={22} aria-hidden="true" /> },
    { to: "/musicas", label: "Músicas", icon: <Music size={22} aria-hidden="true" /> },
    { to: "/conversa", label: "Conversa", icon: <MessageCircle size={22} aria-hidden="true" /> },
    { to: "/eu", label: "Eu", icon: <UserRound size={22} aria-hidden="true" /> },
  ];

  return (
    <div className="shell">
      <aside className="side" aria-label="Menu">
        <Link to="/" className="side-brand" aria-label="Banda Base, início">
          <Logo />
        </Link>
        <nav aria-label="Navegação principal" style={{ display: "contents" }}>
          {side.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => `side-item pr${isActive ? " active" : ""}`} aria-label={it.label}>
              {it.icon}
              <span className="short">{it.short ?? it.label}</span>
              <span className="long">{it.label}</span>
            </NavLink>
          ))}
        </nav>
        <span className="side-spacer" />
        <a className="side-base pr" href={BASE_APP_URL}>
          <span className="b" aria-hidden="true">B.</span>
          App da Base Jovem
        </a>
        <Link to="/eu" className="side-user pr" aria-label={`Eu: ${user.fullName}, ${ROLE_LABEL[user.bandRole]}`}>
          <Avatar p={user} size={44} square />
          <span className="who">
            <span style={{ fontWeight: 700, fontSize: 14 }}>{user.fullName}</span>
            <span style={{ fontSize: 12, color: "var(--accent)", fontWeight: 700 }}>{ROLE_LABEL[user.bandRole]}</span>
          </span>
        </Link>
      </aside>

      <main className="main" id="conteudo">
        <Outlet />
      </main>

      <Toast />
      <nav className="bottom-nav" aria-label="Navegação principal">
        {bottom.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => (isActive ? "active pr" : "pr")} aria-label={it.label}>
            {it.icon}
            {it.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
