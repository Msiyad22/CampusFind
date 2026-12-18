import { Link, useNavigate } from "react-router-dom";
import useAuth from "../auth/useAuth";

const campusHighlights = [
  { icon: "⌖", title: "Explore your campus", description: "Find the spaces that make your university feel like yours.", color: "lavender" },
  { icon: "✳", title: "Meet your community", description: "Your next favorite study buddy or club could be around the corner.", color: "peach" },
  { icon: "↗", title: "Find your next thing", description: "Make room for new events, ideas, and opportunities.", color: "mint" },
];

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link className="brand" to="/dashboard" aria-label="CampusFind dashboard">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>CampusFind</span>
        </Link>
        <div className="account-actions">
          <span className="account-chip"><span className="avatar">{firstName.charAt(0).toUpperCase()}</span><span>{user?.name}</span></span>
          <button className="logout-button" type="button" onClick={handleLogout}>Log out <span aria-hidden="true">↗</span></button>
        </div>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <span className="eyebrow dashboard-eyebrow">YOUR CAMPUS STARTS HERE</span>
            <h1>Good to see you, {firstName}<span className="wave" aria-hidden="true">✦</span></h1>
            <p>You’re all set. Your campus story is just getting started.</p>
          </div>
          <div className="welcome-art" aria-hidden="true">
            <span className="art-sun" />
            <span className="art-building building-one" />
            <span className="art-building building-two" />
            <span className="art-building building-three" />
            <span className="art-ground" />
          </div>
        </div>

        <div className="section-heading">
          <div><span className="eyebrow">A GOOD PLACE TO BEGIN</span><h2>Make campus yours</h2></div>
          <span className="section-caption">A little discovery goes a long way.</span>
        </div>
        <div className="highlight-grid">
          {campusHighlights.map((highlight, index) => (
            <article className="highlight-card" key={highlight.title}>
              <span className={`highlight-icon ${highlight.color}`} aria-hidden="true">{highlight.icon}</span>
              <span className="card-number">0{index + 1}</span>
              <h3>{highlight.title}</h3>
              <p>{highlight.description}</p>
              <span className="card-arrow" aria-hidden="true">↗</span>
            </article>
          ))}
        </div>
        <section className="account-summary">
          <span className="summary-check" aria-hidden="true">✓</span>
          <div><h2>You’re signed in and ready</h2><p>Account: {user?.email}</p></div>
          <span className="summary-role">{user?.role || "student"}</span>
        </section>
        <section className="dashboard-item-links" aria-label="Lost and found">
          <div>
            <span className="eyebrow">LOST &amp; FOUND</span>
            <h2>Need a hand finding something?</h2>
            <p>Browse campus reports or share what you lost or found.</p>
          </div>
          <div className="dashboard-item-actions">
            <Link className="item-button item-button-secondary" to="/items">Browse items</Link>
            <Link className="item-button item-button-primary" to="/report/lost">Report lost</Link>
            <Link className="item-button item-button-secondary" to="/report/found">Report found</Link>
            <Link className="dashboard-reports-link" to="/my-reports">Manage my reports →</Link>
            {user?.role === "admin" && <Link className="dashboard-reports-link" to="/admin">Open admin dashboard →</Link>}
          </div>
        </section>
      </section>
      <footer className="dashboard-footer"><span>CampusFind</span><span>Find your place on campus.</span></footer>
    </main>
  );
}
