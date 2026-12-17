import { useCallback, useEffect, useReducer, useState } from "react";
import ClaimCard from "../components/ClaimCard";
import ItemLayout from "../components/ItemLayout";
import useAuth from "../auth/useAuth";
import { approveClaim, listReceivedClaims, rejectClaim, returnClaim } from "../lib/claimsApi";

function reducer(state, action) {
  if (action.type === "loaded") return { claims: action.claims, isLoading: false, error: "" };
  if (action.type === "failed") return { ...state, isLoading: false, error: action.error };
  return state;
}

export default function ReceivedClaimsPage() {
  const { token } = useAuth();
  const [state, dispatch] = useReducer(reducer, { claims: [], isLoading: true, error: "" });
  const [busyId, setBusyId] = useState("");
  const loadClaims = useCallback(async () => {
    try { dispatch({ type: "loaded", claims: (await listReceivedClaims(token)).claims || [] }); }
    catch (error) { dispatch({ type: "failed", error: error.message }); }
  }, [token]);
  useEffect(() => { loadClaims(); }, [loadClaims]);

  async function updateClaim(id, action) {
    setBusyId(id); dispatch({ type: "failed", error: "" });
    try { await action(token, id); await loadClaims(); }
    catch (error) { dispatch({ type: "failed", error: error.message }); }
    finally { setBusyId(""); }
  }

  return (
    <ItemLayout>
      <div className="items-page-heading"><span className="eyebrow">REPORTER TOOLS</span><h1>Received claims</h1><p>Review ownership details and complete your found-item handoffs.</p></div>
      {state.error && <div className="form-alert" role="alert">{state.error}</div>}
      {state.isLoading ? <div className="items-state"><span className="loading-spinner" /><p>Loading received claims…</p></div> : state.claims.length ? (
        <div className="claim-card-grid">{state.claims.map((claim) => <ClaimCard key={claim._id} claim={claim} received isBusy={busyId === claim._id} onApprove={() => updateClaim(claim._id, approveClaim)} onReject={() => updateClaim(claim._id, rejectClaim)} onReturn={() => updateClaim(claim._id, returnClaim)} />)}</div>
      ) : !state.error ? <div className="items-state empty-state"><span aria-hidden="true">✦</span><h2>No claims received</h2><p>Claims for your found-item reports will appear here.</p></div> : null}
    </ItemLayout>
  );
}
