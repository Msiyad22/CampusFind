import { useCallback, useEffect, useReducer, useState } from "react";
import ItemCard from "../components/ItemCard";
import ClaimForm from "../components/ClaimForm";
import ItemLayout from "../components/ItemLayout";
import useAuth from "../auth/useAuth";
import { ITEM_CATEGORIES } from "../lib/itemConstants";
import { listItems } from "../lib/itemsApi";
import { createClaim } from "../lib/claimsApi";

function reportsReducer(state, action) {
  switch (action.type) {
    case "loading":
      return { ...state, isLoading: true, error: "" };
    case "loaded":
      return { items: action.items, isLoading: false, error: "" };
    case "failed":
      return { ...state, isLoading: false, error: action.error };
    default:
      return state;
  }
}

export default function BrowseItemsPage() {
  const { token, user } = useAuth();
  const [reports, dispatch] = useReducer(reportsReducer, {
    items: [],
    isLoading: true,
    error: "",
  });
  const [filters, setFilters] = useState({ q: "", category: "", location: "", type: "", status: "", sort: "newest" });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [claimItem, setClaimItem] = useState(null);
  const [claimError, setClaimError] = useState("");
  const [claimSuccess, setClaimSuccess] = useState("");
  const [isSubmittingClaim, setIsSubmittingClaim] = useState(false);

  const loadItems = useCallback(async () => {
    try {
      const result = await listItems(token, appliedFilters);
      dispatch({ type: "loaded", items: result.items || [] });
    } catch (requestError) {
      dispatch({ type: "failed", error: requestError.message });
    }
  }, [appliedFilters, token]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  function updateFilter(event) {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function submitFilters(event) {
    event.preventDefault();
    dispatch({ type: "loading" });
    setAppliedFilters(filters);
  }

  function clearFilters() {
    const empty = { q: "", category: "", location: "", type: "", status: "", sort: "newest" };
    dispatch({ type: "loading" });
    setFilters(empty);
    setAppliedFilters(empty);
  }

  async function submitClaim(ownershipDescription) {
    setIsSubmittingClaim(true);
    setClaimError("");
    try {
      await createClaim(token, claimItem._id, ownershipDescription);
      setClaimItem(null);
      setClaimSuccess("Your claim was submitted for review.");
    } catch (error) {
      setClaimError(error.message);
    } finally {
      setIsSubmittingClaim(false);
    }
  }

  return (
    <ItemLayout>
      <div className="items-page-heading">
        <span className="eyebrow">CAMPUS COMMUNITY</span>
        <h1>Browse lost &amp; found</h1>
        <p>Search recent reports and help an item find its way back.</p>
      </div>
      <form className="items-panel item-filter-form" onSubmit={submitFilters}>
        <label className="item-field search-field">
          <span>Search reports</span>
          <input name="q" value={filters.q} onChange={updateFilter} maxLength={100} placeholder="Search item names or descriptions" />
        </label>
        <label className="item-field">
          <span>Category</span>
          <select name="category" value={filters.category} onChange={updateFilter}>
            <option value="">All categories</option>
            {ITEM_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <label className="item-field">
          <span>Location</span>
          <input name="location" value={filters.location} onChange={updateFilter} maxLength={200} placeholder="Campus location" />
        </label>
        <label className="item-field">
          <span>Type</span>
          <select name="type" value={filters.type} onChange={updateFilter}>
            <option value="">Lost &amp; found</option>
            <option value="Lost">Lost</option>
            <option value="Found">Found</option>
          </select>
        </label>
        <label className="item-field">
          <span>Status</span>
          <select name="status" value={filters.status} onChange={updateFilter}>
            <option value="">All statuses</option>
            <option value="Open">Open</option>
            <option value="Resolved">Resolved</option>
          </select>
        </label>
        <label className="item-field">
          <span>Sort by</span>
          <select name="sort" value={filters.sort} onChange={updateFilter}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
        <div className="filter-actions">
          <button type="submit" className="item-button item-button-primary">Search</button>
          <button type="button" className="item-button item-button-secondary" onClick={clearFilters}>Clear Filters</button>
        </div>
      </form>
      {claimSuccess && <div className="form-success" role="status">{claimSuccess}</div>}
      <div className="items-results-heading">
        <h2>Recent reports</h2>
        {!reports.isLoading && <span>{reports.items.length} {reports.items.length === 1 ? "report" : "reports"}</span>}
      </div>
      {claimItem && <section className="items-panel claim-panel"><ClaimForm item={claimItem} isSubmitting={isSubmittingClaim} error={claimError} onSubmit={submitClaim} onCancel={() => { setClaimItem(null); setClaimError(""); }} /></section>}
      {reports.error && <div className="form-alert" role="alert">{reports.error}</div>}
      {reports.isLoading ? (
        <div className="items-state"><span className="loading-spinner" /><p>Finding reports…</p></div>
      ) : reports.items.length ? (
        <div className="item-card-grid">{reports.items.map((item) => {
          const isReporter = item.reportedBy?._id === user?.id || item.reportedBy?._id === user?._id;
          const canClaim = item.reportType === "Found" && item.status === "Open" && !isReporter;
          return <ItemCard item={item} key={item._id} actions={canClaim ? <button className="item-button item-button-primary" type="button" onClick={() => { setClaimItem(item); setClaimError(""); setClaimSuccess(""); }}>Claim item</button> : null} />;
        })}</div>
      ) : !reports.error ? (
        <div className="items-state empty-state"><span aria-hidden="true">⌕</span><h2>No reports found</h2><p>Try a different search, or clear some filters.</p></div>
      ) : null}
    </ItemLayout>
  );
}
