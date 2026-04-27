import { useEffect, useState } from "react";
import { apiRequest } from "../api";

function DocumentLink({ href, label }) {
  if (!href) {
    return <span className="text-slate-400">{label}: N/A</span>;
  }

  return (
    <a className="font-semibold text-cyan-700 underline underline-offset-2" href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  );
}

export default function ReviewerDashboard({ token }) {
  const [submissions, setSubmissions] = useState([]);
  const [metrics, setMetrics] = useState({
    submissions_in_queue: 0,
    average_time_in_queue_hours: 0,
    approval_rate_last_7_days: 0
  });
  const [expandedId, setExpandedId] = useState(null);
  const [reasons, setReasons] = useState({});
  const [loadingIds, setLoadingIds] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchDashboard = async () => {
    const response = await apiRequest("/reviewer/dashboard/", { token });
    setSubmissions(response);
  };

  const fetchMetrics = async () => {
    const response = await apiRequest("/reviewer/metrics/", { token });
    setMetrics(response);
  };

  useEffect(() => {
    const boot = async () => {
      try {
        await Promise.all([fetchDashboard(), fetchMetrics()]);
      } catch (requestError) {
        setError(requestError.message);
      }
    };
    boot();
  }, [token]);

  const runDecision = async (submissionId, actionType) => {
    try {
      setError("");
      setMessage("");
      setLoadingIds((prev) => ({ ...prev, [submissionId]: true }));

      await apiRequest(`/submissions/${submissionId}/start-review/`, {
        method: "POST",
        token
      });

      if (actionType === "approve") {
        await apiRequest(`/submissions/${submissionId}/approve/`, {
          method: "POST",
          token
        });
      } else if (actionType === "reject") {
        await apiRequest(`/submissions/${submissionId}/reject/`, {
          method: "POST",
          token,
          body: { reason: reasons[submissionId] || "Rejected by reviewer." }
        });
      } else if (actionType === "more_info") {
        await apiRequest(`/submissions/${submissionId}/request-more-info/`, {
          method: "POST",
          token,
          body: { reason: reasons[submissionId] || "Please share additional details." }
        });
      }

      setMessage(`Submission #${submissionId} updated.`);
      await Promise.all([fetchDashboard(), fetchMetrics()]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoadingIds((prev) => ({ ...prev, [submissionId]: false }));
    }
  };

  const setReason = (submissionId, value) => {
    setReasons((prev) => ({ ...prev, [submissionId]: value }));
  };

  return (
    <section className="ui-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Reviewer Dashboard</h2>
          <p className="mt-1 text-sm text-slate-600">
            Prioritized queue for submitted applications with quick decisions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => Promise.all([fetchDashboard(), fetchMetrics()])}
          className="ui-btn-ghost"
        >
          Refresh
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="ui-card-soft p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Submissions In Queue
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{metrics.submissions_in_queue}</p>
        </div>
        <div className="ui-card-soft p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Average Time In Queue
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {metrics.average_time_in_queue_hours}h
          </p>
        </div>
        <div className="ui-card-soft p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Approval Rate (7 Days)
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {metrics.approval_rate_last_7_days}%
          </p>
        </div>
      </div>

      {message ? <p className="ui-alert-success mt-4">{message}</p> : null}
      {error ? <p className="ui-alert-error mt-4">{error}</p> : null}

      <div className="mt-6 space-y-4">
        {submissions.length === 0 ? (
          <p className="ui-card-soft border-dashed p-4 text-sm text-slate-600">
            No submitted applications in queue.
          </p>
        ) : (
          submissions.map((submission) => (
            <article
              key={submission.id}
              className={`rounded-2xl border bg-white p-4 sm:p-5 ${
                submission.at_risk ? "border-amber-300 bg-amber-50/60" : "border-slate-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">
                    #{submission.id} {submission.business_name || "Unknown business"}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Merchant #{submission.merchant_id} | Submitted: {submission.submitted_at}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                    submission.at_risk
                      ? "bg-amber-200 text-amber-900"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {submission.at_risk ? "SLA At Risk" : "Within SLA"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setExpandedId((prev) => (prev === submission.id ? null : submission.id))}
                className="ui-btn-ghost mt-3 px-3 py-2 text-xs"
              >
                {expandedId === submission.id ? "Hide Details" : "View Details"}
              </button>

              {expandedId === submission.id ? (
                <div className="ui-card-soft mt-3 grid grid-cols-1 gap-2 p-3 text-sm md:grid-cols-2">
                  <p>
                    <span className="font-semibold text-slate-700">Name:</span>{" "}
                    {submission.personal_name || "-"}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700">Email:</span>{" "}
                    {submission.personal_email || "-"}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700">Phone:</span>{" "}
                    {submission.personal_phone || "-"}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700">Business Type:</span>{" "}
                    {submission.business_type || "-"}
                  </p>
                  <p className="md:col-span-2">
                    <span className="font-semibold text-slate-700">Monthly Volume:</span>{" "}
                    {submission.monthly_volume || "-"}
                  </p>
                  <p className="md:col-span-2">
                    <span className="font-semibold text-slate-700">Documents:</span>{" "}
                    <DocumentLink href={submission.pan_document} label="PAN" /> {" | "}
                    <DocumentLink href={submission.aadhaar_document} label="Aadhaar" /> {" | "}
                    <DocumentLink href={submission.bank_statement} label="Bank Statement" />
                  </p>
                </div>
              ) : null}

              <div className="mt-3">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Reason (for reject or more info)
                </label>
                <textarea
                  value={reasons[submission.id] || ""}
                  onChange={(event) => setReason(submission.id, event.target.value)}
                  placeholder="Add a brief reason before rejecting or requesting more information."
                  className="ui-textarea"
                  rows={2}
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => runDecision(submission.id, "approve")}
                  disabled={loadingIds[submission.id]}
                  className="ui-btn-success"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => runDecision(submission.id, "reject")}
                  disabled={loadingIds[submission.id]}
                  className="ui-btn-danger"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => runDecision(submission.id, "more_info")}
                  disabled={loadingIds[submission.id]}
                  className="ui-btn-warning"
                >
                  Request More Info
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
