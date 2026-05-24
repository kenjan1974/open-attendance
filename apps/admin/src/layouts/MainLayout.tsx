import { Layout, Menu, Typography, Space, Tag, Dropdown } from "antd";
import {
  BankOutlined,
  ApartmentOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  CalendarOutlined,
  GiftOutlined,
  InboxOutlined,
  NotificationOutlined,
  UserOutlined,
  LogoutOutlined,
  AuditOutlined,
  FileTextOutlined,
  ThunderboltOutlined,
  EditOutlined,
  BarChartOutlined,
  DashboardOutlined,
  TableOutlined,
  DollarOutlined,
  ExclamationCircleOutlined,
  PieChartOutlined,
  FilterOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import type { MenuProps } from "antd";
import { useMe, useLogout } from "../api/hooks/useAuth";
import { useAuthContext } from "../lib/authContext";

const { Sider, Header, Content } = Layout;
const { Text } = Typography;

const ROLE_LABEL: Record<number, string> = {
  1: "管理員",
  2: "一般員工",
  3: "人事",
  4: "會計",
  99: "老闆",
};

const ROLE_COLOR: Record<number, string> = {
  1: "blue",
  2: "default",
  3: "cyan",
  4: "magenta",
  99: "gold",
};

function getSelectedMenuKey(pathname: string) {
  if (pathname.startsWith("/my/attendance")) return "/my/attendance";
  if (pathname.startsWith("/my/leave-requests")) return "/my/leave-requests";
  if (pathname.startsWith("/my/overtime-requests")) {
    return "/my/overtime-requests";
  }
  if (pathname.startsWith("/my/makeup-requests")) return "/my/makeup-requests";
  if (pathname.startsWith("/my/approvals")) return "/my/approvals";
  return pathname;
}

/** 員工自助服務選單 */
const selfServiceItems: MenuProps["items"] = [
  {
    key: "self-service",
    label: "自助服務",
    type: "group",
    children: [
      {
        key: "/my/leave-requests",
        icon: <FileTextOutlined />,
        label: "我的請假",
      },
      {
        key: "/my/overtime-requests",
        icon: <ThunderboltOutlined />,
        label: "我的加班",
      },
      { key: "/my/makeup-requests", icon: <EditOutlined />, label: "我的補卡" },
      {
        key: "/my/attendance",
        icon: <CalendarOutlined />,
        label: "我的出勤",
      },
      { key: "/my/leave-balances", icon: <InboxOutlined />, label: "假期餘額" },
      { key: "/profile", icon: <SettingOutlined />, label: "個人設定" },
      { key: "/announcements", icon: <NotificationOutlined />, label: "資訊中心" },
    ],
  },
];

/** 簽核管理選單 */
const approvalItems: MenuProps["items"] = [
  {
    key: "approval",
    label: "簽核管理",
    type: "group",
    children: [
      { key: "/approvals", icon: <AuditOutlined />, label: "簽核中心" },
      { key: "/leave-requests", icon: <FileTextOutlined />, label: "請假紀錄" },
      {
        key: "/overtime-requests",
        icon: <ThunderboltOutlined />,
        label: "加班紀錄",
      },
      { key: "/makeup-requests", icon: <EditOutlined />, label: "補卡紀錄" },
    ],
  },
];

/** 報表中心選單 */
const reportItems: MenuProps["items"] = [
  {
    key: "reports",
    label: "報表中心",
    type: "group",
    children: [
      {
        key: "/dashboard",
        icon: <DashboardOutlined />,
        label: "管理 Dashboard",
      },
      {
        key: "/reports/daily",
        icon: <BarChartOutlined />,
        label: "每日出勤總覽",
      },
      { key: "/reports/monthly", icon: <TableOutlined />, label: "月出勤報表" },
      {
        key: "/reports/payroll",
        icon: <DollarOutlined />,
        label: "薪資輔助報表",
      },
      {
        key: "/anomalies",
        icon: <ExclamationCircleOutlined />,
        label: "異常管理",
      },
      {
        key: "/reports/anomaly-stats",
        icon: <BarChartOutlined />,
        label: "異常統計",
      },
      {
        key: "/reports/annual",
        icon: <PieChartOutlined />,
        label: "年度統計",
      },
      {
        key: "/reports/annual-leave-remaining",
        icon: <GiftOutlined />,
        label: "年度剩餘特休",
      },
      {
        key: "/reports/custom-range",
        icon: <FilterOutlined />,
        label: "自訂區間報表",
      },
    ],
  },
];

/** 基礎資料管理選單 */
const adminItems: MenuProps["items"] = [
  {
    key: "basic",
    label: "基礎資料",
    type: "group",
    children: [
      { key: "/company", icon: <BankOutlined />, label: "公司設定" },
      { key: "/departments", icon: <ApartmentOutlined />, label: "部門管理" },
      { key: "/employees", icon: <TeamOutlined />, label: "員工管理" },
      { key: "/organization", icon: <ApartmentOutlined />, label: "組織圖" },
      { key: "/shifts", icon: <ClockCircleOutlined />, label: "班別設定" },
      { key: "/schedules", icon: <CalendarOutlined />, label: "排班管理" },
      { key: "/leave-types", icon: <CalendarOutlined />, label: "假別設定" },
      { key: "/leave-seniority", icon: <GiftOutlined />, label: "年資特休" },
      { key: "/leave-balances", icon: <InboxOutlined />, label: "假期額度" },
      { key: "/holidays", icon: <CalendarOutlined />, label: "行事曆" },
    ],
  },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: me } = useMe();
  const { isEmployee, hasAdminAccess, hasReportAccess } = useAuthContext();
  const logoutMutation = useLogout();

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  // 依角色組合導覽選單
  // - 自助服務：所有登入使用者
  // - 我的簽核：一般員工（role=2，擔任主管或代理人時有內容）
  // - 簽核管理：管理員 / 老闆（role 1, 99）
  // - 報表中心：管理員 / 人事 / 會計 / 老闆（role 1, 3, 4, 99）
  // - 基礎資料：管理員 / 老闆（role 1, 99）；老闆僅能查看，修改需 role 1
  const myApprovalItems: MenuProps["items"] = [
    { key: "/my/approvals", icon: <AuditOutlined />, label: "我的簽核" },
  ];

  const menuItems: MenuProps["items"] = [
    ...selfServiceItems!,
    ...(isEmployee ? myApprovalItems! : []),
    ...(hasAdminAccess ? approvalItems! : []),
    ...(hasReportAccess ? reportItems! : []),
    ...(hasAdminAccess ? adminItems! : []),
  ];

  const userMenuItems: MenuProps["items"] = [
    {
      key: "profile",
      icon: <SettingOutlined />,
      label: "個人設定",
      onClick: () => navigate("/profile"),
    },
    { type: "divider" },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "登出",
      onClick: handleLogout,
    },
  ];

  return (
    <Layout className="app-layout">
      <Sider width={220} theme="dark" className="sidebar">
        <div
          style={{
            height: 56,
            display: "flex",
            alignItems: "center",
            paddingLeft: 20,
            gap: 8,
            flexShrink: 0,
            borderBottom: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <ClockCircleOutlined style={{ color: "#1677FF", fontSize: 20 }} />
          <Text
            style={{
              color: "#fff",
              fontWeight: 600,
              fontSize: 15,
              whiteSpace: "nowrap",
            }}
          >
            差勤管理系統
          </Text>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[getSelectedMenuKey(location.pathname)]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ marginTop: 8 }}
        />
      </Sider>
      <Layout style={{ minWidth: 0 }}>
        <Header
          style={{
            background: "#fff",
            borderBottom: "1px solid #f0f0f0",
            padding: "0 24px",
            height: 56,
            lineHeight: "56px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: 500 }}>差勤管理後台</Text>
          {me && (
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Space style={{ cursor: "pointer" }}>
                <UserOutlined />
                <Text>{me.name}</Text>
                <Tag color={ROLE_COLOR[me.role] || "default"}>
                  {ROLE_LABEL[me.role] || "未知"}
                </Tag>
              </Space>
            </Dropdown>
          )}
        </Header>
        <Content className="site-layout-content">
          <div className="page-container">
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}
