import type { Page } from "../../types";
import { useProfileStore } from "../../store/useProfileStore";

const nav: { id: Page; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "planner", label: "Weekly Planner" },
  { id: "explorer", label: "Food Explorer" },
  { id: "statistics", label: "Statistics" },
  { id: "profile", label: "Profile" },
];

const icons: Record<Page, { idle: string; active: string }> = {
  dashboard: { idle: "d2eec.svg", active: "eddab.svg" },
  planner: { idle: "41e94.svg", active: "fcc14.svg" },
  explorer: { idle: "13b13.svg", active: "f7d6e.svg" },
  statistics: { idle: "3eed6.svg", active: "37f77.svg" },
  profile: { idle: "d6dce.svg", active: "70e7d.svg" },
};

export function Sidebar({ page, onNavigate }: { page: Page; onNavigate: (p: Page) => void }) {
  const name = useProfileStore((s) => s.profile?.name ?? "");
  return (
    <aside className="sidebar">
      <div>
        <div className="logo">mealora</div>
        <p className="tagline">A little better, every day.</p>
      </div>
      <nav aria-label="Primary navigation">
        {nav.map((item) => (
          <button
            className={`nav-item ${page === item.id ? "active" : ""}`}
            key={item.id}
            onClick={() => onNavigate(item.id)}
          >
            <img
              src={`/assets/${page === item.id ? icons[item.id].active : icons[item.id].idle}`}
              alt=""
            />
            {item.label}
          </button>
        ))}
      </nav>
      <div className="sidebar-note">
        <strong>
          Good things
          <br />
          take a little care.
        </strong>
        <span>
          Plan with intention.
          <br />
          Enjoy every bite.
        </span>
      </div>
      <button className="profile-chip" onClick={() => onNavigate("profile")}>
        <img src="/assets/00f04.png" alt="" />
        <span>
          <strong>{name.trim() || "Your profile"}</strong>
          <small>Your personal space</small>
        </span>
      </button>
    </aside>
  );
}
