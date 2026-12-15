/**
 * B10 · Eu. Perfil e funções, "Dias que não posso", quantas vezes quero servir por mês,
 * minhas bandas, plano, "Ver como membro", tutorial, aparência, atalho da Base Jovem e Sair.
 */
import { useState, type ReactNode } from "react";
import { ChevronRight, CircleHelp, Eye, LogOut, Moon, Plus, X } from "lucide-react";
import { BarsIcon } from "../components/Logo";
import { BellButton, MonthGrid, MonthNav, Sheet, Switch, TopBar } from "../components/ui";
import { BASE_APP_URL } from "../layout/Shell";
import { account, db, MODE, useDb } from "../data/store";
import { me, ROLE_LABEL, unread } from "../data/selectors";
import type { DbState } from "../data/types";
import { isoDate, MONTH_LONG, MONTH_SHORT, pad } from "../utils/dates";
import { useLayout } from "../utils/useLayout";

type Panel = null | "bandas" | "plano" | "tutorial" | "aparencia" | "funcao" | "sair";

export function Eu() {
  const s = useDb();
  const layout = useLayout();
  const [panel, setPanel] = useState<Panel>(null);
  const user = me(s);
  const wide = layout !== "phone";

  const profile = (
    <section className="stack st" style={{ gap: 12 }} aria-label="Perfil">
      <div className="row" style={{ gap: 14 }}>
        <span
          aria-hidden="true"
          style={{ width: 64, height: 64, borderRadius: 20, background: "var(--gradient)", color: "var(--accent-ink)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 20 }}
        >
          {user.initials}
        </span>
        <div className="grow">
          <h1 style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.6 }}>{user.fullName}</h1>
          <div className="muted small">
            {ROLE_LABEL[user.bandRole]} · na banda desde {MONTH_SHORT[Number(user.joined.slice(5)) - 1]} {user.joined.slice(0, 4)}
          </div>
        </div>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: "wrap" }} aria-label="Minhas funções">
        {user.roles.map((r) => (
          <span key={r} className="role-chip">
            {r}
            <button type="button" className="role-x" aria-label={`Tirar a função ${r}`} onClick={() => db.removeRole(r)}>
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ))}
        <button type="button" className="role-chip pr" style={{ border: "1px dashed var(--accent)", color: "var(--accent)", background: "transparent" }} onClick={() => setPanel("funcao")}>
          <Plus size={12} aria-hidden="true" /> função
        </button>
      </div>
    </section>
  );

  const rows = (
    <div className="stack st" style={{ gap: 8 }}>
      <Row icon={<BarsIcon size={18} stroke={2.2} />} color="var(--accent)" title="Minhas bandas" sub={`${s.band.name} · criar ou entrar com código`} onClick={() => setPanel("bandas")} />
      <Row
        icon={<span style={{ fontWeight: 900, fontSize: 12 }}>GB</span>}
        color="var(--teal)"
        title="Plano da banda"
        sub={`${s.band.plan.name} · ${s.people.length} de ${s.band.plan.maxPeople} pessoas · ${s.band.plan.usedGB.toLocaleString("pt-BR")} de ${s.band.plan.maxGB} GB`}
        onClick={() => setPanel("plano")}
      />
      {user.bandRole !== "membro" && (
        <div className="list-card" style={{ padding: 12 }}>
          <span className="key-box" style={{ color: "var(--lilac)" }}>
            <Eye size={18} aria-hidden="true" />
          </span>
          <span className="grow" style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontWeight: 700, fontSize: 15 }}>Ver como membro</span>
            <span className="muted small">As telas sem as opções de líder</span>
          </span>
          <Switch on={s.viewAsMember} onChange={(v) => db.setViewAsMember(v)} label="Ver como membro" />
        </div>
      )}
      <Row icon={<CircleHelp size={18} aria-hidden="true" />} color="var(--cream)" title="Tutorial" sub="Como usar cada tela" onClick={() => setPanel("tutorial")} />
      <Row icon={<Moon size={18} aria-hidden="true" />} color="var(--coral)" title="Aparência" sub="Escuro" onClick={() => setPanel("aparencia")} />
      <a href={BASE_APP_URL} className="list-card pr" style={{ padding: 12, background: "var(--base-bg)", borderColor: "var(--base-border)" }}>
        <span className="key-box" style={{ background: "var(--base-lime)", color: "var(--base-bg)", fontWeight: 900 }}>
          B.
        </span>
        <span className="grow" style={{ fontWeight: 700, fontSize: 15 }}>
          Abrir o app da Base Jovem
        </span>
        <ChevronRight size={18} color="var(--text-muted)" aria-hidden="true" />
      </a>
      <button type="button" className="btn btn-soft pr" style={{ color: "var(--coral)", background: "transparent", border: "1px solid var(--border)" }} onClick={() => setPanel("sair")}>
        <LogOut size={16} aria-hidden="true" />
        Sair
      </button>
    </div>
  );

  const availability = (
    <>
      <OffCalendar s={s} />
      <PerMonth s={s} />
    </>
  );

  return (
    <div className="stack" style={wide ? { gap: 18 } : undefined}>
      {wide ? (
        <header className="page-head st">
          <div className="grow">
            <div className="eyebrow">MEU PERFIL</div>
            <div className="page-title">
              Eu
            </div>
          </div>
          <BellButton count={unread(s)} size={46} />
        </header>
      ) : (
        <TopBar />
      )}
      {wide ? (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 18, alignItems: "start" }}>
          <div className="stack" style={{ gap: 14 }}>
            {profile}
            {rows}
          </div>
          <div className="stack" style={{ gap: 14 }}>
            {availability}
          </div>
        </div>
      ) : (
        <>
          {profile}
          {availability}
          {rows}
        </>
      )}
      <Panels s={s} panel={panel} onClose={() => setPanel(null)} />
    </div>
  );
}

