import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import {
  EmptyState,
  ErrorMessage,
  LoadingMessage,
} from "../components/Feedback.jsx";
import StatusPill from "../components/StatusPill.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const initialStats = {
  totalServices: 0,
  healthyServices: 0,
  failingServices: 0,
  downServices: 0,
  activeIncidents: 0,
  deploymentsLastSevenDays: 0,
  averageResolutionMs: null,
};

function resolutionLabel(milliseconds) {
  if (milliseconds === null || milliseconds === undefined) return "—";
  const minutes = Math.round(milliseconds / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(initialStats);
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const greeting =
    new Date().getHours() < 12
      ? "Good morning"
      : new Date().getHours() < 18
        ? "Good afternoon"
        : "Good evening";
  const currentDate = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest("/stats"),
      apiRequest("/services?limit=5"),
      apiRequest("/incidents?limit=5"),
    ])
      .then(([nextStats, serviceData, incidentData]) => {
        if (!active) return;
        setStats(nextStats);
        setServices(serviceData.services);
        setIncidents(incidentData.incidents);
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

  if (loading) return <LoadingMessage>Loading your workspace…</LoadingMessage>;

  return (
    <div className="page-stack">
      <section className="page-heading heading-with-action">
        <div>
          <div className="eyebrow">
            {currentDate.toUpperCase()} · YOUR SERVICES AT A GLANCE
          </div>
          <h1>
            {greeting}
            {user?.name ? `, ${user.name.split(" ")[0]}` : ""}
          </h1>
          <p>Here’s the latest health across your monitored services.</p>
        </div>
        <Link className="button button-primary" to="/services">
          <span aria-hidden="true">＋</span> Add a service
        </Link>
      </section>
      <ErrorMessage>{error}</ErrorMessage>

      <section className="stats-grid" aria-label="Workspace statistics">
        <article className="stat-card">
          <div className="stat-topline">
            <span className="stat-icon stat-icon-blue">⌘</span>
            <span className="stat-trend">All environments</span>
          </div>
          <p className="stat-label">Monitored services</p>
          <strong className="stat-value">{stats.totalServices}</strong>
          <p className="stat-footnote">
            <span className="text-green">
              {stats.healthyServices} operational
            </span>
            {stats.downServices > 0 && (
              <span className="text-red"> · {stats.downServices} down</span>
            )}
          </p>
        </article>
        <article className="stat-card">
          <div className="stat-topline">
            <span className="stat-icon stat-icon-red">△</span>
            <span className="stat-trend">Needs attention</span>
          </div>
          <p className="stat-label">Active incidents</p>
          <strong className="stat-value">{stats.activeIncidents}</strong>
          <p className="stat-footnote">Across your services</p>
        </article>
        <article className="stat-card">
          <div className="stat-topline">
            <span className="stat-icon stat-icon-purple">↗</span>
            <span className="stat-trend">Last 7 days</span>
          </div>
          <p className="stat-label">Deployments</p>
          <strong className="stat-value">
            {stats.deploymentsLastSevenDays}
          </strong>
          <p className="stat-footnote">Recorded in your workspace</p>
        </article>
        <article className="stat-card">
          <div className="stat-topline">
            <span className="stat-icon stat-icon-green">◷</span>
            <span className="stat-trend">Resolved incidents</span>
          </div>
          <p className="stat-label">Average resolution</p>
          <strong className="stat-value stat-value-medium">
            {resolutionLabel(stats.averageResolutionMs)}
          </strong>
          <p className="stat-footnote">Time to restore service</p>
        </article>
      </section>

      <div className="dashboard-columns">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Services</h2>
              <p>Current health across your applications</p>
            </div>
            <Link className="text-link" to="/services">
              View all <span aria-hidden="true">→</span>
            </Link>
          </div>
          {services.length === 0 ? (
            <EmptyState
              action={
                <Link className="button button-secondary" to="/services">
                  Add your first service
                </Link>
              }
              title="Nothing monitored yet"
            >
              Add a service and we’ll start checking its health endpoint.
            </EmptyState>
          ) : (
            <div className="service-list">
              {services.map((service) => (
                <Link
                  className="service-row"
                  key={service._id}
                  to={`/services/${service._id}`}
                >
                  <span className="service-avatar">
                    {service.name.slice(0, 1)}
                  </span>
                  <span className="service-row-copy">
                    <strong>{service.name}</strong>
                    <small>{service.environment}</small>
                  </span>
                  <StatusPill status={service.status} />
                  <span className="row-chevron" aria-hidden="true">
                    ›
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Recent incidents</h2>
              <p>Outages and investigations</p>
            </div>
            <Link className="text-link" to="/incidents">
              View all <span aria-hidden="true">→</span>
            </Link>
          </div>
          {incidents.length === 0 ? (
            <EmptyState title="All clear">
              No incidents recorded. We’ll show new events here.
            </EmptyState>
          ) : (
            <div className="incident-list">
              {incidents.map((incident) => (
                <Link
                  className="incident-row"
                  key={incident._id}
                  to={`/incidents/${incident._id}`}
                >
                  <span
                    className={`incident-indicator incident-${incident.severity}`}
                    aria-hidden="true"
                  />
                  <span className="incident-row-copy">
                    <strong>{incident.title}</strong>
                    <small>
                      {incident.serviceId?.name || "Service"} ·{" "}
                      {new Date(incident.startedAt).toLocaleDateString()}
                    </small>
                  </span>
                  <StatusPill status={incident.status} />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
