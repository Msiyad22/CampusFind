import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import useAuth from "../auth/useAuth";
import ItemLayout from "../components/ItemLayout";
import ItemReportForm from "../components/ItemReportForm";
import { createItem } from "../lib/itemsApi";

export default function ReportItemPage() {
  const { type } = useParams();
  const reportType = type === "found" ? "Found" : "Lost";
  const { token } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(values) {
    setError("");
    setIsSubmitting(true);
    try {
      await createItem(token, values);
      navigate("/my-reports", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ItemLayout>
      <div className="items-page-heading">
        <span className="eyebrow">{reportType === "Lost" ? "MISSING SOMETHING?" : "FOUND SOMETHING?"}</span>
        <h1>Report a {reportType.toLowerCase()} item</h1>
        <p>Share a few details so your campus community can help.</p>
      </div>
      <section className="items-panel report-panel">
        <ItemReportForm
          reportType={reportType}
          submitLabel={`Submit ${reportType.toLowerCase()} report`}
          isSubmitting={isSubmitting}
          error={error}
          onSubmit={handleSubmit}
        />
      </section>
    </ItemLayout>
  );
}
