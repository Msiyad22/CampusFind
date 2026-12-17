import { useEffect, useRef, useState } from "react";
import { ITEM_CATEGORIES, MAX_INCIDENT_DATE } from "../lib/itemConstants";

const maxImageBytes = 5 * 1024 * 1024;
const allowedImageTypes = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const allowedImageExtensions = new Set(["jpg", "jpeg", "png", "webp"]);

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
    status: initialItem?.status || "Open",
  }));
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [imageError, setImageError] = useState("");
  const imageInput = useRef(null);
  const previewRef = useRef("");
  const isEditing = Boolean(initialItem);
  const currentImage = previewUrl || (!removeExistingImage ? initialItem?.imageUrl : "");

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function chooseImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!allowedImageTypes.has(file.type) && !allowedImageExtensions.has(extension)) {
      setImageError("Choose a JPG, JPEG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }
    if (file.size > maxImageBytes) {
      setImageError("Image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const nextPreview = URL.createObjectURL(file);
    previewRef.current = nextPreview;
    setPreviewUrl(nextPreview);
    setImageFile(file);
    setRemoveExistingImage(false);
    setImageError("");
  }

  function removeImage() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setPreviewUrl("");
    setImageFile(null);
    setRemoveExistingImage(Boolean(initialItem?.imageUrl));
    setImageError("");
    if (imageInput.current) imageInput.current.value = "";
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit({
      ...values,
      itemName: values.itemName.trim(),
      description: values.description.trim(),
      campusLocation: values.campusLocation.trim(),
      incidentDate: new Date(`${values.incidentDate}T12:00:00`).toISOString(),
      imageFile,
      removeImage: removeExistingImage,
    });
  }

  return (
    <form className="item-report-form" onSubmit={handleSubmit}>
      {error && <div className="form-alert" role="alert">{error}</div>}
      {imageError && <div className="form-alert" role="alert">{imageError}</div>}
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
        <div className="item-field item-field-wide">
          <span>Item photo <small>Optional · JPG, PNG, or WebP up to 5 MB</small></span>
          <label className="image-picker">
            <input
              ref={imageInput}
              type="file"
              name="image"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={chooseImage}
              disabled={isSubmitting}
              aria-label="Choose an item photo"
            />
            <span className="image-picker-icon" aria-hidden="true">＋</span>
            <span>{currentImage ? "Choose a replacement image" : "Choose an image"}</span>
            <small>Select a photo from your device</small>
          </label>
          {currentImage && (
            <div className="image-preview">
              <img src={currentImage} alt={`Preview of ${values.itemName || "reported item"}`} />
              <button type="button" className="image-remove-button" onClick={removeImage} disabled={isSubmitting}>
                Remove image
              </button>
            </div>
          )}
          {isSubmitting && imageFile && <span className="image-uploading" aria-live="polite">Uploading your image…</span>}
        </div>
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
          {isSubmitting ? (imageFile ? "Uploading and saving…" : "Saving…") : submitLabel}
        </button>
      </div>
    </form>
  );
}
