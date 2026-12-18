import { NavLink, useNavigate } from "react-router-dom";
import useAuth from "../auth/useAuth";

const links = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/users", label: "Users" },
  { to: "/admin/items", label: "Reports" },
  { to: "/admin/claims", label: "Claims" },
];

export default function AdminLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <main className="items-shell admin-shell">
      <header className="items-header">
        <NavLink className="brand" to="/admin" aria-label="CampusFind administration"><span className="brand-mark">C</span><span>CampusFind Admin</span></NavLink>
        <nav className="items-nav" aria-label="Administrator navigation">
          {links.map(({ to, label, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `items-nav-link${isActive ? " active" : ""}`}>{label}</NavLink>)}
        </nav>
        <div className="items-account"><span>{user?.name}</span><button type="button" className="items-logout" onClick={() => { logout(); navigate("/login", { replace: true }); }}>Log out</button></div>
      </header>
      <section className="items-main">{children}</section>
      <footer className="dashboard-footer items-footer"><span>CampusFind</span><span>Administrator workspace.</span></footer>
    </main>
  );
}
