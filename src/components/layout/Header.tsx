
export function Header({
  eyebrow,
  title,
  subtitle,
  onProfile,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  onProfile: () => void;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>
      </div>
      <div className="header-actions">
        <button className="circle-button" aria-label="Notifications">
          ♧
        </button>
        <button className="avatar-button" onClick={onProfile} aria-label="Open profile">
          <img src="/assets/00f04.png" alt="" />
        </button>
      </div>
    </header>
  );
}
