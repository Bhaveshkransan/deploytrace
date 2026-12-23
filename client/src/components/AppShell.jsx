import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const navigation = [
  { to: "/dashboard", label: "Overview", symbol: "◫" },
  { to: "/services", label: "Services", symbol: "⌘" },
  { to: "/incidents", label: "Incidents", symbol: "△" },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink
          className="brand"
          to="/dashboard"
          aria-label="DeployTrace home"
        >
          <span className="brand-mark">D</span>
          <span>
            <strong>DeployTrace</strong>
            <small>Service observability</small>
          </span>
        </NavLink>

        <div className="nav-section-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <NavLink
              className={({ isActive }) =>
                `nav-link${isActive ? " nav-link-active" : ""}`
              }
              key={item.to}
              to={item.to}
            >
              <span className="nav-symbol" aria-hidden="true">
                {item.symbol}
              </span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="workspace-card">
            <span className="workspace-icon">DT</span>
            <span>
              <strong>Personal workspace</strong>
              <small>Free plan</small>
            </span>
          </div>
          <button
            className="profile-button"
            onClick={handleLogout}
            type="button"
          >
            <span className="avatar">{user?.name?.slice(0, 1) || "U"}</span>
            <span className="profile-copy">
              <strong>{user?.name}</strong>
              <small>Sign out</small>
            </span>
            <span className="profile-menu" aria-hidden="true">
              ↗
            </span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <strong>DeployTrace</strong>
          </div>
          <div className="topbar-right">
            <span className="live-indicator">
              <span />
              Monitoring active
            </span>
            <span className="topbar-avatar">{user?.name?.slice(0, 1)}</span>
          </div>
        </header>
        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
