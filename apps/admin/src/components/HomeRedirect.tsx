import { Navigate } from "react-router-dom";
import { useAuthContext } from "../lib/authContext";

export default function HomeRedirect() {
  const { hasReportAccess } = useAuthContext();
  // 有報表權限者進 Dashboard；一般員工進個人請假。
  const target = hasReportAccess ? "/dashboard" : "/my/leave-requests";
  return <Navigate to={target} replace />;
}
