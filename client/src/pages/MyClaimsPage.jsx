import { useCallback, useEffect, useReducer } from "react";
import ClaimCard from "../components/ClaimCard";
import ItemLayout from "../components/ItemLayout";
import useAuth from "../auth/useAuth";
import { listMyClaims } from "../lib/claimsApi";

function reducer(state, action) {
  if (action.type === "loaded") return { claims: action.claims, isLoading: false, error: "" };
  if (action.type === "failed") return { ...state, isLoading: false, error: action.error };
  return state;
}

export default function MyClaimsPage() {
  const { token } = useAuth();
  const [state, dispatch] = useReducer(reducer, { claims: [], isLoading: true, error: "" });
  const loadClaims = useCallback(async () => {
    try { dispatch({ type: "loaded", claims: (await listMyClaims(token)).claims || [] }); }
    catch (error) { dispatch({ type: "failed", error: error.message }); }
  }, [token]);
  useEffect(() => { loadClaims(); }, [loadClaims]);

  return (
    <ItemLayout>
      <div className="items-page-heading"><span className="eyebrow">YOUR ACTIVITY</span><h1>My claims</h1><p>Track every ownership claim you have submitted.</p></div>
      {state.error && <div className="form-alert" role="alert">{state.error}</div>}
      {state.isLoading ? <div className="items-state"><span className="loading-spinner" /><p>Loading your claims…</p></div> : state.claims.length ? (
        <div className="claim-card-grid">{state.claims.map((claim) => <ClaimCard key={claim._id} claim={claim} />)}</div>
      ) : !state.error ? <div className="items-state empty-state"><span aria-hidden="true">✦</span><h2>No claims yet</h2><p>Claims you submit for found items will appear here.</p></div> : null}
    </ItemLayout>
  );
}
