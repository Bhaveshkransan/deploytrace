import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import {
  EmptyState,
  ErrorMessage,
  LoadingMessage,
} from "../components/Feedback.jsx";
import StatusPill from "../components/StatusPill.jsx";

const emptyIncident = {
  serviceId: "",
  title: "",
  severity: "medium",
};

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(emptyIncident);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function loadIncidents(status = statusFilter) {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const data = await apiRequest(`/incidents${query}`);
    setIncidents(data.incidents);
  }

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest("/services?limit=100"), apiRequest("/incidents")])
      .then(([serviceData, incidentData]) => {
        if (!active) return;
        setServices(serviceData.services);
        setIncidents(incidentData.incidents);
        if (serviceData.services[0]) {
          setForm((current) => ({
            ...current,
            serviceId: serviceData.services[0]._id,
          }));
        }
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

  async function createIncident(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiRequest("/incidents", { method: "POST", body: form });
      setForm((current) => ({
        ...emptyIncident,
        serviceId: current.serviceId,
      }));
      await loadIncidents();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function filterIncidents(event) {
    const status = event.target.value;
    setStatusFilter(status);
    setError("");
    try {
      await loadIncidents(status);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (loading) return <LoadingMessage>Loading incidents…</LoadingMessage>;

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div className="eyebrow">INVESTIGATION & RESPONSE</div>
        <h1>Incidents</h1>
        <p>
          Understand service disruptions and keep investigation notes together.
        </p>
      </section>
      <ErrorMessage>{error}</ErrorMessage>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Report an incident</h2>
            <p>
              Automatic incidents are created after repeated health check
              failures.
            </p>
          </div>
        </div>
        {services.length === 0 ? (
          <EmptyState
            action={
              <Link className="button button-secondary" to="/services">
                Add a service
              </Link>
            }
            title="Register a service first"
          >
            Incidents need to be connected to a monitored service.
          </EmptyState>
        ) : (
          <form className="incident-form" onSubmit={createIncident}>
            <label className="field incident-service-field">
              <span>Service</span>
              <select
                name="serviceId"
                onChange={updateField}
                required
                value={form.serviceId}
              >
                {services.map((service) => (
                  <option key={service._id} value={service._id}>
                    {service.name} · {service.environment}
                  </option>
                ))}
              </select>
            </label>
            <label className="field incident-title-field">
              <span>Incident title</span>
              <input
                maxLength={120}
                minLength={2}
                name="title"
                onChange={updateField}
                placeholder="Elevated error rate on checkout"
                required
                value={form.title}
              />
            </label>
            <label className="field">
              <span>Severity</span>
              <select
                name="severity"
                onChange={updateField}
                value={form.severity}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </label>
            <button
              className="button button-primary incident-submit"
              disabled={submitting}
            >
              {submitting ? "Creating…" : "Create incident"}
            </button>
          </form>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Incident timeline</h2>
            <p>Automatic alerts and manually reported events</p>
          </div>
          <label className="filter-field">
            <span className="sr-only">Filter incidents by status</span>
            <select onChange={filterIncidents} value={statusFilter}>
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="investigating">Investigating</option>
              <option value="resolved">Resolved</option>
            </select>
          </label>
        </div>
        {incidents.length === 0 ? (
          <EmptyState title="No incidents found">
            New incidents will appear here with their service and severity.
          </EmptyState>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Incident</th>
                  <th>Service</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Started</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => (
                  <tr key={incident._id}>
                    <td>
                      <Link
                        className="table-service-name"
                        to={`/incidents/${incident._id}`}
                      >
                        {incident.title}
                      </Link>
                      <span className="table-subtext">
                        {incident.source === "auto"
                          ? "Automatic alert"
                          : "Manual report"}
                      </span>
                    </td>
                    <td>{incident.serviceId?.name || "Service"}</td>
                    <td>
                      <span
                        className={`severity-tag severity-${incident.severity}`}
                      >
                        {incident.severity}
                      </span>
                    </td>
                    <td>
                      <StatusPill status={incident.status} />
                    </td>
                    <td className="table-date">
                      {new Date(incident.startedAt).toLocaleString()}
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
