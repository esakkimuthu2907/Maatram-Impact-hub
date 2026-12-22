import React from "react";
import { Navigate } from "react-router-dom";
import { useApp } from "../../context/AppContext";

export default function ProtectedRoute({ children, adminOnly = false, roles }) {
  const { user, isAuthenticated } = useApp();

  // Not signed in
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;

  // Unknown role
  const role = String(user.role || "").toLowerCase();
  if (!["student", "alumni", "admin"].includes(role)) {
    return <Navigate to="/login" replace />;
  }

  // Wrong role for this page: send the person to their own home
  const allowed = adminOnly ? ["admin"] : roles;
  if (allowed && !allowed.includes(role)) return <Navigate to="/" replace />;

  return children;
}