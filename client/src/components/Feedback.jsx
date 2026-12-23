export function ErrorMessage({ children }) {
  if (!children) return null;
  return (
    <p className="feedback feedback-error" role="alert">
      {children}
    </p>
  );
}

export function LoadingMessage({ children = "Loading…" }) {
  return (
    <div className="loading-message" role="status">
      <span className="loading-spinner" aria-hidden="true" />
      {children}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden="true">
        ◇
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
