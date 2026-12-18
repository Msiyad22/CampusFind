import { useEffect, useState } from "react";
import AdminLayout from "../components/AdminLayout";
import useAuth from "../auth/useAuth";
import { getAdminStats } from "../lib/adminApi";

const cards = [
  ["totalUsers", "Registered users"], ["lostItems", "Lost reports"], ["foundItems", "Found reports"], ["pendingClaims", "Pending claims"], ["resolvedItems", "Resolved items"],
];

export default function AdminDashboardPage() {
  const { token } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", stats: null });
  useEffect(() => { getAdminStats(token).then(({ stats }) => setState({ loading: false, error: "", stats })).catch((error) => setState({ loading: false, error: error.message, stats: null })); }, [token]);
  return <AdminLayout><div className="items-page-heading"><span className="eyebrow">ADMINISTRATION</span><h1>Campus overview</h1><p>Monitor people, reports, and claim activity across CampusFind.</p></div>{state.error && <div className="form-alert" role="alert">{state.error}</div>}{state.loading ? <div className="items-state"><span className="loading-spinner" /><p>Loading dashboard…</p></div> : state.stats ? <div className="admin-stat-grid">{cards.map(([key, label]) => <article className="admin-stat-card" key={key}><span>{label}</span><strong>{state.stats[key]}</strong></article>)}</div> : null}</AdminLayout>;
}
