import { Navigate } from "react-router-dom";
import useAuth from "./useAuth";

export default function AdminRoute({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <main className="loading-screen"><span className="loading-spinner" /><p>Loading administrator access…</p></main>;
  return user?.role === "admin" ? children : <Navigate to="/dashboard" replace />;
}
