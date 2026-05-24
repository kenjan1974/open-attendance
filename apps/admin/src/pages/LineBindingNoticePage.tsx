import { Button, Result, Typography } from "antd";
import { useNavigate, useSearchParams } from "react-router-dom";

const { Paragraph, Text } = Typography;

export default function LineBindingNoticePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const displayName = params.get("displayName") || "";

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f5f5f5",
      }}
    >
      <Result
        status="info"
        title="LINE 帳號尚未綁定"
        subTitle={
          displayName ? `LINE 名稱：${displayName}` : "找不到對應的員工帳號。"
        }
        extra={[
          <div key="hint" style={{ maxWidth: 480, margin: "0 auto" }}>
            <Paragraph>
              <Text>
                為避免綁定錯誤，
                <Text strong>後台 Web 不提供 LINE 綁定功能</Text>
                。請使用差勤管理 App 完成綁定後，再回到此頁以 LINE 登入。
              </Text>
            </Paragraph>
            <Paragraph type="secondary" style={{ fontSize: 13 }}>
              綁定步驟：請聯繫管理員產生「LINE 綁定碼」，於 App
              登入頁輸入即可完成綁定。
            </Paragraph>
          </div>,
          <Button
            key="back"
            type="primary"
            onClick={() => navigate("/login", { replace: true })}
          >
            返回登入
          </Button>,
        ]}
      />
    </div>
  );
}
