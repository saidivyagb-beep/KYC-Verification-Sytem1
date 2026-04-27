import { useState } from "react";
import { apiRequest } from "../api";

const defaultSignup = {
  username: "",
  email: "",
  password: "",
  role: "merchant",
  first_name: "",
  last_name: ""
};

const defaultLogin = {
  username: "",
  password: ""
};

export default function AuthPanel({ onAuthSuccess }) {
  const [mode, setMode] = useState("login");
  const [signupData, setSignupData] = useState(defaultSignup);
  const [loginData, setLoginData] = useState(defaultLogin);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignupChange = (event) => {
    const { name, value } = event.target;
    setSignupData((prev) => ({ ...prev, [name]: value }));
  };

  const handleLoginChange = (event) => {
    const { name, value } = event.target;
    setLoginData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSignup = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest("/auth/signup/", {
        method: "POST",
        body: signupData
      });
      onAuthSuccess(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest("/auth/login/", {
        method: "POST",
        body: loginData
      });
      onAuthSuccess(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
      <div className="ui-card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -left-8 -top-8 h-36 w-36 rounded-full bg-cyan-100/80 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 right-0 h-40 w-40 rounded-full bg-blue-100/70 blur-2xl" />

        <p className="inline-flex rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
          Secure Access
        </p>
        <h1 className="mt-4 text-3xl font-bold text-slate-900 sm:text-4xl">
          KYC Onboarding Portal
        </h1>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
          Built for fast merchant onboarding and compliance-grade reviews with a clear
          audit-friendly workflow.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {[
            "Role-based merchant/reviewer access",
            "Strict KYC state transitions",
            "Reviewer queue with SLA insights",
            "Document validation and tracking"
          ].map((item) => (
            <div key={item} className="ui-card-soft p-3">
              <p className="text-sm font-semibold text-slate-700">{item}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="ui-card p-6 sm:p-8">
        <h2 className="text-2xl font-bold text-slate-900">Welcome Back</h2>
        <p className="mt-1 text-sm text-slate-600">
          Sign in or create an account to continue.
        </p>

        <div className="mt-5 flex gap-2 rounded-xl bg-slate-100 p-1.5">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`ui-tab ${mode === "login" ? "ui-tab-active" : "ui-tab-idle"}`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`ui-tab ${mode === "signup" ? "ui-tab-active" : "ui-tab-idle"}`}
          >
            Signup
          </button>
        </div>

        {error ? <p className="ui-alert-error mt-4">{error}</p> : null}

        {mode === "login" ? (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                name="username"
                placeholder="Enter username"
                value={loginData.username}
                onChange={handleLoginChange}
                className="ui-input"
                required
              />
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                name="password"
                placeholder="Enter password"
                value={loginData.password}
                onChange={handleLoginChange}
                className="ui-input"
                required
              />
            </div>
            <button type="submit" disabled={loading} className="ui-btn-primary w-full">
              {loading ? "Logging in..." : "Login"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignup} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="first-name" className="mb-1.5 block text-xs font-semibold text-slate-600">
                  First Name
                </label>
                <input
                  id="first-name"
                  type="text"
                  name="first_name"
                  placeholder="First name"
                  value={signupData.first_name}
                  onChange={handleSignupChange}
                  className="ui-input"
                />
              </div>
              <div>
                <label htmlFor="last-name" className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Last Name
                </label>
                <input
                  id="last-name"
                  type="text"
                  name="last_name"
                  placeholder="Last name"
                  value={signupData.last_name}
                  onChange={handleSignupChange}
                  className="ui-input"
                />
              </div>
            </div>
            <div>
              <label htmlFor="signup-username" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Username
              </label>
              <input
                id="signup-username"
                type="text"
                name="username"
                placeholder="Create username"
                value={signupData.username}
                onChange={handleSignupChange}
                className="ui-input"
                required
              />
            </div>
            <div>
              <label htmlFor="signup-email" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Email
              </label>
              <input
                id="signup-email"
                type="email"
                name="email"
                placeholder="Enter email"
                value={signupData.email}
                onChange={handleSignupChange}
                className="ui-input"
                required
              />
            </div>
            <div>
              <label htmlFor="signup-password" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Password
              </label>
              <input
                id="signup-password"
                type="password"
                name="password"
                placeholder="Minimum 8 characters"
                value={signupData.password}
                onChange={handleSignupChange}
                className="ui-input"
                minLength={8}
                required
              />
            </div>
            <div>
              <label htmlFor="signup-role" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Role
              </label>
              <select
                id="signup-role"
                name="role"
                value={signupData.role}
                onChange={handleSignupChange}
                className="ui-select"
              >
                <option value="merchant">Merchant</option>
                <option value="reviewer">Reviewer</option>
              </select>
            </div>
            <button type="submit" disabled={loading} className="ui-btn-primary w-full">
              {loading ? "Creating account..." : "Signup"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
