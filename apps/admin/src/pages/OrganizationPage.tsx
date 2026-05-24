import { Card, Col, Empty, Row, Space, Spin, Statistic, Tag, Tree, Typography } from "antd";
import { ApartmentOutlined, CrownOutlined, TeamOutlined, UserOutlined } from "@ant-design/icons";
import type { DataNode } from "antd/es/tree";
import { useDepartments } from "../api/hooks/useDepartments";
import { useEmployees } from "../api/hooks/useEmployees";
import type { Department, Employee } from "../api/types";

const { Text, Title } = Typography;

const ROLE_LABEL: Record<number, string> = {
  1: "管理員",
  2: "員工",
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

function employeeTitle(employee: Employee, department?: Department) {
  const isManager = department?.managerId === employee.id;
  return (
    <Space size={8} wrap>
      {employee.isTopManager ? <CrownOutlined style={{ color: "#faad14" }} /> : <UserOutlined />}
      <Text strong={isManager || employee.isTopManager}>{employee.name}</Text>
      <Text type="secondary">{employee.empNo}</Text>
      {employee.position ? <Text type="secondary">{employee.position}</Text> : null}
      <Tag color={ROLE_COLOR[employee.role] ?? "default"}>{ROLE_LABEL[employee.role] ?? employee.role}</Tag>
      {isManager ? <Tag color="processing">部門主管</Tag> : null}
      {employee.noClockRequired ? <Tag>免打卡</Tag> : null}
    </Space>
  );
}

function buildDepartmentNode(department: Department, employees: Employee[]): DataNode {
  const manager = employees.find((employee) => employee.id === department.managerId);
  const sortedEmployees = [...employees].sort((a, b) => {
    if (a.id === department.managerId) return -1;
    if (b.id === department.managerId) return 1;
    return a.empNo.localeCompare(b.empNo);
  });

  return {
    key: `dept-${department.id}`,
    title: (
      <Space size={8} wrap>
        <ApartmentOutlined />
        <Text strong>{department.name}</Text>
        <Tag color={department.isActive ? "success" : "default"}>{department.isActive ? "啟用" : "停用"}</Tag>
        <Text type="secondary">{employees.length} 人</Text>
        {manager ? <Text type="secondary">主管：{manager.name}</Text> : null}
      </Space>
    ),
    children: sortedEmployees.map((employee) => ({
      key: `emp-${employee.id}`,
      title: employeeTitle(employee, department),
      isLeaf: true,
    })),
  };
}

export default function OrganizationPage() {
  const departments = useDepartments();
  const employees = useEmployees({ page: 1, limit: 100, status: "active" });

  const departmentList = departments.data ?? [];
  const employeeList = employees.data?.data ?? [];
  const employeeTotal = employees.data?.meta.total ?? employeeList.length;
  const loading = departments.isLoading || employees.isLoading;

  const employeesByDepartment = new Map<string, Employee[]>();
  const unassignedEmployees: Employee[] = [];
  for (const employee of employeeList) {
    if (employee.departmentId) {
      const list = employeesByDepartment.get(employee.departmentId) ?? [];
      list.push(employee);
      employeesByDepartment.set(employee.departmentId, list);
    } else {
      unassignedEmployees.push(employee);
    }
  }

  const topManagers = employeeList.filter((employee) => employee.isTopManager || employee.role === 99);
  const treeData: DataNode[] = [
    ...(topManagers.length > 0
      ? [
          {
            key: "top-management",
            title: (
              <Space size={8}>
                <CrownOutlined style={{ color: "#faad14" }} />
                <Text strong>最高管理層</Text>
                <Text type="secondary">{topManagers.length} 人</Text>
              </Space>
            ),
            children: topManagers.map((employee) => ({
              key: `top-${employee.id}`,
              title: employeeTitle(employee),
              isLeaf: true,
            })),
          },
        ]
      : []),
    ...departmentList.map((department) =>
      buildDepartmentNode(department, employeesByDepartment.get(department.id) ?? []),
    ),
    ...(unassignedEmployees.length > 0
      ? [
          {
            key: "unassigned",
            title: (
              <Space size={8}>
                <TeamOutlined />
                <Text strong>未分配部門</Text>
                <Text type="secondary">{unassignedEmployees.length} 人</Text>
              </Space>
            ),
            children: unassignedEmployees.map((employee) => ({
              key: `unassigned-${employee.id}`,
              title: employeeTitle(employee),
              isLeaf: true,
            })),
          },
        ]
      : []),
  ];

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size={20} style={{ width: "100%" }}>
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>
            組織圖
          </Title>
          <Text type="secondary">依部門、主管與員工角色檢視目前組織結構</Text>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} md={8}>
            <Card size="small">
              <Statistic title="部門數" value={departmentList.length} prefix={<ApartmentOutlined />} />
            </Card>
          </Col>
          <Col xs={24} md={8}>
            <Card size="small">
              <Statistic title="顯示員工" value={employeeList.length} prefix={<TeamOutlined />} />
              {employeeTotal > employeeList.length ? <Text type="secondary">總員工 {employeeTotal} 人，僅顯示前 100 人</Text> : null}
            </Card>
          </Col>
          <Col xs={24} md={8}>
            <Card size="small">
              <Statistic title="未分配部門" value={unassignedEmployees.length} prefix={<UserOutlined />} />
            </Card>
          </Col>
        </Row>

        <Card>
          <Spin spinning={loading}>
            {treeData.length > 0 ? (
              <Tree showLine defaultExpandAll treeData={treeData} selectable={false} />
            ) : (
              <Empty description="尚無組織資料" />
            )}
          </Spin>
        </Card>
      </Space>
    </div>
  );
}
