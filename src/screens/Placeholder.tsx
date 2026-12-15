/** Tela que ainda vai ser construída nas próximas etapas. */
export function Placeholder({ title, step }: { title: string; step: number }) {
  return (
    <div className="stack">
      <header className="page-head st">
        <div className="grow">
          <div className="eyebrow">EM CONSTRUÇÃO</div>
          <h1 className="page-title">{title}</h1>
        </div>
      </header>
      <div className="card st placeholder">
        <span style={{ fontWeight: 800 }}>Esta tela chega na etapa {step}.</span>
        <span className="muted">O layout, a navegação e os dados de exemplo já estão prontos.</span>
      </div>
    </div>
  );
}
