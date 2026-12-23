import { useState } from "react";
import { Sheet, formatDate, useToast } from "../components/ui";
import { useStore } from "../lib/store";

export default function SettingsScreen() {
  const { user, state, logout, deleteAccount, updateGarment } = useStore();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const mine = state.garments.filter((g) => g.userId === user.id);
  const laundry = mine.filter((g) => g.status === "laundry").length;

  return (
    <div>
      <h1>Profilo</h1>
      <div className="card">
        <h2>{user.name}</h2>
        <p className="muted small" style={{ marginTop: -6 }}>
          {user.email}
        </p>
        <p className="muted small">Account creato il {formatDate(user.createdAt)}</p>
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
        <h2>Permessi</h2>
        <p className="small muted" style={{ margin: 0 }}>
          L'app chiede il permesso per fotocamera e galleria solo quando aggiungi un capo. Le foto restano su questo
          telefono e non vengono inviate a nessun servizio.
        </p>
      </div>

      <div className="stack">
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
        Stilista · versione 1.0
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
