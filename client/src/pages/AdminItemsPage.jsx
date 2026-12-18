import { useCallback, useEffect, useState } from "react";
import AdminLayout from "../components/AdminLayout";
import useAuth from "../auth/useAuth";
import { deleteAdminItem, listAdminItems } from "../lib/adminApi";

export default function AdminItemsPage() {
  const { token } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", items: [], success: "" });
  const load = useCallback(() => listAdminItems(token).then(({ data }) => setState({ loading: false, error: "", items: data.items || [], success: "" })).catch((error) => setState((current) => ({ ...current, loading: false, error: error.message }))), [token]);
  useEffect(() => { load(); }, [load]);
  async function remove(item) { if (!window.confirm(`Remove the report for “${item.itemName}” from public listings? Its claim history will be retained.`)) return; try { await deleteAdminItem(token, item._id); setState((current) => ({ ...current, success: "Report removed from public listings." })); await load(); } catch (error) { setState((current) => ({ ...current, error: error.message })); } }
  return <AdminLayout><div className="items-page-heading"><span className="eyebrow">MODERATION</span><h1>Item reports</h1><p>Review and remove inappropriate lost-and-found reports.</p></div>{state.success && <div className="form-success" role="status">{state.success}</div>}{state.error && <div className="form-alert" role="alert">{state.error}</div>}{state.loading ? <div className="items-state"><span className="loading-spinner" /><p>Loading reports…</p></div> : state.items.length ? <div className="admin-list">{state.items.map((item) => <article className="admin-row" key={item._id}><div><strong>{item.itemName}</strong><span>{item.reportType} · {item.status} · {item.moderationStatus || "Active"} · {item.reportedBy?.name || "Campus member"}</span></div>{item.moderationStatus === "Removed" ? <span className="claim-status rejected">Removed</span> : <button className="item-button item-button-danger" type="button" onClick={() => remove(item)}>Remove report</button>}</article>)}</div> : !state.error ? <div className="items-state empty-state"><h2>No reports found</h2></div> : null}</AdminLayout>;
}
