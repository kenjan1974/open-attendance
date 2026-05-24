import { useState } from "react";
import { Button, Card, DatePicker, Empty, Form, Input, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Typography, message } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  useCreateAnnouncement,
  useDeleteAnnouncement,
  useManageAnnouncements,
  usePublishedAnnouncements,
  useUpdateAnnouncement,
} from "../api/hooks/useAnnouncements";
import type { Announcement, AnnouncementPayload } from "../api/types";
import { useAuthContext } from "../lib/authContext";

const { Paragraph, Text, Title } = Typography;
const { TextArea } = Input;

const CATEGORY_OPTIONS = [
  { value: "general", label: "一般" },
  { value: "policy", label: "制度" },
  { value: "event", label: "活動" },
  { value: "system", label: "系統" },
];

function categoryLabel(value: string) {
  return CATEGORY_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

function toPayload(values: Record<string, unknown>): AnnouncementPayload {
  return {
    title: values.title as string,
    content: values.content as string,
    category: values.category as string,
    isPublished: Boolean(values.isPublished),
    publishedAt: values.publishedAt ? (values.publishedAt as dayjs.Dayjs).toISOString() : null,
    expiresAt: values.expiresAt ? (values.expiresAt as dayjs.Dayjs).toISOString() : null,
  };
}

export default function AnnouncementsPage() {
  const { canManageSettings } = useAuthContext();
  const published = usePublishedAnnouncements();
  const manage = useManageAnnouncements(canManageSettings);
  const create = useCreateAnnouncement();
  const update = useUpdateAnnouncement();
  const remove = useDeleteAnnouncement();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [form] = Form.useForm();

  const records = canManageSettings ? (manage.data ?? []) : (published.data ?? []);
  const loading = canManageSettings ? manage.isLoading : published.isLoading;

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ category: "general", isPublished: true });
    setModalOpen(true);
  };

  const openEdit = (record: Announcement) => {
    setEditing(record);
    form.setFieldsValue({
      title: record.title,
      content: record.content,
      category: record.category,
      isPublished: record.isPublished,
      publishedAt: record.publishedAt ? dayjs(record.publishedAt) : null,
      expiresAt: record.expiresAt ? dayjs(record.expiresAt) : null,
    });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...toPayload(values) });
        message.success("公告已更新");
      } else {
        await create.mutateAsync(toPayload(values));
        message.success("公告已建立");
      }
      setModalOpen(false);
    } catch {
      message.error("儲存失敗，請稍後再試");
    }
  };

  const columns: ColumnsType<Announcement> = [
    {
      title: "標題",
      dataIndex: "title",
      render: (_value, record) => (
        <Space direction="vertical" size={2}>
          <Text strong>{record.title}</Text>
          <Text type="secondary">{record.content.slice(0, 80)}</Text>
        </Space>
      ),
    },
    {
      title: "分類",
      dataIndex: "category",
      width: 90,
      render: (value: string) => <Tag>{categoryLabel(value)}</Tag>,
    },
    {
      title: "狀態",
      dataIndex: "isPublished",
      width: 90,
      render: (value: boolean) => <Tag color={value ? "success" : "default"}>{value ? "已發布" : "草稿"}</Tag>,
    },
    {
      title: "發布時間",
      dataIndex: "publishedAt",
      width: 160,
      render: (value: string | null) => (value ? dayjs(value).format("YYYY/MM/DD HH:mm") : "-"),
    },
    ...(canManageSettings
      ? [
          {
            title: "操作",
            width: 130,
            render: (_: unknown, record: Announcement) => (
              <Space>
                <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(record)} />
                <Popconfirm
                  title="確定刪除此公告？"
                  okText="刪除"
                  cancelText="取消"
                  okButtonProps={{ danger: true }}
                  onConfirm={async () => {
                    await remove.mutateAsync(record.id);
                    message.success("公告已刪除");
                  }}
                >
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size={20} style={{ width: "100%" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              資訊中心
            </Title>
            <Text type="secondary">公告、制度與系統訊息</Text>
          </div>
          {canManageSettings ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新增公告
            </Button>
          ) : null}
        </div>

        {canManageSettings ? (
          <Card>
            <Table rowKey="id" columns={columns} dataSource={records} loading={loading} pagination={{ pageSize: 10 }} />
          </Card>
        ) : (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            {loading ? <Card loading /> : null}
            {!loading && records.length === 0 ? <Empty description="目前沒有公告" /> : null}
            {records.map((record) => (
              <Card key={record.id} title={record.title} extra={<Tag>{categoryLabel(record.category)}</Tag>}>
                <Paragraph style={{ whiteSpace: "pre-wrap" }}>{record.content}</Paragraph>
                <Text type="secondary">
                  {record.publishedAt ? dayjs(record.publishedAt).format("YYYY/MM/DD HH:mm") : "尚未設定發布時間"}
                </Text>
              </Card>
            ))}
          </Space>
        )}
      </Space>

      <Modal
        title={editing ? "編輯公告" : "新增公告"}
        open={modalOpen}
        onOk={submit}
        onCancel={() => setModalOpen(false)}
        okText="儲存"
        cancelText="取消"
        confirmLoading={create.isPending || update.isPending}
        width={720}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label="標題" name="title" rules={[{ required: true, message: "請輸入標題" }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item label="內容" name="content" rules={[{ required: true, message: "請輸入內容" }]}>
            <TextArea rows={8} />
          </Form.Item>
          <Space size={16} align="start" wrap>
            <Form.Item label="分類" name="category" style={{ width: 180 }}>
              <Select options={CATEGORY_OPTIONS} />
            </Form.Item>
            <Form.Item label="發布" name="isPublished" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item label="發布時間" name="publishedAt">
              <DatePicker showTime style={{ width: 220 }} />
            </Form.Item>
            <Form.Item label="到期時間" name="expiresAt">
              <DatePicker showTime style={{ width: 220 }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