function Row({ icon, color, title, sub, onClick }: { icon: ReactNode; color: string; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" className="list-card pr" style={{ padding: 12, textAlign: "left", width: "100%" }} onClick={onClick}>
      <span className="key-box" style={{ color }}>
        {icon}
      </span>
      <span className="grow" style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <span style={{ fontWeight: 700, fontSize: 15 }}>{title}</span>
        <span className="muted small ellipsis">{sub}</span>
      </span>
      <ChevronRight size={18} color="var(--text-muted)" aria-hidden="true" />
    </button>
  );
}

function OffCalendar({ s }: { s: DbState }) {
  const today = new Date();
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const user = me(s);
  const todayIso = isoDate(today);
  const scheduled = new Set(s.schedules.filter((sc) => sc.slots.some((x) => x.personId === s.meId)).map((sc) => sc.date));
  const move = (n: number) => {
    const d = new Date(ym.y, ym.m + n, 1);
    setYm({ y: d.getFullYear(), m: d.getMonth() });
  };
  return (
    <section className="card st" aria-label="Dias que não posso" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 className="section-title">Dias que não posso</h2>
        <MonthNav label={MONTH_LONG[ym.m]} onPrev={() => move(-1)} onNext={() => move(1)} />
      </div>
      <MonthGrid
        year={ym.y}
        month={ym.m}
        cell={(d) => {
          const iso = `${ym.y}-${pad(ym.m + 1)}-${pad(d)}`;
          const off = user.unavailable.includes(iso);
          const mine = scheduled.has(iso);
          const past = iso < todayIso;
          return (
            <button
              type="button"
              className="day pr"
              aria-pressed={off}
              disabled={past}
              aria-label={`${d} de ${MONTH_LONG[ym.m]}${off ? ", não posso" : ""}${mine ? ", já estou escalado" : ""}`}
              onClick={() => db.toggleUnavailable(iso)}
              style={{
                background: off ? "var(--coral)" : "transparent", color: off ? "var(--accent-ink)" : past ? "var(--text-off)" : "var(--text)",
                boxShadow: mine ? "inset 0 0 0 2px var(--accent)" : "none", cursor: past ? "default" : "pointer",
              }}
            >
              {d}
            </button>
          );
        }}
      />
      <div className="row small muted" style={{ gap: 14 }}>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: "var(--coral)" }} aria-hidden="true" /> não posso
        </span>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, boxShadow: "inset 0 0 0 2px var(--accent)" }} aria-hidden="true" /> já estou escalado
        </span>
      </div>
    </section>
  );
}

