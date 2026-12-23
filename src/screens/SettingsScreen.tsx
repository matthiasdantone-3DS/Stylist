import { useState } from "react";
import { Sheet, formatDate, useToast } from "../components/ui";
import { useStore } from "../lib/store";

function formatSessionEnd(ts: number): string {
  return new Date(ts).toLocaleString("it-IT", { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" });
}

export default function SettingsScreen() {
  const { user, state, session, logout, deleteAccount, updateGarment, exportData } = useStore();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const mine = state.garments;
  const laundry = mine.filter((g) => g.status === "laundry").length;

  const downloadData = () => {
    try {
      const blob = new Blob([exportData()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "stilista-i-miei-dati.json";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast("File dei tuoi dati pronto");
    } catch {
      toast("Non riesco a preparare il file. Riprova.");
    }
  };

  return (
    <div>
      <h1>Profilo</h1>
      <div className="card">
        <h2>{user.name}</h2>
        <p className="muted small" style={{ marginTop: -6 }}>
          {user.email}
        </p>
        <p className="muted small">Account creato il {formatDate(user.createdAt)}</p>
        {session && (
          <p className="muted small" style={{ marginBottom: 0 }}>
            Sessione attiva fino al {formatSessionEnd(session.expiresAt)}. Dopo bisogna rientrare.
          </p>
        )}
      </div>

      <div className="card">
        <h2>I tuoi dati</h2>
        <div className="list-item">
          <span>Capi nel guardaroba</span>
          <span className="topbar-spacer" />
          <strong>{mine.length}</strong>
        </div>
        <div className="list-item">
          <span>Capi in lavaggio</span>
          <span className="topbar-spacer" />
          <strong>{laundry}</strong>
        </div>
        <div className="list-item">
          <span>Outfit salvati</span>
          <span className="topbar-spacer" />
          <strong>{state.outfits.length}</strong>
        </div>
        <div className="list-item">
          <span>Condivisioni</span>
          <span className="topbar-spacer" />
          <strong>{state.posts.filter((p) => p.userId === user.id).length}</strong>
        </div>
      </div>

      <div className="card">
        <h2>Che dati salviamo</h2>
        <p className="small" style={{ margin: "0 0 8px" }}>
          Salviamo solo l'email, il nome, l'hash della password, le foto dei capi e gli outfit che crei. Servono a
          farti ritrovare il guardaroba quando riapri l'app.
        </p>
        <p className="small" style={{ margin: "0 0 8px" }}>
          I dati restano su questo telefono, dentro il browser. Non li mandiamo a nessun servizio e non li mettiamo
          nei registri (log).
        </p>
        <p className="small" style={{ margin: 0 }}>
          Puoi scaricarli quando vuoi e cancellare tutto dal pulsante qui sotto.
        </p>
      </div>

      <div className="card">
        <h2>Permessi</h2>
        <p className="small muted" style={{ margin: 0 }}>
          L'app chiede il permesso per fotocamera e galleria solo quando aggiungi un capo. Accetta solo immagini e
          rifiuta i file più grandi di 12 MB. Le foto restano su questo telefono.
        </p>
      </div>

      <div className="stack">
        <button className="btn ghost" onClick={downloadData}>
          Scarica i miei dati
        </button>
        <button
          className="btn ghost"
          onClick={() => {
            const all = state.garments.filter((g) => g.status === "laundry");
            all.forEach((g) => updateGarment(g.id, { status: "available", laundryUntil: undefined }));
            toast(all.length ? "Capi riportati disponibili" : "Nessun capo in lavaggio");
          }}
        >
          Riporta tutti i capi disponibili
        </button>
        <button className="btn ghost" onClick={logout}>
          Esci
        </button>
        <button className="btn danger" onClick={() => setConfirmOpen(true)}>
          Elimina account e dati
        </button>
      </div>

      <p className="muted small" style={{ marginTop: 14 }}>
        Stilista · versione 1.1
      </p>

      <Sheet open={confirmOpen} title="Eliminare tutto?" onClose={() => setConfirmOpen(false)}>
        <p>
          Saranno cancellati account, capi, foto, outfit e condivisioni. L'operazione non si può annullare.
        </p>
        <div className="stack">
          <button
            className="btn danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await deleteAccount();
                toast("Account e dati eliminati");
              } catch {
                toast("Non riesco a completare l'operazione. Riprova.");
              } finally {
                setBusy(false);
                setConfirmOpen(false);
              }
            }}
          >
            Elimina tutto
          </button>
          <button className="btn ghost" onClick={() => setConfirmOpen(false)}>
            Annulla
          </button>
        </div>
      </Sheet>
    </div>
  );
}
