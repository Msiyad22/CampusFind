function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date not available" : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function ClaimCard({ claim, received, isBusy, onApprove, onReject, onReturn }) {
  const item = claim.item;
  return (
    <article className="claim-card">
      <div className="claim-card-heading">
        <div><span className="eyebrow">{received ? "CLAIM RECEIVED" : "MY CLAIM"}</span><h2>{item?.itemName || "Item report"}</h2></div>
        <span className={`claim-status ${claim.status.toLowerCase()}`}>{claim.status}</span>
      </div>
      <p className="claim-card-meta">Submitted {formatDate(claim.createdAt)} · {item?.campusLocation || "Campus location unavailable"}</p>
      {received && <p className="claimant-name">Claimant: {claim.claimant?.name || "Campus member"}</p>}
      <div className="claim-details"><strong>Ownership details</strong><p>{claim.ownershipDescription}</p></div>
      {received && claim.status === "Pending" && (
        <div className="item-card-actions">
          <button className="item-button item-button-primary" type="button" onClick={onApprove} disabled={isBusy}>Approve</button>
          <button className="item-button item-button-secondary" type="button" onClick={onReject} disabled={isBusy}>Reject</button>
        </div>
      )}
      {received && claim.status === "Approved" && (
        <div className="item-card-actions">
          <button className="item-button item-button-primary" type="button" onClick={onReturn} disabled={isBusy}>Mark as returned</button>
        </div>
      )}
    </article>
  );
}
