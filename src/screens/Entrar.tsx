/** Entrar na área da coordenação com a conta da Base Jovem. Quem não é da coordenação fica esperando liberação. */
import { useState } from "react";
import { Logo } from "../components/Logo";
import { account, useSession } from "../data/store";

export const BASE_APP_URL = import.meta.env.VITE_BASE_APP_URL || "https://base.bylab21.com";

export function Entrar() {
  const { status, error, name } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div className="stack" style={{ width: "100%", maxWidth: 380, gap: 16 }}>
        <Logo mark={52} />
        {status === "loading" && <p className="muted" role="status">Abrindo…</p>}
        {status === "offline" && <p role="alert" style={{ color: "var(--coral)" }}>Sem conexão com o servidor. Tente de novo daqui a pouco.</p>}
        {status === "login" && (
          <form
            className="stack"
            style={{ gap: 10 }}
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              await account.login(email, password);
              setBusy(false);
            }}
          >
            <h1 style={{ fontSize: 28, fontWeight: 900, letterSpacing: -0.8 }}>Área da coordenação</h1>
            <p className="muted" style={{ margin: 0 }}>Entre com a mesma conta do app da Base Jovem. A banda não precisa entrar: ela recebe os links.</p>
            <label className="small" htmlFor="email" style={{ fontWeight: 700 }}>E-mail</label>
            <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <label className="small" htmlFor="senha" style={{ fontWeight: 700 }}>Senha</label>
            <input id="senha" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            {error && <p role="alert" style={{ color: "var(--coral)", margin: 0, fontWeight: 700 }}>{error}</p>}
            <button type="submit" className="btn btn-accent pr" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
            <a href={BASE_APP_URL} className="small" style={{ textAlign: "center" }}>Ainda não tem conta? Crie no app da Base Jovem</a>
          </form>
        )}
        {status === "pending" && (
          <div className="card stack" style={{ gap: 10 }}>
            <h1 style={{ fontSize: 24, fontWeight: 900 }}>Pedido enviado{name ? `, ${name}` : ""}.</h1>
            <p className="muted" style={{ margin: 0 }}>Alguém da direção da banda precisa liberar seu acesso. Esta tela abre sozinha quando liberarem.</p>
            <button type="button" className="btn btn-soft pr" onClick={() => account.logout()}>Usar outra conta</button>
          </div>
        )}
      </div>
    </div>
  );
}
