import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="not-found-page">
      <span className="brand-mark">D</span>
      <div className="eyebrow">404 · PAGE NOT FOUND</div>
      <h1>This route is off the map.</h1>
      <p>The page may have moved, or the link may be incorrect.</p>
      <Link className="button button-primary" to="/dashboard">
        Back to workspace
      </Link>
    </main>
  );
}