function PerMonth({ s }: { s: DbState }) {
  const user = me(s);
  const opts: [number, string][] = [
    [1, "1×"],
    [2, "2×"],
    [3, "3×"],
    [4, "4×"],
    [0, "Tanto faz"],
  ];
  return (
    <section className="card st" aria-label="Quantas vezes quero servir por mês" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <h2 className="section-title" style={{ fontSize: 15 }} id="permonth">
        Quantas vezes quero servir por mês
      </h2>
      <div role="radiogroup" aria-labelledby="permonth" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }}>
        {opts.map(([n, label]) => {
          const on = user.perMonth === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              className="pr"
              onClick={() => db.setPerMonth(n)}
              style={{ height: 44, borderRadius: 13, border: `1px solid ${on ? "var(--cream)" : "var(--border)"}`, background: on ? "var(--cream)" : "transparent", color: on ? "var(--accent-ink)" : "var(--text-soft)", fontWeight: 800, fontSize: 12, lineHeight: 1.1 }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

const TUTORIAL: [string, string][] = [
  ["Início", "Sua próxima escala: confirme ou avise que não pode. Marque \"Ensaiei\" em cada música."],
  ["Escalas", "Próximas, só as suas, calendário e o quadro do mês com quem toca em cada sábado."],
  ["Músicas", "O repertório com tom, BPM, letra e recado. Abra a ficha para ouvir com multitrack."],
  ["Estúdio", "Ensaie com as faixas separadas: silencie (M), toque só uma (S), repita uma parte e mude o andamento."],
  ["Conversa", "Banda toda e uma conversa só da equipe de cada escala."],
  ["Eu", "Marque os dias que não pode. Quem monta a escala já vê."],
];

function Panels({ s, panel, onClose }: { s: DbState; panel: Panel; onClose: () => void }) {
  const user = me(s);
  const titles: Record<Exclude<Panel, null>, string> = {
    bandas: "Minhas bandas",
    plano: "Plano da banda",
    tutorial: "Como usar",
    aparencia: "Aparência",
    funcao: "Adicionar função",
    sair: "Sair",
  };
  const bar = (v: number, max: number, label: string) => (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row small" style={{ justifyContent: "space-between", fontWeight: 700 }}>
        <span>{label}</span>
        <span className="muted">
          {v.toLocaleString("pt-BR")} de {max}
        </span>
      </div>
      <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={v}>
        <div style={{ transform: `scaleX(${Math.min(1, v / max)})` }} />
      </div>
    </div>
  );
  return (
    <Sheet open={!!panel} onClose={onClose} title={panel ? titles[panel] : ""}>
      {panel === "bandas" && (
        <div className="stack" style={{ gap: 10 }}>
          <div className="list-card" style={{ padding: 12, borderColor: "var(--accent)" }}>
            <span className="logo-mark" style={{ width: 40, height: 40 }}>
              <BarsIcon size={22} />
            </span>
            <span className="grow" style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontWeight: 800 }}>{s.band.name}</span>
              <span className="muted small">
                {ROLE_LABEL[user.bandRole]} · código {s.band.inviteCode}
              </span>
            </span>
          </div>
          <p className="muted small" style={{ margin: 0 }}>
            Para entrar em outra banda, peça o código de convite ao líder dela.
          </p>
        </div>
      )}
      {panel === "plano" && (
        <div className="stack" style={{ gap: 14 }}>
          <div style={{ fontWeight: 800 }}>Plano {s.band.plan.name}</div>
          {bar(s.people.length, s.band.plan.maxPeople, "Pessoas")}
          {bar(s.band.plan.usedGB, s.band.plan.maxGB, "Espaço das multitracks (GB)")}
          <p className="muted small" style={{ margin: 0 }}>
            As multitracks ficam guardadas na hospedagem da Base. Faixas apagadas vão para a lixeira por 30 dias.
          </p>
        </div>
      )}
      {panel === "tutorial" && (
        <dl className="stack" style={{ gap: 12, margin: 0 }}>
          {TUTORIAL.map(([t, d]) => (
            <div key={t}>
              <dt style={{ fontWeight: 800 }}>{t}</dt>
              <dd className="muted small" style={{ margin: "2px 0 0" }}>
                {d}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {panel === "aparencia" && (
        <div className="stack" style={{ gap: 8 }}>
          {[
            ["Escuro", "O estilo Noite verde", true],
            ["Claro", "Em breve", false],
            ["Automático", "Em breve: segue o aparelho", false],
          ].map(([t, sub, on]) => (
            <div key={String(t)} className="list-card" style={{ padding: 12, opacity: on ? 1 : 0.55, borderColor: on ? "var(--accent)" : undefined }} aria-current={on ? "true" : undefined}>
              <span className="grow" style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontWeight: 700 }}>{t}</span>
                <span className="muted small">{sub}</span>
              </span>
            </div>
          ))}
        </div>
      )}
      {panel === "funcao" && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {s.band.functions
            .filter((f) => !user.roles.includes(f.name))
            .map((f) => (
              <button
                key={f.id}
                type="button"
                className="chip pr"
                onClick={() => {
                  db.addRole(f.name);
                  onClose();
                }}
              >
                + {f.name}
              </button>
            ))}
        </div>
      )}
      {panel === "sair" &&
        (MODE === "demo" ? (
          <div className="stack" style={{ gap: 12 }}>
            <p style={{ margin: 0 }}>Você está no modo demo: não há conta para sair. Os dados ficam só neste navegador.</p>
            <button
              type="button"
              className="btn btn-soft pr"
              style={{ color: "var(--coral)" }}
              onClick={() => {
                db.resetDemo();
                onClose();
              }}
            >
              Recomeçar os dados de exemplo
            </button>
          </div>
        ) : (
          <div className="stack" style={{ gap: 12 }}>
            <p style={{ margin: 0 }}>Sair do Banda Base neste aparelho? Sua conta da Base Jovem continua a mesma.</p>
            <button type="button" className="btn btn-soft pr" style={{ color: "var(--coral)" }} onClick={() => { account.logout(); onClose(); }}>Sair</button>
          </div>
        ))}
    </Sheet>
  );
}
