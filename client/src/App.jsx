import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell.jsx";
import { LoadingMessage } from "./components/Feedback.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import IncidentDetailPage from "./pages/IncidentDetailPage.jsx";
import IncidentsPage from "./pages/IncidentsPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import ServiceDetailPage from "./pages/ServiceDetailPage.jsx";
import ServicesPage from "./pages/ServicesPage.jsx";

function AuthGate({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingMessage>Checking your session…</LoadingMessage>;
  return user ? children : <Navigate to="/login" replace />;
}

function PublicGate({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingMessage>Checking your session…</LoadingMessage>;
  return user ? <Navigate to="/dashboard" replace /> : children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingMessage>Checking your session…</LoadingMessage>;
  return <Navigate to={user ? "/dashboard" : "/login"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route
        path="/login"
        element={
          <PublicGate>
            <AuthPage mode="login" />
          </PublicGate>
        }
      />
      <Route
        path="/register"
        element={
          <PublicGate>
            <AuthPage mode="register" />
          </PublicGate>
        }
      />
      <Route
        element={
          <AuthGate>
            <AppShell />
          </AuthGate>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:serviceId" element={<ServiceDetailPage />} />
        <Route path="/incidents" element={<IncidentsPage />} />
        <Route path="/incidents/:incidentId" element={<IncidentDetailPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
