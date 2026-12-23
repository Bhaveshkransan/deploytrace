import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import {
  EmptyState,
  ErrorMessage,
  LoadingMessage,
} from "../components/Feedback.jsx";
import StatusPill from "../components/StatusPill.jsx";

const emptyDeployment = { version: "", commitSha: "", message: "" };

export default function ServiceDetailPage() {
  const { serviceId } = useParams();
  const [service, setService] = useState(null);
  const [checks, setChecks] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [form, setForm] = useState(emptyDeployment);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function loadService() {
    const [serviceData, checksData, deploymentData] = await Promise.all([
      apiRequest(`/services/${serviceId}`),
      apiRequest(`/services/${serviceId}/checks?limit=20`),
      apiRequest(`/services/${serviceId}/deployments?limit=20`),
    ]);
    setService(serviceData.service);
    setChecks(checksData.checks);
    setDeployments(deploymentData.deployments);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest(`/services/${serviceId}`),
      apiRequest(`/services/${serviceId}/checks?limit=20`),
      apiRequest(`/services/${serviceId}/deployments?limit=20`),
    ])
      .then(([serviceData, checksData, deploymentData]) => {
        if (!active) return;
        setService(serviceData.service);
        setChecks(checksData.checks);
        setDeployments(deploymentData.deployments);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serviceId]);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function addDeployment(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const body = Object.fromEntries(
      Object.entries(form).filter(([, value]) => value.trim()),
    );
    try {
      await apiRequest(`/services/${serviceId}/deployments`, {
        method: "POST",
        body,
      });
      setForm(emptyDeployment);
      await loadService();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingMessage>Loading service history…</LoadingMessage>;
  if (!service) {
    return (
      <div className="page-stack">
        <ErrorMessage>{error || "Service was not found."}</ErrorMessage>
        <Link className="text-link" to="/services">
          ← Back to services
        </Link>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <Link className="back-link" to="/services">
        ← Services
      </Link>
      <section className="page-heading heading-with-action">
        <div>
          <div className="eyebrow">
            {service.environment.toUpperCase()} ENVIRONMENT
          </div>
          <div className="title-with-status">
            <h1>{service.name}</h1>
            <StatusPill status={service.status} />
          </div>
          <p className="url-caption">{service.healthUrl}</p>
        </div>
        <div className="detail-meta">
          <span>
            Response time
            <strong>
              {service.lastResponseMs === null
                ? "—"
                : `${service.lastResponseMs} ms`}
            </strong>
          </span>
          <span>
            Last checked
            <strong>
              {service.lastCheckedAt
                ? new Date(service.lastCheckedAt).toLocaleString()
                : "Not checked"}
            </strong>
          </span>
        </div>
      </section>
      <ErrorMessage>{error}</ErrorMessage>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Record a deployment</h2>
            <p>Add release context for incident investigations.</p>
          </div>
        </div>
        <form className="deployment-form" onSubmit={addDeployment}>
          <label className="field">
            <span>Version or release</span>
            <input
              maxLength={80}
              name="version"
              onChange={updateField}
              placeholder="v2.8.1"
              required
              value={form.version}
            />
          </label>
          <label className="field">
            <span>
              Commit SHA <small>Optional</small>
            </span>
            <input
              maxLength={40}
              name="commitSha"
              onChange={updateField}
              placeholder="a1b2c3d"
              value={form.commitSha}
            />
          </label>
          <label className="field deployment-message-field">
            <span>
              Release note <small>Optional</small>
            </span>
            <input
              maxLength={1000}
              name="message"
              onChange={updateField}
              placeholder="Improved checkout reliability"
              value={form.message}
            />
          </label>
          <button
            className="button button-primary deployment-submit"
            disabled={submitting}
          >
            {submitting ? "Saving…" : "Record deployment"}
          </button>
        </form>
      </section>

      <div className="detail-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Health checks</h2>
              <p>Most recent check results</p>
            </div>
            <span className="count-badge">{checks.length}</span>
          </div>
          {checks.length === 0 ? (
            <EmptyState title="Waiting for first check">
              The scheduler will record health results automatically.
            </EmptyState>
          ) : (
            <div className="event-list">
              {checks.map((check) => (
                <div className="event-row" key={check._id}>
                  <span
                    className={`event-icon ${check.ok ? "event-ok" : "event-failed"}`}
                  >
                    {check.ok ? "✓" : "!"}
                  </span>
                  <span className="event-copy">
                    <strong>
                      {check.ok ? "Health check passed" : "Health check failed"}
                    </strong>
                    <small>{new Date(check.checkedAt).toLocaleString()}</small>
                  </span>
                  <span className="event-result">
                    {check.responseMs} ms
                    {check.statusCode ? ` · ${check.statusCode}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Deployments</h2>
              <p>Recent releases and changes</p>
            </div>
            <span className="count-badge">{deployments.length}</span>
          </div>
          {deployments.length === 0 ? (
            <EmptyState title="No deployments recorded">
              Add a release above to make change history easier to investigate.
            </EmptyState>
          ) : (
            <div className="event-list">
              {deployments.map((deployment) => (
                <div className="event-row" key={deployment._id}>
                  <span className="event-icon event-deploy">↗</span>
                  <span className="event-copy">
                    <strong>{deployment.version}</strong>
                    <small>
                      {deployment.message ||
                        deployment.commitSha ||
                        "Deployment recorded"}
                    </small>
                    <small>
                      {new Date(deployment.deployedAt).toLocaleString()}
                    </small>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
