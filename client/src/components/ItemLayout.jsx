import { NavLink, useNavigate } from "react-router-dom";
import useAuth from "../auth/useAuth";
import NotificationBell from "./NotificationBell";

const links = [
  { to: "/dashboard", label: "Dashboard", end: true },
  { to: "/items", label: "Browse items" },
  { to: "/report/lost", label: "Report lost" },
  { to: "/report/found", label: "Report found" },
  { to: "/my-reports", label: "My reports" },
  { to: "/my-claims", label: "My claims" },
  { to: "/received-claims", label: "Received claims" },
];

export default function ItemLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <main className="items-shell">
      <header className="items-header">
        <NavLink className="brand" to="/dashboard" aria-label="CampusFind dashboard">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>CampusFind</span>
        </NavLink>
        <nav className="items-nav" aria-label="Main navigation">
          {links.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `items-nav-link${isActive ? " active" : ""}`}>
              {label}
            </NavLink>
          ))}
          {user?.role === "admin" && <NavLink to="/admin" className={({ isActive }) => `items-nav-link${isActive ? " active" : ""}`}>Admin</NavLink>}
        </nav>
        <div className="items-account">
          <NotificationBell />
          <span>{user?.name}</span>
          <button type="button" className="items-logout" onClick={handleLogout}>Log out</button>
        </div>
      </header>
      <section className="items-main">{children}</section>
      <footer className="dashboard-footer items-footer">
        <span>CampusFind</span><span>Find your place on campus.</span>
      </footer>
    </main>
  );
}
