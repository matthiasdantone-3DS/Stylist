import React, { createContext, useContext, useEffect, useState } from "react";
import type { Swatch } from "../lib/types";

/* ---------------- toast ---------------- */

type Toast = { id: number; text: string };
const ToastCtx = createContext<(text: string) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const show = (text: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, text }]);
    window.setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 2800);
  };
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast-host">
        {items.map((t) => (
          <div className="toast" key={t.id}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

/* ---------------- modal sheet ---------------- */

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

/* ---------------- swatches ---------------- */

export function SwatchChips({
  colors,
  onRemove,
  emptyLabel,
}: {
  colors: Swatch[];
  onRemove?: (hex: string) => void;
  emptyLabel?: string;
}) {
  if (!colors.length) return <p className="muted small">{emptyLabel ?? "Nessun colore"}</p>;
  return (
    <div className="swatches">
      {colors.map((c) => (
        <span className="swatch" key={c.hex}>
          <i style={{ background: c.hex }} />
          <span>{c.name}</span>
          {onRemove && (
            <button className="swatch-x" onClick={() => onRemove(c.hex)} aria-label={`Togli ${c.name}`}>
              ✕
            </button>
          )}
        </span>
      ))}
    </div>
  );
}

export function Dots({ colors, max = 4 }: { colors: Swatch[]; max?: number }) {
  return (
    <span className="dots">
      {colors.slice(0, max).map((c) => (
        <i key={c.hex} style={{ background: c.hex }} title={c.name} />
      ))}
    </span>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div className="spinner-wrap">
      <div className="spinner" />
      <p>{label}</p>
    </div>
  );
}

export function Banner({ tone = "info", children }: { tone?: "info" | "warn" | "error"; children: React.ReactNode }) {
  return <div className={`banner ${tone}`}>{children}</div>;
}

export function Collage({ images, gray = false }: { images: string[]; gray?: boolean }) {
  const shown = images.slice(0, 4);
  return (
    <div className={`collage n${shown.length} ${gray ? "gray" : ""}`}>
      {shown.map((src, i) =>
        src ? <img key={i} src={src} alt="" /> : <div key={i} className="collage-missing">?</div>
      )}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function ColorInput({ onPick }: { onPick: (hex: string, name: string) => void }) {
  const [value, setValue] = useState("#c5714f");
  return (
    <div className="color-add">
      <input
        type="color"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Scegli un colore"
      />
      <button className="btn ghost sm" onClick={() => onPick(value, "")} type="button">
        Aggiungi colore
      </button>
    </div>
  );
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString("it-IT", { day: "2-digit", month: "long", year: "numeric" });
}

export function daysLeft(until?: number): number {
  if (!until) return 0;
  return Math.max(0, Math.ceil((until - Date.now()) / (24 * 60 * 60 * 1000)));
}
