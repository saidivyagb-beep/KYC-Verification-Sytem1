import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api";

const initialFormState = {
  personal_name: "",
  personal_email: "",
  personal_phone: "",
  business_name: "",
  business_type: "",
  monthly_volume: ""
};

function EditableStateBadge({ state }) {
  const colorClasses = {
    draft: "bg-slate-900 text-white",
    submitted: "bg-amber-100 text-amber-800",
    under_review: "bg-blue-100 text-blue-700",
    approved: "bg-emerald-100 text-emerald-700",
    rejected: "bg-rose-100 text-rose-700",
    more_info_requested: "bg-orange-100 text-orange-700"
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
        colorClasses[state] || "bg-slate-100 text-slate-700"
      }`}
    >
      {state || "draft"}
    </span>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      {children}
    </div>
  );
}

export default function MerchantKYCForm({ token }) {
  const [submissions, setSubmissions] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [submissionState, setSubmissionState] = useState("draft");
  const [formValues, setFormValues] = useState(initialFormState);
  const [files, setFiles] = useState({
    pan_document: null,
    aadhaar_document: null,
    bank_statement: null
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const canEdit = useMemo(
    () => ["draft", "more_info_requested"].includes(submissionState),
    [submissionState]
  );

  const refreshSubmissions = async () => {
    const response = await apiRequest("/submissions/", { token });
    setSubmissions(response);
    return response;
  };

  const hydrateFromSubmission = (submission) => {
    setSelectedId(submission.id);
    setSubmissionState(submission.state);
    setFormValues({
      personal_name: submission.personal_name || "",
      personal_email: submission.personal_email || "",
      personal_phone: submission.personal_phone || "",
      business_name: submission.business_name || "",
      business_type: submission.business_type || "",
      monthly_volume: submission.monthly_volume || ""
    });
    setFiles({
      pan_document: null,
      aadhaar_document: null,
      bank_statement: null
    });
  };

  useEffect(() => {
    const boot = async () => {
      try {
        setLoading(true);
        const all = await refreshSubmissions();
        const preferred = all.find((item) =>
          ["draft", "more_info_requested"].includes(item.state)
        );
        if (preferred) {
          hydrateFromSubmission(preferred);
        }
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setLoading(false);
      }
    };

    boot();
  }, [token]);

  const onFieldChange = (event) => {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
  };

  const onFileChange = (event) => {
    const { name, files: selectedFiles } = event.target;
    setFiles((prev) => ({ ...prev, [name]: selectedFiles[0] || null }));
  };

  const createDraftIfNeeded = async () => {
    if (selectedId) {
      return selectedId;
    }

    const created = await apiRequest("/submissions/", {
      method: "POST",
      token,
      body: {}
    });
    setSelectedId(created.id);
    setSubmissionState(created.state);
    return created.id;
  };

  const persistDraft = async () => {
    const id = await createDraftIfNeeded();
    const payload = new FormData();

    Object.entries(formValues).forEach(([key, value]) => {
      if (key === "monthly_volume" && value === "") {
        return;
      }
      payload.append(key, value);
    });
    Object.entries(files).forEach(([key, file]) => {
      if (file) {
        payload.append(key, file);
      }
    });

    const updated = await apiRequest(`/submissions/${id}/`, {
      method: "PATCH",
      token,
      body: payload,
      isFormData: true
    });

    setSubmissionState(updated.state);
    await refreshSubmissions();
    return id;
  };

  const saveDraft = async () => {
    try {
      setLoading(true);
      setMessage("");
      setError("");
      await persistDraft();
      setMessage("Draft saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const submitKyc = async () => {
    try {
      setLoading(true);
      setMessage("");
      setError("");
      const id = await persistDraft();
      const submitted = await apiRequest(`/submissions/${id}/submit/`, {
        method: "POST",
        token
      });
      setSubmissionState(submitted.state);
      setMessage("KYC submitted successfully.");
      await refreshSubmissions();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const createNewDraft = () => {
    setSelectedId(null);
    setSubmissionState("draft");
    setFormValues(initialFormState);
    setFiles({
      pan_document: null,
      aadhaar_document: null,
      bank_statement: null
    });
    setMessage("New draft initialized locally. Click Save Draft.");
    setError("");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
      <section className="ui-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Merchant KYC Form</h2>
            <p className="mt-1 text-sm text-slate-600">
              Complete all details, upload required docs, then submit.
            </p>
          </div>
          <EditableStateBadge state={submissionState} />
        </div>

        {message ? <p className="ui-alert-success mt-4">{message}</p> : null}
        {error ? <p className="ui-alert-error mt-4">{error}</p> : null}

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Full Name">
            <input
              name="personal_name"
              value={formValues.personal_name}
              onChange={onFieldChange}
              placeholder="Enter legal full name"
              className="ui-input"
              disabled={!canEdit || loading}
            />
          </Field>
          <Field label="Email">
            <input
              name="personal_email"
              type="email"
              value={formValues.personal_email}
              onChange={onFieldChange}
              placeholder="name@company.com"
              className="ui-input"
              disabled={!canEdit || loading}
            />
          </Field>
          <Field label="Phone">
            <input
              name="personal_phone"
              value={formValues.personal_phone}
              onChange={onFieldChange}
              placeholder="Enter contact number"
              className="ui-input"
              disabled={!canEdit || loading}
            />
          </Field>
          <Field label="Business Name">
            <input
              name="business_name"
              value={formValues.business_name}
              onChange={onFieldChange}
              placeholder="Registered business name"
              className="ui-input"
              disabled={!canEdit || loading}
            />
          </Field>
          <Field label="Business Type">
            <input
              name="business_type"
              value={formValues.business_type}
              onChange={onFieldChange}
              placeholder="Example: Retail, SaaS, Services"
              className="ui-input"
              disabled={!canEdit || loading}
            />
          </Field>
          <Field label="Monthly Volume">
            <input
              name="monthly_volume"
              value={formValues.monthly_volume}
              onChange={onFieldChange}
              placeholder="Estimated monthly transaction volume"
              className="ui-input"
              disabled={!canEdit || loading}
            />
          </Field>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Document Uploads
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="ui-card-soft p-3 text-sm text-slate-700">
              <p className="font-semibold">PAN Document</p>
              <input
                type="file"
                name="pan_document"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={onFileChange}
                className="ui-file"
                disabled={!canEdit || loading}
              />
              <p className="mt-2 text-xs text-slate-500">
                {files.pan_document ? files.pan_document.name : "PDF/JPG/PNG, up to 5MB"}
              </p>
            </label>
            <label className="ui-card-soft p-3 text-sm text-slate-700">
              <p className="font-semibold">Aadhaar Document</p>
              <input
                type="file"
                name="aadhaar_document"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={onFileChange}
                className="ui-file"
                disabled={!canEdit || loading}
              />
              <p className="mt-2 text-xs text-slate-500">
                {files.aadhaar_document
                  ? files.aadhaar_document.name
                  : "PDF/JPG/PNG, up to 5MB"}
              </p>
            </label>
            <label className="ui-card-soft p-3 text-sm text-slate-700">
              <p className="font-semibold">Bank Statement</p>
              <input
                type="file"
                name="bank_statement"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={onFileChange}
                className="ui-file"
                disabled={!canEdit || loading}
              />
              <p className="mt-2 text-xs text-slate-500">
                {files.bank_statement ? files.bank_statement.name : "PDF/JPG/PNG, up to 5MB"}
              </p>
            </label>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={saveDraft}
            disabled={!canEdit || loading}
            className="ui-btn-primary"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={submitKyc}
            disabled={!canEdit || loading}
            className="ui-btn-secondary"
          >
            Submit KYC
          </button>
          <button
            type="button"
            onClick={createNewDraft}
            disabled={loading}
            className="ui-btn-ghost"
          >
            New Draft
          </button>
        </div>
      </section>

      <section className="ui-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-bold text-slate-900">My Submissions</h3>
          <button type="button" onClick={refreshSubmissions} className="ui-btn-ghost px-3 py-2 text-xs">
            Refresh
          </button>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Re-open any submission to review or continue editing.
        </p>

        <div className="mt-4 max-h-[32rem] space-y-2.5 overflow-y-auto pr-1">
          {submissions.length === 0 ? (
            <p className="ui-card-soft p-4 text-sm text-slate-500">No submissions yet.</p>
          ) : (
            submissions.map((submission) => (
              <button
                type="button"
                key={submission.id}
                onClick={() => hydrateFromSubmission(submission)}
                className={`w-full rounded-xl border p-3 text-left transition-all ${
                  selectedId === submission.id
                    ? "border-cyan-300 bg-cyan-50 shadow-sm"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-800">
                    #{submission.id} {submission.business_name || "Untitled"}
                  </p>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    {submission.state}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
