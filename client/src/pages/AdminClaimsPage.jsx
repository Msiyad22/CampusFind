import { useEffect, useState } from "react";
import AdminLayout from "../components/AdminLayout";
import useAuth from "../auth/useAuth";
import { listAdminClaims } from "../lib/adminApi";

export default function AdminClaimsPage() {
  const { token } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", claims: [] });
  useEffect(() => { listAdminClaims(token).then(({ data }) => setState({ loading: false, error: "", claims: data.claims || [] })).catch((error) => setState({ loading: false, error: error.message, claims: [] })); }, [token]);
  return <AdminLayout><div className="items-page-heading"><span className="eyebrow">OVERSIGHT</span><h1>Claim monitoring</h1><p>Review claim activity without changing the existing reporter workflow.</p></div>{state.error && <div className="form-alert" role="alert">{state.error}</div>}{state.loading ? <div className="items-state"><span className="loading-spinner" /><p>Loading claims…</p></div> : state.claims.length ? <div className="admin-list">{state.claims.map((claim) => <article className="admin-row" key={claim._id}><div><strong>{claim.item?.itemName || "Item report"}</strong><span>{claim.claimant?.name || "Campus member"} · {claim.item?.reportedBy?.name || "Reporter"}</span></div><span className={`claim-status ${claim.status.toLowerCase()}`}>{claim.status}</span></article>)}</div> : !state.error ? <div className="items-state empty-state"><h2>No claims found</h2></div> : null}</AdminLayout>;
}
