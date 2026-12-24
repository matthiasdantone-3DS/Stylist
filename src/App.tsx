import { useEffect, useState } from "react";
import InstallHint from "./components/InstallHint";
import { ToastProvider, useToast } from "./components/ui";
import { useStore } from "./lib/store";
import AddGarmentScreen from "./screens/AddGarmentScreen";
import AuthScreen from "./screens/AuthScreen";
import CreateOutfitScreen from "./screens/CreateOutfitScreen";
import FriendsScreen from "./screens/FriendsScreen";
import GarmentScreen from "./screens/GarmentScreen";
import IdeasScreen from "./screens/IdeasScreen";
import SavedOutfitsScreen from "./screens/SavedOutfitsScreen";
import SettingsScreen from "./screens/SettingsScreen";
import WardrobeScreen from "./screens/WardrobeScreen";

export type View =
  | { name: "wardrobe" }
  | { name: "add" }
  | { name: "create" }
  | { name: "saved" }
  | { name: "friends" }
  | { name: "ideas" }
  | { name: "settings" }
  | { name: "garment"; id: string };

const TABS: { name: View["name"]; label: string; icon: string }[] = [
  { name: "wardrobe", label: "Guardaroba", icon: "👕" },
  { name: "create", label: "Crea", icon: "✨" },
  { name: "saved", label: "Outfit", icon: "💾" },
  { name: "friends", label: "Amici", icon: "👥" },
  { name: "ideas", label: "Idee", icon: "💡" },
  { name: "settings", label: "Profilo", icon: "⚙️" },
];

function Shell() {
  const { ready, user } = useStore();
  const toast = useToast();
  const [view, setView] = useState<View>({ name: "wardrobe" });
  const [history, setHistory] = useState<View[]>([]);

  const navigate = (next: View) => {
    setHistory((h) => [...h, view]);
    setView(next);
    window.scrollTo({ top: 0 });
  };

  const goTab = (name: View["name"]) => {
    setHistory([]);
    setView({ name } as View);
    window.scrollTo({ top: 0 });
  };

  const back = () => {
    setHistory((h) => {
      const next = h[h.length - 1] ?? { name: "wardrobe" };
      setView(next);
      return h.slice(0, -1);
    });
  };

  useEffect(() => {
    if (!ready) return;
    if (!user) setView({ name: "wardrobe" });
  }, [user, ready]);

  if (!ready) {
    return (
      <div className="app-loading">
        <div className="spinner" />
        <p>Caricamento…</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onGoogleUnavailable={() => toast("L'accesso con Google richiede un collegamento online. Usa email e password.")} />;
  }

  const showBack = view.name === "add" || view.name === "garment";

  return (
    <div className="app">
      <header className="topbar">
        {showBack ? (
          <button className="icon-btn" onClick={back} aria-label="Indietro">
            ←
          </button>
        ) : (
          <span className="brand">Stilista</span>
        )}
        <span className="topbar-spacer" />
        {view.name === "wardrobe" && (
          <button className="icon-btn" onClick={() => navigate({ name: "add" })} aria-label="Aggiungi capo">
            ＋
          </button>
        )}
      </header>

      <main className="screen">
        {view.name === "wardrobe" && <WardrobeScreen navigate={navigate} />}
        {view.name === "add" && <AddGarmentScreen onDone={(id) => goTab("wardrobe")} onOpenGarment={(id) => navigate({ name: "garment", id })} />}
        {view.name === "create" && <CreateOutfitScreen navigate={navigate} />}
        {view.name === "saved" && <SavedOutfitsScreen navigate={navigate} />}
        {view.name === "friends" && <FriendsScreen />}
        {view.name === "ideas" && <IdeasScreen />}
        {view.name === "settings" && <SettingsScreen />}
        {view.name === "garment" && <GarmentScreen id={view.id} onBack={back} />}
      </main>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.name}
            className={`tab ${view.name === t.name ? "active" : ""}`}
            onClick={() => goTab(t.name)}
          >
            <span className="tab-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <InstallHint />

      {view.name === "wardrobe" && (
        <button className="fab" onClick={() => navigate({ name: "add" })} aria-label="Aggiungi capo">
          ＋
        </button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
