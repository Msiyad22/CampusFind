import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./App.css";
import { AuthProvider } from "./auth/AuthContext";
import useAuth from "./auth/useAuth";
import ProtectedRoute from "./auth/ProtectedRoute";
import DashboardPage from "./pages/DashboardPage";
import BrowseItemsPage from "./pages/BrowseItemsPage";
import LoginPage from "./pages/LoginPage";
import MyReportsPage from "./pages/MyReportsPage";
import RegisterPage from "./pages/RegisterPage";
import ReportItemPage from "./pages/ReportItemPage";
import MyClaimsPage from "./pages/MyClaimsPage";
import ReceivedClaimsPage from "./pages/ReceivedClaimsPage";
import AdminRoute from "./auth/AdminRoute";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import AdminItemsPage from "./pages/AdminItemsPage";
import AdminClaimsPage from "./pages/AdminClaimsPage";

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <main className="loading-screen" aria-live="polite">
        <span className="loading-spinner" aria-hidden="true" />
        <p>Loading CampusFind…</p>
      </main>
    );
  }
  return <Navigate to={user ? "/dashboard" : "/login"} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/items"
            element={
              <ProtectedRoute>
                <BrowseItemsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/report/:type"
            element={
              <ProtectedRoute>
                <ReportItemPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-reports"
            element={
              <ProtectedRoute>
                <MyReportsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/my-claims" element={<ProtectedRoute><MyClaimsPage /></ProtectedRoute>} />
          <Route path="/received-claims" element={<ProtectedRoute><ReceivedClaimsPage /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute><AdminRoute><AdminDashboardPage /></AdminRoute></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute><AdminRoute><AdminUsersPage /></AdminRoute></ProtectedRoute>} />
          <Route path="/admin/items" element={<ProtectedRoute><AdminRoute><AdminItemsPage /></AdminRoute></ProtectedRoute>} />
          <Route path="/admin/claims" element={<ProtectedRoute><AdminRoute><AdminClaimsPage /></AdminRoute></ProtectedRoute>} />
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
