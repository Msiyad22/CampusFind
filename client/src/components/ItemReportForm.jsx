import { useState } from "react";
import { ITEM_CATEGORIES, MAX_INCIDENT_DATE } from "../lib/itemConstants";

function toDateInput(value) {
  if (!value) return new Date().toISOString().slice(0, 10);
  return new Date(value).toISOString().slice(0, 10);
}

export default function ItemReportForm({
  initialItem,
  reportType,
  submitLabel,
  isSubmitting,
  error,
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState(() => ({
    itemName: initialItem?.itemName || "",
    description: initialItem?.description || "",
    category: initialItem?.category || "",
    reportType: reportType || initialItem?.reportType || "Lost",
    campusLocation: initialItem?.campusLocation || "",
    incidentDate: toDateInput(initialItem?.incidentDate),
    imageUrl: initialItem?.imageUrl || "",
    status: initialItem?.status || "Open",
  }));
  const isEditing = Boolean(initialItem);

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit({
      ...values,
      itemName: values.itemName.trim(),
      description: values.description.trim(),
      campusLocation: values.campusLocation.trim(),
      imageUrl: values.imageUrl.trim(),
      incidentDate: new Date(`${values.incidentDate}T12:00:00`).toISOString(),
    });
  }

  return (
    <form className="item-report-form" onSubmit={handleSubmit}>
      {error && <div className="form-alert" role="alert">{error}</div>}
      <div className="item-form-grid">
        <label className="item-field item-field-wide">
          <span>Item name</span>
          <input name="itemName" value={values.itemName} onChange={updateField} required minLength={2} maxLength={120} placeholder="What are you reporting?" />
        </label>
        <label className="item-field">
          <span>Category</span>
          <select name="category" value={values.category} onChange={updateField} required>
            <option value="" disabled>Select a category</option>
            {ITEM_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <label className="item-field">
          <span>Report type</span>
          <select name="reportType" value={values.reportType} onChange={updateField} disabled={Boolean(reportType)}>
            <option value="Lost">Lost</option>
            <option value="Found">Found</option>
          </select>
        </label>
        <label className="item-field item-field-wide">
          <span>Description</span>
          <textarea name="description" value={values.description} onChange={updateField} required minLength={5} maxLength={2000} rows={4} placeholder="Add details that could help identify the item." />
        </label>
        <label className="item-field">
          <span>Campus location</span>
          <input name="campusLocation" value={values.campusLocation} onChange={updateField} required maxLength={200} placeholder="Where was it lost or found?" />
        </label>
        <label className="item-field">
          <span>Incident date</span>
          <input type="date" name="incidentDate" value={values.incidentDate} onChange={updateField} required max={MAX_INCIDENT_DATE} />
        </label>
        <label className="item-field item-field-wide">
          <span>Image URL <small>Optional</small></span>
          <input type="url" name="imageUrl" value={values.imageUrl} onChange={updateField} maxLength={2048} placeholder="https://example.com/image.jpg" />
        </label>
        {isEditing && (
          <label className="item-field">
            <span>Report status</span>
            <select name="status" value={values.status} onChange={updateField}>
              <option value="Open">Open</option>
              <option value="Resolved">Resolved</option>
            </select>
          </label>
        )}
      </div>
      <div className="item-form-actions">
        {onCancel && <button className="item-button item-button-secondary" type="button" onClick={onCancel}>Cancel</button>}
        <button className="item-button item-button-primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
