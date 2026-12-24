import { useState } from "react";

const KEY = "stilista::install-hint-hidden";

function isIos(): boolean {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPad recente si presenta come Mac, ma ha il touch.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

function isStandalone(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

/** Piccolo avviso: spiega come mettere Stylist sulla Home dell'iPhone. */
export default function InstallHint() {
  const [hidden, setHidden] = useState(() => {
    if (typeof window === "undefined") return true;
    if (isStandalone() || !isIos()) return true;
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });

  if (hidden) return null;

  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* se lo spazio è pieno, l'avviso ricompare la prossima volta */
    }
    setHidden(true);
  };

  return (
    <div className="install-hint" role="note">
      <div className="install-hint-text">
        <b>Metti Stylist sulla Home</b>
        <span>
          In Safari tocca <b>Condividi</b> (il quadrato con la freccia), poi <b>Aggiungi alla Home</b>. Si apre a
          schermo intero, come un'app.
        </span>
      </div>
      <button className="install-hint-close" onClick={close} aria-label="Chiudi l'avviso">
        ✕
      </button>
    </div>
  );
}
