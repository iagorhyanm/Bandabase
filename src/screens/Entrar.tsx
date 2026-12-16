/** Entrar com a conta da Base Jovem e, se for a primeira vez, o código de convite da banda. */
import { useState } from "react";
import { Logo } from "../components/Logo";
import { account, useSession } from "../data/store";
import { BASE_APP_URL } from "../layout/Shell";

export function Entrar() {
  const { status, error } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState(() => {
    // link de convite: banda.bylab21.com/?convite=BB-1234 (guardado até a pessoa entrar)
    const c = new URLSearchParams(location.search).get("convite");
    if (c) sessionStorage.setItem("banda-convite", c.toUpperCase());
    return sessionStorage.getItem("banda-convite") ?? "";
  });
  const [busy, setBusy] = useState(false);
  const go = async (fn: () => Promise<void>) => {
    setBusy(true);
    await fn();
    setBusy(false);
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div className="stack" style={{ width: "100%", maxWidth: 380, gap: 16 }}>
        <Logo mark={52} />
        {status === "loading" && <p className="muted" role="status">Abrindo a banda…</p>}
        {status === "offline" && (
          <p role="alert" style={{ color: "var(--coral)" }}>
            Sem conexão com o servidor. Tente de novo daqui a pouco.
          </p>
        )}
        {status === "login" && (
          <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); go(() => account.login(email, password)); }}>
            <h1 style={{ fontSize: 28, fontWeight: 900, letterSpacing: -0.8 }}>Entrar</h1>
            <p className="muted" style={{ margin: 0 }}>Use a mesma conta do app da Base Jovem.</p>
            <label className="small" htmlFor="email" style={{ fontWeight: 700 }}>E-mail</label>
            <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <label className="small" htmlFor="senha" style={{ fontWeight: 700 }}>Senha</label>
            <input id="senha" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            {error && <p role="alert" style={{ color: "var(--coral)", margin: 0, fontWeight: 700 }}>{error}</p>}
            <button type="submit" className="btn btn-accent pr" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
            <a href={BASE_APP_URL} className="small" style={{ textAlign: "center" }}>Ainda não tem conta? Crie no app da Base Jovem</a>
          </form>
        )}
        {status === "join" && (
          <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); go(() => account.join(code)); }}>
            <h1 style={{ fontSize: 28, fontWeight: 900, letterSpacing: -0.8 }}>Entrar na banda</h1>
            <p className="muted" style={{ margin: 0 }}>Peça o código de convite ao líder (ex.: BB-4821).</p>
            <label className="sr-only" htmlFor="codigo">Código de convite</label>
            <input id="codigo" className="input" placeholder="BB-0000" autoCapitalize="characters" required value={code} onChange={(e) => setCode(e.target.value)} />
            {error && <p role="alert" style={{ color: "var(--coral)", margin: 0, fontWeight: 700 }}>{error}</p>}
            <button type="submit" className="btn btn-accent pr" disabled={busy}>Entrar na banda</button>
            <button type="button" className="btn btn-soft pr" onClick={() => account.logout()}>Usar outra conta</button>
          </form>
        )}
      </div>
    </div>
  );
}
