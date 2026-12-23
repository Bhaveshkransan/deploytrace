const labels = {
  healthy: "Operational",
  failing: "Degraded",
  down: "Down",
  unknown: "Unknown",
  open: "Open",
  investigating: "Investigating",
  resolved: "Resolved",
};

export default function StatusPill({ status }) {
  return (
    <span className={`status-pill status-${status}`}>
      <span className="status-dot" aria-hidden="true" />
      {labels[status] || status}
    </span>
  );
}
