import { useSyncExternalStore } from "react";

export type Layout = "phone" | "tablet" | "pc";

const qTablet = typeof window !== "undefined" ? window.matchMedia("(min-width: 768px)") : null;
const qPc = typeof window !== "undefined" ? window.matchMedia("(min-width: 1280px)") : null;

function current(): Layout {
  if (qPc?.matches) return "pc";
  if (qTablet?.matches) return "tablet";
  return "phone";
}

function subscribe(cb: () => void) {
  qTablet?.addEventListener("change", cb);
  qPc?.addEventListener("change", cb);
  return () => {
    qTablet?.removeEventListener("change", cb);
    qPc?.removeEventListener("change", cb);
  };
}

/** celular (até 767 px), iPad (768–1279 px) ou PC (1280 px ou mais). */
export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, current, () => "phone");
}
