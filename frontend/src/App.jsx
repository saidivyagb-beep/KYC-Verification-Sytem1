import { useMemo, useState } from "react";
import AuthPanel from "./components/AuthPanel";
import MerchantKYCForm from "./components/MerchantKYCForm";
import ReviewerDashboard from "./components/ReviewerDashboard";

const AUTH_STORAGE_KEY = "kyc_app_auth";

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function App() {
  const [auth, setAuth] = useState(() => readStoredAuth());

  const token = auth?.token || "";
  const user = auth?.user || null;

  const roleTitle = useMemo(() => {
    if (!user?.role) {
      return "";
    }
    return user.role === "merchant" ? "Merchant Panel" : "Reviewer Panel";
  }, [user]);

  const handleAuthSuccess = (authResponse) => {
    const payload = {
      token: authResponse.token,
      user: authResponse.user
    };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
    setAuth(payload);
  };

  const logout = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setAuth(null);
  };

  return (
    <main className="relative min-h-screen overflow-x-hidden px-4 py-8 sm:px-6">
      <div className="pointer-events-none absolute left-[-120px] top-[18%] h-72 w-72 rounded-full bg-cyan-200/40 blur-3xl" />
      <div className="pointer-events-none absolute right-[-140px] top-16 h-80 w-80 rounded-full bg-blue-200/35 blur-3xl" />

      {!token ? (
        <div className="mx-auto max-w-6xl animate-rise-in">
          <AuthPanel onAuthSuccess={handleAuthSuccess} />
        </div>
      ) : (
        <div className="relative mx-auto max-w-6xl space-y-6 animate-rise-in">
          <header className="ui-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                  KYC Verification Workspace
                </h1>
                <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
                  Manage onboarding, track document workflow, and make review decisions
                  with full state control.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                    {roleTitle}
                  </span>
                  <span className="rounded-full bg-cyan-100 px-3 py-1 text-xs font-semibold text-cyan-700">
                    @{user?.username}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700">
                    {user?.role}
                  </span>
                </div>
              </div>
              <button type="button" onClick={logout} className="ui-btn-ghost">
                Logout
              </button>
            </div>
          </header>

          {user?.role === "merchant" ? (
            <MerchantKYCForm token={token} />
          ) : (
            <ReviewerDashboard token={token} />
          )}
        </div>
      )}
    </main>
  );
}
