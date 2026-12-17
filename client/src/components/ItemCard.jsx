function formatDate(value) {
  if (!value) return "Date not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date not provided"
    : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function ItemCard({ item, actions }) {
  return (
    <article className="item-card">
      {item.imageUrl ? (
        <img className="item-card-image" src={item.imageUrl} alt={item.itemName} loading="lazy" />
      ) : (
        <div className="item-card-image item-image-placeholder" aria-hidden="true">
          <span>{item.reportType === "Lost" ? "?" : "✓"}</span>
        </div>
      )}
      <div className="item-card-content">
        <div className="item-card-topline">
          <span className={`item-type-badge ${item.reportType === "Lost" ? "lost" : "found"}`}>
            {item.reportType}
          </span>
          <span className={`item-status ${item.status === "Resolved" ? "resolved" : ""}`}>{item.status}</span>
        </div>
        <h2>{item.itemName}</h2>
        <p className="item-description">{item.description}</p>
        <dl className="item-details">
          <div><dt>Category</dt><dd>{item.category}</dd></div>
          <div><dt>Location</dt><dd>{item.campusLocation}</dd></div>
          <div><dt>Incident date</dt><dd>{formatDate(item.incidentDate)}</dd></div>
          <div><dt>Reported by</dt><dd>{item.reportedBy?.name || "Campus member"}</dd></div>
        </dl>
        {actions && <div className="item-card-actions">{actions}</div>}
      </div>
    </article>
  );
}
