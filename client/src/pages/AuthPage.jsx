import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ErrorMessage } from "../components/Feedback.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(event) {
    setValues((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(values);
      } else {
        await login({ email: values.email, password: values.password });
      }
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "We could not complete your request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-decoration auth-decoration-one" />
      <div className="auth-decoration auth-decoration-two" />
      <Link className="auth-brand" to="/">
        <span className="brand-mark">D</span>
        DeployTrace
      </Link>
      <section className="auth-card">
        <div className="auth-eyebrow">
          <span className="eyebrow-dot" />
          SERVICE RELIABILITY, CLEARLY
        </div>
        <h1>{isRegister ? "Create your workspace" : "Welcome back"}</h1>
        <p className="auth-subtitle">
          {isRegister
            ? "Start tracking service health and deployments."
            : "Sign in to your DeployTrace workspace."}
        </p>
        <ErrorMessage>{error}</ErrorMessage>
        <form className="form-stack" onSubmit={submit}>
          {isRegister && (
            <label className="field">
              <span>Your name</span>
              <input
                autoComplete="name"
                maxLength={80}
                name="name"
                onChange={updateField}
                placeholder="Alex Morgan"
                required
                value={values.name}
              />
            </label>
          )}
          <label className="field">
            <span>Email address</span>
            <input
              autoComplete="email"
              name="email"
              onChange={updateField}
              placeholder="you@company.com"
              required
              type="email"
              value={values.email}
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              autoComplete={isRegister ? "new-password" : "current-password"}
              minLength={isRegister ? 12 : undefined}
              name="password"
              onChange={updateField}
              placeholder={
                isRegister ? "At least 12 characters" : "Your password"
              }
              required
              type="password"
              value={values.password}
            />
          </label>
          <button
            className="button button-primary auth-submit"
            disabled={submitting}
          >
            {submitting
              ? "Please wait…"
              : isRegister
                ? "Create account"
                : "Sign in"}
            {!submitting && <span aria-hidden="true">→</span>}
          </button>
        </form>
        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New to DeployTrace?"}{" "}
          <Link to={isRegister ? "/login" : "/register"}>
            {isRegister ? "Sign in" : "Create an account"}
          </Link>
        </p>
        <div className="auth-security">
          <span aria-hidden="true">⌑</span>
          Secure, encrypted session
        </div>
      </section>
      <p className="auth-footer">Built for teams that ship with confidence.</p>
    </main>
  );
}
