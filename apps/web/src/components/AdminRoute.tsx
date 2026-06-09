import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext.js";

type AdminRouteProps = {
  children: ReactNode;
};

export function AdminRoute({ children }: AdminRouteProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <p className="admin-access">Loading account…</p>;
  }

  if (user === null) {
    return <Navigate replace to="/login" />;
  }

  if (!user.isAdmin) {
    return (
      <main className="admin-access">
        <h1>Access denied</h1>
        <p>You do not have permission to use ingestion admin.</p>
      </main>
    );
  }

  return <>{children}</>;
}
