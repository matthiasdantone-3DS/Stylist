import { useState } from "react";
import { Banner } from "../components/ui";
import { useStore } from "../lib/store";

export default function AuthScreen({ onGoogleUnavailable }: { onGoogleUnavailable: () => void }) {
  const { login, register } = useStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) return setError("Scrivi un indirizzo email valido.");
    if (password.length < 6) return setError("La password deve avere almeno 6 caratteri.");
    setBusy(true);
    try {
      if (mode === "login") await login(email, password);
      else await register(email, password, name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Qualcosa non ha funzionato. Riprova.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <img className="logo" src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />
      <h1>Stilista</h1>
      <p className="muted">Il tuo guardaroba, gli abbinamenti e le idee da condividere.</p>

      <div className="tabs">
        <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")} type="button">
          Accedi
        </button>
        <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")} type="button">
          Registrati
        </button>
      </div>

      <form onSubmit={submit}>
        {mode === "register" && (
          <label className="field">
            <span className="field-label">Come ti chiami</span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Giulia" />
          </label>
        )}
        <label className="field">
          <span className="field-label">Email</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@email.it"
          />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Almeno 6 caratteri"
          />
        </label>

        {error && <Banner tone="error">{error}</Banner>}

        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Attendi…" : mode === "login" ? "Entra" : "Crea account"}
        </button>
      </form>

      <div className="divider">oppure</div>

      <button className="btn ghost" type="button" onClick={onGoogleUnavailable}>
        Continua con Google
      </button>

      <p className="muted small" style={{ marginTop: 18 }}>
        In questa versione i dati (capi, outfit, foto) restano sul tuo telefono. Nessuna foto viene inviata
        a nessun servizio esterno.
      </p>
    </div>
  );
}
