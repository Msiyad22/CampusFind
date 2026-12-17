import { Link } from "react-router-dom";

export default function AuthLayout({ children, mode }) {
  return (
    <main className="auth-shell">
      <section className="welcome-panel" aria-label="CampusFind introduction">
        <Link className="brand brand-light" to="/" aria-label="CampusFind home">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>CampusFind</span>
        </Link>
        <div className="welcome-copy">
          <span className="eyebrow">YOUR CAMPUS, CONNECTED</span>
          <h1>Find your place<br />on campus.</h1>
          <p>Discover the people, places, and opportunities that make student life yours.</p>
          <div className="welcome-note">
            <span className="note-icon" aria-hidden="true">✦</span>
            <span>A little closer to everything campus has to offer.</span>
          </div>
        </div>
        <span className="panel-orbit orbit-one" aria-hidden="true" />
        <span className="panel-orbit orbit-two" aria-hidden="true" />
        <p className="panel-footer">Made for campus life <span aria-hidden="true">·</span> © 2026 CampusFind</p>
      </section>

      <section className="form-panel">
        <div className="mobile-brand">
          <Link className="brand" to="/" aria-label="CampusFind home">
            <span className="brand-mark" aria-hidden="true">C</span>
            <span>CampusFind</span>
          </Link>
        </div>
        <div className="auth-content">
          {children}
          <p className="auth-switch">
            {mode === "login" ? "New to CampusFind?" : "Already have an account?"}{" "}
            <Link to={mode === "login" ? "/register" : "/login"}>
              {mode === "login" ? "Create an account" : "Log in"}
            </Link>
          </p>
        </div>
        <p className="form-footer">Your campus journey starts here.</p>
      </section>
    </main>
  );
}
