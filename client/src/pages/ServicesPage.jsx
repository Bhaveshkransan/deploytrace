import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import {
  EmptyState,
  ErrorMessage,
  LoadingMessage,
} from "../components/Feedback.jsx";
import StatusPill from "../components/StatusPill.jsx";

const emptyService = {
  name: "",
  environment: "production",
  healthUrl: "",
};

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(emptyService);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function loadServices() {
    const data = await apiRequest("/services?limit=100");
    setServices(data.services);
  }

  useEffect(() => {
    let active = true;
    apiRequest("/services?limit=100")
      .then((data) => {
        if (active) setServices(data.services);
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
  }, []);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function addService(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiRequest("/services", { method: "POST", body: form });
      setForm(emptyService);
      await loadServices();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function removeService(serviceId) {
    const service = services.find((item) => item._id === serviceId);
    if (
      !window.confirm(
        `Remove ${service?.name || "this service"} and its history?`,
      )
    )
      return;
    setError("");
    try {
      await apiRequest(`/services/${serviceId}`, { method: "DELETE" });
      await loadServices();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (loading) return <LoadingMessage>Loading services…</LoadingMessage>;

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div className="eyebrow">YOUR MONITORED APPLICATIONS</div>
        <h1>Services</h1>
        <p>Register health endpoints and keep an eye on every environment.</p>
      </section>
      <ErrorMessage>{error}</ErrorMessage>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Add a service</h2>
            <p>Health checks run on a schedule and never follow redirects.</p>
          </div>
        </div>
        <form className="service-form" onSubmit={addService}>
          <label className="field">
            <span>Service name</span>
            <input
              maxLength={80}
              minLength={2}
              name="name"
              onChange={updateField}
              placeholder="Payments API"
              required
              value={form.name}
            />
          </label>
          <label className="field">
            <span>Environment</span>
            <select
              name="environment"
              onChange={updateField}
              value={form.environment}
            >
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>
          </label>
          <label className="field service-url-field">
            <span>Health check URL</span>
            <input
              maxLength={2048}
              name="healthUrl"
              onChange={updateField}
              placeholder="https://api.example.com/health"
              required
              type="url"
              value={form.healthUrl}
            />
          </label>
          <button
            className="button button-primary service-submit"
            disabled={submitting}
          >
            {submitting ? "Adding…" : "Add service"}
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>All services</h2>
            <p>{services.length} registered in this workspace</p>
          </div>
        </div>
        {services.length === 0 ? (
          <EmptyState title="No services yet">
            Use the form above to register your first health endpoint.
          </EmptyState>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Environment</th>
                  <th>Status</th>
                  <th>Last check</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service._id}>
                    <td>
                      <Link
                        className="table-service-name"
                        to={`/services/${service._id}`}
                      >
                        {service.name}
                      </Link>
                      <span className="table-subtext">{service.healthUrl}</span>
                    </td>
                    <td>
                      <span
                        className={`environment-tag env-${service.environment}`}
                      >
                        {service.environment}
                      </span>
                    </td>
                    <td>
                      <StatusPill status={service.status} />
                    </td>
                    <td className="table-date">
                      {service.lastCheckedAt
                        ? new Date(service.lastCheckedAt).toLocaleString()
                        : "Not checked yet"}
                    </td>
                    <td>
                      <button
                        aria-label={`Remove ${service.name}`}
                        className="button-icon button-danger"
                        onClick={() => removeService(service._id)}
                        type="button"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
