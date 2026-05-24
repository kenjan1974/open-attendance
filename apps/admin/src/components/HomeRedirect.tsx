import { Navigate } from "react-router-dom";
import { useAuthContext } from "../lib/authContext";

export default function HomeRedirect() {
  const { hasAdminAccess, hasReportAccess } = useAuthContext();
  // 管理員/老闆 → 簽核中心；人事/會計 → 每日總覽；一般員工 → 個人請假
  const target = hasAdminAccess
    ? "/approvals"
    : hasReportAccess
      ? "/reports/daily"
      : "/my/leave-requests";
  return <Navigate to={target} replace />;
}
