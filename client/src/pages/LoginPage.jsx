import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import useAuth from "../auth/useAuth";

export default function LoginPage() {
  const { login, user, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isLoading) return <main className="loading-screen"><span className="loading-spinner" /><p>Checking your session…</p></main>;
  if (user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout mode="login">
      <span className="eyebrow form-eyebrow">WELCOME BACK</span>
      <h2 className="form-title">Log in to your account</h2>
      <p className="form-description">Pick up where campus life left off.</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <label className="field">
          <span>Email address</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@university.edu"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            maxLength={254}
          />
        </label>
        <label className="field">
          <span className="field-label-row">
            <span>Password</span>
            <span className="field-hint">At least 8 characters</span>
          </span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
          />
        </label>
        <button className="primary-button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? <><span className="button-spinner" /> Logging in…</> : <>Log in <span aria-hidden="true">→</span></>}
        </button>
      </form>
      <p className="terms-note">By continuing, you agree to use CampusFind responsibly.</p>
    </AuthLayout>
  );
}
