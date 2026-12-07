import { useState } from "react";
import type { Page } from "./types";
import { Sidebar } from "./components/layout/Sidebar";
import { Attribution } from "./components/Attribution";
import { Dashboard } from "./pages/Dashboard";
import { Planner } from "./pages/Planner";
import { Explorer } from "./pages/Explorer";
import { Statistics } from "./pages/Statistics";
import { Profile } from "./pages/Profile";
import { SetupModal } from "./pages/SetupModal";

export default function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [setupOpen, setSetupOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [switched, setSwitched] = useState(false); // no page transition on first load
  const showPage = (p: Page) => {
    if (p !== page) setSwitched(true);
    setPage(p);
  };
  const go = (p: Page) => {
    showPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 2400);
  };
  return (
    <div className="app">
      <img className="app-bg" src="/assets/2c896.png" alt="" />
      <Sidebar page={page} onNavigate={go} />
      <main className="content">
        {/* The key gives each page a new element, which restarts the animations. */}
        <div className={switched ? "page page-enter" : "page"} key={page}>
          {page === "dashboard" && <Dashboard go={go} openSetup={() => setSetupOpen(true)} />}
          {page === "planner" && <Planner go={go} />}
          {page === "explorer" && <Explorer go={go} focus="foods" />}
          {page === "meals" && <Explorer go={go} focus="meals" />}
          {page === "statistics" && <Statistics go={go} />}
          {(page === "profile" || page === "goals") && (
            <Profile
              focusGoals={page === "goals"}
              openSetup={() => setSetupOpen(true)}
              onSaved={() => notify("Your changes have been saved.")}
            />
          )}
        </div>
        <footer className="data-credit">
          <Attribution />
        </footer>
      </main>
      {setupOpen && (
        <SetupModal
          close={() => setSetupOpen(false)}
          complete={() => {
            setSetupOpen(false);
            showPage("dashboard");
            notify("Your daily balance is ready.");
          }}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
