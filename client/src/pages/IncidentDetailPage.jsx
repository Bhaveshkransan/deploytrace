import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";
import {
  EmptyState,
  ErrorMessage,
  LoadingMessage,
} from "../components/Feedback.jsx";
import StatusPill from "../components/StatusPill.jsx";

export default function IncidentDetailPage() {
  const { incidentId } = useParams();
  const [data, setData] = useState(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadIncident() {
    const nextData = await apiRequest(`/incidents/${incidentId}`);
    setData(nextData);
  }

  useEffect(() => {
    let active = true;
    apiRequest(`/incidents/${incidentId}`)
      .then((nextData) => {
        if (active) setData(nextData);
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
  }, [incidentId]);

  async function updateStatus(event) {
    const status = event.target.value;
    event.target.value = data.incident.status;
    if (status === data.incident.status) return;
    setError("");
    setSaving(true);
    try {
      await apiRequest(`/incidents/${incidentId}`, {
        method: "PATCH",
        body: { status },
      });
      await loadIncident();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function addNote(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await apiRequest(`/incidents/${incidentId}/notes`, {
        method: "POST",
        body: { message: note },
      });
      setNote("");
      await loadIncident();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return <LoadingMessage>Loading incident details…</LoadingMessage>;
  if (!data) {
    return (
      <div className="page-stack">
        <ErrorMessage>{error || "Incident was not found."}</ErrorMessage>
        <Link className="text-link" to="/incidents">
          ← Back to incidents
        </Link>
      </div>
    );
  }

  const { incident, service, recentDeployments, correlationWindow } = data;
  const durationMinutes = Math.floor(incident.downtimeMs / 60000);

  return (
    <div className="page-stack">
      <Link className="back-link" to="/incidents">
        ← Incidents
      </Link>
      <section className="page-heading heading-with-action">
        <div>
          <div className="eyebrow">
            {incident.source === "auto" ? "AUTOMATIC ALERT" : "MANUAL REPORT"} ·{" "}
            {incident.severity.toUpperCase()} SEVERITY
          </div>
          <div className="title-with-status">
            <h1>{incident.title}</h1>
            <StatusPill status={incident.status} />
          </div>
          <p>
            {service.name} · {service.environment} · Started{" "}
            {new Date(incident.startedAt).toLocaleString()}
          </p>
        </div>
        <label className="status-control">
          <span>Update status</span>
          <select
            aria-label="Update incident status"
            disabled={saving || incident.status === "resolved"}
            onChange={updateStatus}
            value={incident.status}
          >
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
          </select>
        </label>
      </section>
      <ErrorMessage>{error}</ErrorMessage>

      <div className="incident-detail-grid">
        <div className="page-stack">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Incident overview</h2>
                <p>Service impact and recovery</p>
              </div>
            </div>
            <div className="overview-metrics">
              <div>
                <span>Service</span>
                <Link to={`/services/${service._id}`}>{service.name}</Link>
              </div>
              <div>
                <span>Duration</span>
                <strong>
                  {durationMinutes < 60
                    ? `${durationMinutes} min`
                    : `${Math.floor(durationMinutes / 60)}h ${durationMinutes % 60}m`}
                </strong>
              </div>
              <div>
                <span>Failure reason</span>
                <strong>
                  {incident.failureReason || "Reported by a user"}
                </strong>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Deployment context</h2>
                <p>
                  Changes in the 24 hours before the incident began. Timing is
                  context, not proof of cause.
                </p>
              </div>
              <span className="count-badge">{recentDeployments.length}</span>
            </div>
            {recentDeployments.length === 0 ? (
              <EmptyState title="No recent deployments">
                No deployment was recorded in the {correlationWindow.hours}-hour
                investigation window.
              </EmptyState>
            ) : (
              <div className="event-list">
                {recentDeployments.map((deployment) => (
                  <div className="event-row" key={deployment._id}>
                    <span className="event-icon event-deploy">↗</span>
                    <span className="event-copy">
                      <strong>{deployment.version}</strong>
                      <small>
                        {deployment.message || "Deployment recorded"}
                      </small>
                      <small>
                        {new Date(deployment.deployedAt).toLocaleString()}
                      </small>
                    </span>
                    {deployment.commitSha && (
                      <code className="commit-hash">
                        {deployment.commitSha.slice(0, 7)}
                      </code>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="panel notes-panel">
          <div className="panel-heading">
            <div>
              <h2>Investigation notes</h2>
              <p>Keep findings and decisions together</p>
            </div>
          </div>
          <form className="note-form" onSubmit={addNote}>
            <label className="field">
              <span className="sr-only">Add an investigation note</span>
              <textarea
                maxLength={2000}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Share an update with your team…"
                required
                rows={3}
                value={note}
              />
            </label>
            <button
              className="button button-primary"
              disabled={saving || !note.trim()}
            >
              Add note
            </button>
          </form>
          {incident.notes.length === 0 ? (
            <EmptyState title="No notes yet">
              Add investigation updates as your team learns more.
            </EmptyState>
          ) : (
            <div className="notes-list">
              {[...incident.notes].reverse().map((entry, index) => (
                <article
                  className="note-entry"
                  key={`${entry.createdAt}-${index}`}
                >
                  <span className="avatar note-avatar">
                    {entry.authorId?.name?.slice(0, 1) || "T"}
                  </span>
                  <div>
                    <div className="note-entry-heading">
                      <strong>{entry.authorId?.name || "Team member"}</strong>
                      <time dateTime={entry.createdAt}>
                        {new Date(entry.createdAt).toLocaleString()}
                      </time>
                    </div>
                    <p>{entry.message}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
