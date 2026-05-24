import { Navigate, Outlet } from "react-router-dom";
import { tokenStorage } from "../lib/auth";
import { useMe } from "../api/hooks/useAuth";
import { AuthContext, buildAuthValue } from "../lib/authContext";
import { Spin } from "antd";

export default function ProtectedRoute() {
  const token = tokenStorage.getAccessToken();
  const { data: me, isLoading } = useMe();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (isLoading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
        }}
      >
        <Spin size="large" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={buildAuthValue(me ?? null)}>
      <Outlet />
    </AuthContext.Provider>
  );
}

/** 只允許管理員/老闆存取的路由（簽核、基礎資料、異常管理） */
export function AdminRoute() {
  const token = tokenStorage.getAccessToken();
  const { data: me, isLoading } = useMe();

  if (!token) return <Navigate to="/login" replace />;
  if (isLoading) return <Spin size="large" />;

  const role = me?.role ?? 0;
  if (role !== 1 && role !== 99) {
    return <Navigate to="/my/leave-requests" replace />;
  }

  return <Outlet />;
}

/** 允許管理員/人事/會計/老闆存取的路由（報表中心） */
export function ReportRoute() {
  const token = tokenStorage.getAccessToken();
  const { data: me, isLoading } = useMe();

  if (!token) return <Navigate to="/login" replace />;
  if (isLoading) return <Spin size="large" />;

  const role = me?.role ?? 0;
  if (role !== 1 && role !== 3 && role !== 4 && role !== 99) {
    return <Navigate to="/my/leave-requests" replace />;
  }

  return <Outlet />;
}
