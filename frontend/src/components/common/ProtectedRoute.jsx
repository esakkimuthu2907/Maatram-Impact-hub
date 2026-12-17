import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useApp } from "../../context/AppContext";

export default function ProtectedRoute({ children, adminOnly = false, roles = null }) {
  const { user, isAuthenticated } = useApp();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const userRole = (user.role || "").toLowerCase();
  const isStrictAdmin =
    userRole === "admin" && (user.email || "").toLowerCase().trim() === "admin@maatram.org";

  if (adminOnly && !isStrictAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  if (Array.isArray(roles) && roles.length > 0) {
    const allowed = roles.map((r) => r.toLowerCase());
    if (!allowed.includes(userRole) && !isStrictAdmin) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
}
