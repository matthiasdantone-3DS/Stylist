import type { Garment, Pattern, Style } from "../lib/types";
import { PATTERNS, PUNTI, STYLES, valuta } from "../lib/voto";
import { Field } from "./ui";

export function VotoOutfit({ garments }: { garments: Garment[] }) {
  const voto = valuta(garments);
  if (!voto || !voto.stelle) {
    return <p className="muted small">Con le regole attuali questo outfit non arriva a 3 stelle.</p>;
  }
  const righe = [
    ["Colori", voto.colori, PUNTI.colori.pieni],
    ["Stile", voto.stile, PUNTI.stile.pieni],
    ["Fantasie", voto.fantasie, PUNTI.fantasie.pieni],
  ] as const;
  return (
    <details className="voto">
      <summary>
        <span className="voto-stelle" role="img" aria-label={`${voto.stelle} stelle su 5`}>
          {"★".repeat(voto.stelle)}
          <span>{"★".repeat(5 - voto.stelle)}</span>
        </span>
        <span className="small">{voto.totale} punti</span>
        {voto.insolito && <span className="tag">Insolito</span>}
      </summary>
      {righe.map(([nome, punti, massimo]) => (
        <div className="voto-riga" key={nome}>
          <span>{nome}</span>
          <div>
            <i style={{ width: `${(punti / massimo) * 100}%` }} />
          </div>
          <span>
            {punti} su {massimo}
          </span>
        </div>
      ))}
      <p className="small">{voto.messaggio}.</p>
      {voto.provvisorio && (
        <p className="muted small">Voto provvisorio: aggiungi stile e fantasia a tutti i capi per averlo completo.</p>
      )}
    </details>
  );
}

export function StileFantasia({
  styles,
  pattern,
  onStyles,
  onPattern,
}: {
  styles: Style[];
  pattern: Pattern | undefined;
  onStyles: (s: Style[]) => void;
  onPattern: (p: Pattern | undefined) => void;
}) {
  return (
    <>
      <div className="field" role="group" aria-label="Stile, anche più di uno">
        <span className="field-label">Stile (anche più di uno)</span>
        <div className="chips" style={{ margin: 0 }}>
          {STYLES.map((s) => (
            <button
              key={s}
              type="button"
              className={`chip ${styles.includes(s) ? "active" : ""}`}
              aria-pressed={styles.includes(s)}
              onClick={() => onStyles(styles.includes(s) ? styles.filter((x) => x !== s) : [...styles, s])}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <Field label="Fantasia">
        <select value={pattern ?? ""} onChange={(e) => onPattern((e.target.value || undefined) as Pattern | undefined)}>
          <option value="">Da scegliere</option>
          {PATTERNS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </Field>
    </>
  );
}
