/** Logo do Banda Base: quadradinho com barras de áudio e "BANDA BASE." com o ponto âmbar. */
export function BarsIcon({ size = 22, stroke = 2.6 }: { size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" aria-hidden="true">
      <path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" />
    </svg>
  );
}

export function Logo({ mark = 40, withText = true, sub = "Coordenação · Base Jovem" }: { mark?: number; withText?: boolean; sub?: string }) {
  return (
    <span className="logo">
      <span className="logo-mark" style={{ width: mark, height: mark, borderRadius: Math.round(mark / 3.1) }}>
        <BarsIcon size={Math.round(mark * 0.55)} />
      </span>
      {withText && (
        <span className="logo-text">
          <span className="logo-name">
            BANDA BASE<span className="dot">.</span>
          </span>
          <span className="logo-sub">{sub}</span>
        </span>
      )}
    </span>
  );
}
