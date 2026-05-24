import { createContext, useContext } from "react";
import type { MeResponse } from "../api/types";

interface AuthContextValue {
  user: MeResponse | null;
  isAdmin: boolean;
  isBoss: boolean;
  isEmployee: boolean;
  isHR: boolean;
  isAccountant: boolean;
  isClockExempt: boolean;
  /** 管理員或老闆 — 可進簽核中心、看基礎資料 */
  hasAdminAccess: boolean;
  /** 可看報表（管理員 / 人事 / 會計 / 老闆） */
  hasReportAccess: boolean;
  /** 可修改基礎資料與設定（僅限管理員） */
  canManageSettings: boolean;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  isAdmin: false,
  isBoss: false,
  isEmployee: false,
  isHR: false,
  isAccountant: false,
  isClockExempt: false,
  hasAdminAccess: false,
  hasReportAccess: false,
  canManageSettings: false,
});

export function useAuthContext() {
  return useContext(AuthContext);
}

export function buildAuthValue(user: MeResponse | null): AuthContextValue {
  const role = user?.role ?? 0;
  const isClockExempt = role === 99 || user?.noClockRequired === true;
  return {
    user,
    isAdmin: role === 1,
    isBoss: role === 99,
    isEmployee: role === 2,
    isHR: role === 3,
    isAccountant: role === 4,
    isClockExempt,
    hasAdminAccess: role === 1 || role === 99,
    hasReportAccess: role === 1 || role === 3 || role === 4 || role === 99,
    canManageSettings: role === 1,
  };
}
