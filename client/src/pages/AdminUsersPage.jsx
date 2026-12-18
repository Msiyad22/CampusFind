import { useCallback, useEffect, useState } from "react";
import AdminLayout from "../components/AdminLayout";
import useAuth from "../auth/useAuth";
import { listAdminUsers, updateUserStatus } from "../lib/adminApi";

export default function AdminUsersPage() {
  const { token } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", users: [], success: "" });
  const load = useCallback(() => listAdminUsers(token).then(({ data }) => setState({ loading: false, error: "", users: data.users || [], success: "" })).catch((error) => setState((current) => ({ ...current, loading: false, error: error.message }))), [token]);
  useEffect(() => { load(); }, [load]);
  async function toggle(user) { const active = user.isActive !== false; if (!window.confirm(`${active ? "Deactivate" : "Reactivate"} ${user.name}?`)) return; try { await updateUserStatus(token, user._id, !active); setState((current) => ({ ...current, success: `User ${active ? "deactivated" : "reactivated"}.` })); await load(); } catch (error) { setState((current) => ({ ...current, error: error.message })); } }
  return <AdminLayout><div className="items-page-heading"><span className="eyebrow">PEOPLE</span><h1>User management</h1><p>Review account access across the campus community.</p></div>{state.success && <div className="form-success" role="status">{state.success}</div>}{state.error && <div className="form-alert" role="alert">{state.error}</div>}{state.loading ? <div className="items-state"><span className="loading-spinner" /><p>Loading users…</p></div> : state.users.length ? <div className="admin-list">{state.users.map((user) => { const active = user.isActive !== false; return <article className="admin-row" key={user._id}><div><strong>{user.name}</strong><span>{user.email} · {user.role}</span></div><div className="admin-row-actions"><span className={`claim-status ${active ? "approved" : "rejected"}`}>{active ? "Active" : "Inactive"}</span><button className="item-button item-button-secondary" type="button" onClick={() => toggle(user)}>{active ? "Deactivate" : "Reactivate"}</button></div></article>; })}</div> : !state.error ? <div className="items-state empty-state"><h2>No users found</h2></div> : null}</AdminLayout>;
}
