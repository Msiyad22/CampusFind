import { useState } from "react";

export default function ClaimForm({ item, isSubmitting, error, onSubmit, onCancel }) {
  const [ownershipDescription, setOwnershipDescription] = useState("");

  function submit(event) {
    event.preventDefault();
    onSubmit(ownershipDescription);
  }

  return (
    <form className="claim-form" onSubmit={submit}>
      <div className="items-results-heading">
        <div><span className="eyebrow">OWNERSHIP VERIFICATION</span><h2>Claim {item.itemName}</h2></div>
      </div>
      <p className="claim-form-intro">Tell the reporter details only the rightful owner would know.</p>
      <label className="item-field claim-description-field">
        <span>Why is this yours?</span>
        <textarea
          value={ownershipDescription}
          onChange={(event) => setOwnershipDescription(event.target.value)}
          minLength={10}
          maxLength={2000}
          required
          rows={5}
          placeholder="Describe identifying marks, contents, or other ownership details"
        />
      </label>
      {error && <div className="form-alert" role="alert">{error}</div>}
      <div className="claim-form-actions">
        <button className="item-button item-button-primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Submitting…" : "Submit claim"}
        </button>
        <button className="item-button item-button-secondary" type="button" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
      </div>
    </form>
  );
}
