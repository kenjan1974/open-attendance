import { useEffect } from "react";
import {
  Form,
  Input,
  InputNumber,
  Button,
  Card,
  message,
  Spin,
  Row,
  Col,
  Tooltip,
  Select,
} from "antd";
import { QuestionCircleOutlined } from "@ant-design/icons";
import {
  useCompanySettings,
  useUpdateCompanySettings,
} from "../api/hooks/useCompany";
import { useDepartments } from "../api/hooks/useDepartments";
import type { UpdateCompanySettingsPayload } from "../api/types";

export default function CompanySettingsPage() {
  const [form] = Form.useForm();
  const { data, isLoading } = useCompanySettings();
  const update = useUpdateCompanySettings();
  const { data: departments = [] } = useDepartments();
  const deptOptions = departments.map((d) => ({ value: d.id, label: d.name }));

  useEffect(() => {
    if (data) form.setFieldsValue(data);
  }, [data, form]);

  const onFinish = async (values: UpdateCompanySettingsPayload) => {
    try {
      await update.mutateAsync(values);
      message.success("公司設定已更新");
    } catch {
      message.error("更新失敗，請稍後再試");
    }
  };

  if (isLoading) return <Spin style={{ display: "block", marginTop: 80 }} />;

  return (
    <div>
      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>
        公司設定
      </div>
      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          style={{ maxWidth: 640 }}
        >
          <Form.Item
            label="公司名稱"
            name="companyName"
            rules={[{ required: true, message: "請輸入公司名稱" }]}
          >
            <Input />
          </Form.Item>
          <Form.Item label="地址" name="address">
            <Input />
          </Form.Item>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="GPS 緯度" name="lat">
                <InputNumber
                  style={{ width: "100%" }}
                  min={-90}
                  max={90}
                  step={0.0001}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="GPS 經度" name="lng">
                <InputNumber
                  style={{ width: "100%" }}
                  min={-180}
                  max={180}
                  step={0.0001}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="圍欄半徑（公尺）" name="geoFenceRadius">
                <InputNumber style={{ width: "100%" }} min={10} max={5000} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            label={
              <span>
                Wi-Fi SSID{" "}
                <Tooltip title="設定後，員工必須連接此 Wi-Fi 才能辦公室打卡。留空則僅使用 GPS 驗證。">
                  <QuestionCircleOutlined style={{ color: "#999" }} />
                </Tooltip>
              </span>
            }
            name="wifiSsid"
          >
            <Input placeholder="留空則僅使用 GPS 驗證" />
          </Form.Item>
          <Form.Item
            label={
              <span>
                固定 IP 白名單{" "}
                <Tooltip title="設定後，辦公室打卡來源 IP 必須符合清單；支援每行或逗號分隔，IPv4 可使用 CIDR。外勤打卡不受此限制。">
                  <QuestionCircleOutlined style={{ color: "#999" }} />
                </Tooltip>
              </span>
            }
            name="clockIpAllowlist"
          >
            <Input.TextArea
              rows={4}
              placeholder={"例如：203.0.113.10\n198.51.100.0/24"}
            />
          </Form.Item>
          <Form.Item label="LINE Channel ID" name="lineChannelId">
            <Input />
          </Form.Item>
          <Form.Item label="LINE Channel Secret" name="lineChannelSecret">
            <Input.Password placeholder="留空表示不更改" />
          </Form.Item>
          <Form.Item
            label="人事部門"
            name="hrDepartmentId"
            tooltip="指定人事部門，用於簽核流程中判斷人事主管"
          >
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="選擇人事部門"
              options={deptOptions}
            />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={update.isPending}>
              儲存設定
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}
