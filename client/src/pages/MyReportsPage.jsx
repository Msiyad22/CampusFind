import { useCallback, useEffect, useReducer, useState } from "react";
import ItemCard from "../components/ItemCard";
import ItemLayout from "../components/ItemLayout";
import ItemReportForm from "../components/ItemReportForm";
import useAuth from "../auth/useAuth";
import { deleteItem, listMyItems, removeItemImage, updateItem } from "../lib/itemsApi";

function reportsReducer(state, action) {
  switch (action.type) {
    case "loaded":
      return { items: action.items, isLoading: false, error: "" };
    case "failed":
      return { ...state, isLoading: false, error: action.error };
    case "replace":
      return { ...state, items: action.items };
    case "error":
      return { ...state, error: action.error };
    default:
      return state;
  }
}

export default function MyReportsPage() {
  const { token } = useAuth();
  const [reports, dispatch] = useReducer(reportsReducer, {
    items: [],
    isLoading: true,
    error: "",
  });
  const [editingItem, setEditingItem] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadItems = useCallback(async () => {
    try {
      const result = await listMyItems(token);
      dispatch({ type: "loaded", items: result.items || [] });
    } catch (requestError) {
      dispatch({ type: "failed", error: requestError.message });
    }
  }, [token]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  async function handleSave(values) {
    if (!editingItem) return;
    dispatch({ type: "error", error: "" });
    setIsSaving(true);
    try {
      const result = await updateItem(token, editingItem._id, values);
      if (values.removeImage && !values.imageFile) {
        await removeItemImage(token, editingItem._id);
        result.item.imageUrl = undefined;
      }
      dispatch({
        type: "replace",
        items: reports.items.map((item) => item._id === editingItem._id ? result.item : item),
      });
      setEditingItem(null);
    } catch (requestError) {
      await loadItems();
      dispatch({ type: "error", error: requestError.message });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(`Delete the report for “${item.itemName}”? This cannot be undone.`)) return;
    dispatch({ type: "error", error: "" });
    try {
      await deleteItem(token, item._id);
      dispatch({ type: "replace", items: reports.items.filter((entry) => entry._id !== item._id) });
      if (editingItem?._id === item._id) setEditingItem(null);
    } catch (requestError) {
      dispatch({ type: "error", error: requestError.message });
    }
  }

  return (
    <ItemLayout>
      <div className="items-page-heading">
        <span className="eyebrow">YOUR ACTIVITY</span>
        <h1>My reports</h1>
        <p>Manage your lost and found reports in one place.</p>
      </div>
      {reports.error && !editingItem && <div className="form-alert my-reports-alert" role="alert">{reports.error}</div>}
      {editingItem && (
        <section className="items-panel edit-report-panel">
          <div className="items-results-heading"><h2>Edit report</h2></div>
          <ItemReportForm
            key={editingItem._id}
            initialItem={editingItem}
            submitLabel="Save changes"
            isSubmitting={isSaving}
            error={reports.error}
            onSubmit={handleSave}
            onCancel={() => { setEditingItem(null); dispatch({ type: "error", error: "" }); }}
          />
        </section>
      )}
      {reports.isLoading ? (
        <div className="items-state"><span className="loading-spinner" /><p>Loading your reports…</p></div>
      ) : reports.items.length ? (
        <div className="item-card-grid">{reports.items.map((item) => (
          <ItemCard
            item={item}
            key={item._id}
            actions={
              <>
                <button className="item-button item-button-secondary" type="button" onClick={() => { setEditingItem(item); dispatch({ type: "error", error: "" }); }}>Edit report</button>
                <button className="item-button item-button-danger" type="button" onClick={() => handleDelete(item)}>Delete</button>
              </>
            }
          />
        ))}</div>
      ) : !reports.error ? (
        <div className="items-state empty-state"><span aria-hidden="true">✦</span><h2>No reports yet</h2><p>When you report a lost or found item, it will appear here.</p></div>
      ) : null}
    </ItemLayout>
  );
}
