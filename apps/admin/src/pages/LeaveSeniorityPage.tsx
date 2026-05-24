import { useState } from "react";
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  InputNumber,
  Row,
  Col,
  message,
  Alert,
} from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import {
  useLeaveSeniorityRules,
  useCreateLeaveSeniorityRule,
  useUpdateLeaveSeniorityRule,
  useDeleteLeaveSeniorityRule,
  usePreviewSeniority,
} from "../api/hooks/useLeaveSeniority";
import type { LeaveSeniorityRule } from "../api/types";

export default function LeaveSeniorityPage() {
  const { data: rules = [], isLoading } = useLeaveSeniorityRules();
  const create = useCreateLeaveSeniorityRule();
  const update = useUpdateLeaveSeniorityRule();
  const remove = useDeleteLeaveSeniorityRule();
  const preview = usePreviewSeniority();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveSeniorityRule | null>(null);
  const [form] = Form.useForm();
  const [previewMonths, setPreviewMonths] = useState<number | null>(null);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };
  const openEdit = (r: LeaveSeniorityRule) => {
    setEditing(r);
    form.setFieldsValue(r);
    setModalOpen(true);
  };

  const onOk = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...values });
        message.success("年資規則已更新");
      } else {
        await create.mutateAsync(values);
        message.success("年資規則已建立");
      }
      setModalOpen(false);
    } catch {
      message.error("操作失敗");
    }
  };

  const onDelete = (r: LeaveSeniorityRule) => {
    Modal.confirm({
      title: "確定刪除此年資規則？",
      okText: "刪除",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          await remove.mutateAsync(r.id);
          message.success("已刪除");
        } catch {
          message.error("刪除失敗");
        }
      },
    });
  };

  const columns: ColumnsType<LeaveSeniorityRule> = [
    { title: "年資起（月）", dataIndex: "seniorityMonthsFrom", width: 130 },
    {
      title: "年資止（月）",
      dataIndex: "seniorityMonthsTo",
      width: 130,
      render: (v) => v ?? "無上限",
    },
    {
      title: "可享天數",
      dataIndex: "daysEntitled",
      width: 110,
      render: (v) => `${v} 天`,
    },
    {
      title: "操作",
      width: 120,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            size="small"
            onClick={() => openEdit(record)}
          >
            編輯
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            size="small"
            onClick={() => onDelete(record)}
          >
            刪除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>
        年資特休規則
      </div>
      <div
        style={{
          background: "#fff",
          padding: 24,
          borderRadius: 8,
          marginBottom: 16,
        }}
      >
        <div style={{ fontWeight: 500, marginBottom: 12 }}>年資預覽</div>
        <Row gutter={12} align="middle">
          <Col>
            <InputNumber
              min={0}
              placeholder="輸入年資月數"
              style={{ width: 160 }}
              onChange={(v) => setPreviewMonths(v)}
            />
          </Col>
          <Col>
            <Button
              onClick={async () => {
                if (previewMonths == null) return;
                try {
                  await preview.mutateAsync(previewMonths);
                } catch {
                  message.error("查詢失敗");
                }
              }}
              loading={preview.isPending}
            >
              查詢可享天數
            </Button>
          </Col>
          {preview.data && (
            <Col>
              <Alert
                type="info"
                message={`年資 ${previewMonths} 個月 → 可享 ${preview.data.daysEntitled} 天特休`}
                showIcon
              />
            </Col>
          )}
        </Row>
      </div>

      <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
        <Row justify="end" style={{ marginBottom: 16 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增規則
          </Button>
        </Row>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={rules}
          loading={isLoading}
          pagination={false}
          size="middle"
        />
      </div>

      <Modal
        title={editing ? "編輯年資規則" : "新增年資規則"}
        open={modalOpen}
        onOk={onOk}
        onCancel={() => setModalOpen(false)}
        okText="儲存"
        cancelText="取消"
        confirmLoading={create.isPending || update.isPending}
        width={380}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            label="年資起（月）"
            name="seniorityMonthsFrom"
            rules={[{ required: true }]}
          >
            <InputNumber min={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="年資止（月，留空=無上限）" name="seniorityMonthsTo">
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            label="可享天數"
            name="daysEntitled"
            rules={[{ required: true }]}
          >
            <InputNumber
              min={0}
              step={0.5}
              style={{ width: "100%" }}
              addonAfter="天"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
