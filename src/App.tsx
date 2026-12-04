import { useEffect, useState } from "react";
import type { Page, Profile as UserProfile } from "./types";
import { useLocalStorageState } from "./hooks/useLocalStorageState";
import { Sidebar } from "./components/layout/Sidebar";
import { Dashboard } from "./pages/Dashboard";
import { Planner } from "./pages/Planner";
import { Explorer } from "./pages/Explorer";
import { Statistics } from "./pages/Statistics";
import { Profile } from "./pages/Profile";
import { SetupModal } from "./pages/SetupModal";

export default function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [profile, setProfile] = useLocalStorageState<UserProfile | null>("mealora-profile", null);
  const [setupOpen, setSetupOpen] = useState(false);
  // Old keys: a made-up starting profile, and preferences the app no longer has.
  useEffect(() => {
    localStorage.removeItem("mealora-settings");
    localStorage.removeItem("mealora-preferences");
  }, []);
  const [toast, setToast] = useState("");
  const go = (p: Page) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 2400);
  };
  return (
    <div className="app">
      <img className="app-bg" src="/assets/2c896.png" alt="" />
      <Sidebar page={page} onNavigate={go} name={profile?.name ?? ""} />
      <main className="content">
        {page === "dashboard" && (
          <Dashboard profile={profile} go={go} openSetup={() => setSetupOpen(true)} />
        )}
        {page === "planner" && <Planner go={go} />}
        {page === "explorer" && <Explorer go={go} />}
        {page === "statistics" && <Statistics go={go} />}
        {page === "profile" && (
          <Profile
            profile={profile}
            setProfile={setProfile}
            openSetup={() => setSetupOpen(true)}
            onSaved={() => notify("Your changes have been saved.")}
          />
        )}
      </main>
      {setupOpen && (
        <SetupModal
          profile={profile}
          close={() => setSetupOpen(false)}
          complete={(value) => {
            setProfile(value);
            setSetupOpen(false);
            setPage("dashboard");
            notify("Your daily balance is ready.");
          }}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
