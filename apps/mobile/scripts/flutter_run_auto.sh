#!/usr/bin/env bash
set -euo pipefail

line_channel_id="2009275631"
google_server_client_id="175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com"

if ! command -v flutter >/dev/null 2>&1; then
  echo "[錯誤] 找不到 flutter 指令，請先確認 Flutter SDK 已安裝並加入 PATH。"
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[錯誤] 找不到 node 指令，無法解析 flutter devices --machine。"
  exit 1
fi

devices_json="$(flutter devices --machine)"

parsed_line="$(printf '%s' "$devices_json" | node -e '
const fs = require("fs");
const input = fs.readFileSync(0, "utf8");
let devices = [];
try {
  devices = JSON.parse(input);
} catch {
  console.error("[錯誤] 無法解析 flutter devices --machine 的輸出。");
  process.exit(2);
}

const filtered = devices.filter((d) => {
  const id = String(d.id || "").toLowerCase();
  const platform = String(d.targetPlatform || "").toLowerCase();
  const name = String(d.name || "").toLowerCase();

  const isDesktop = ["darwin", "macos", "linux", "windows"].some((k) => platform.includes(k));
  const isWeb = id.includes("chrome") || id.includes("edge") || id.includes("web-server") || platform.includes("web");

  return !isDesktop && !isWeb;
});

if (filtered.length === 0) {
  console.error("[錯誤] 沒有偵測到可用的 Android/iOS 裝置（已排除 desktop/web）。");
  process.exit(3);
}

if (filtered.length > 1) {
  console.error("[錯誤] 偵測到多台行動裝置，為避免選錯，請改用 VS Code 的 launch configuration 手動指定裝置。\n");
  for (const d of filtered) {
    console.error(`- ${d.name} (${d.id}) [${d.targetPlatform}]`);
  }
  process.exit(4);
}

const d = filtered[0];
const name = String(d.name || "");
const nameLower = name.toLowerCase();
const platform = String(d.targetPlatform || "").toLowerCase();
const em = d.emulator === true || nameLower.includes("simulator") || nameLower.includes("emulator");

let kind = "unknown";
if (platform.includes("android")) {
  kind = em ? "android-emulator" : "android-device";
} else if (platform.includes("ios")) {
  kind = em ? "ios-simulator" : "ios-device";
}

process.stdout.write(`${d.id}\t${kind}\t${name}`);
')"

IFS=$'\t' read -r device_id device_kind device_name <<< "$parsed_line"

api_url=""

case "$device_kind" in
  android-emulator)
    api_url="http://10.0.2.2:3000/api/v1"
    ;;
  android-device)
    api_url="http://localhost:3000/api/v1"
    if command -v adb >/dev/null 2>&1; then
      echo "[資訊] 偵測到 Android 實機，先執行 adb reverse tcp:3000 tcp:3000"
      adb reverse tcp:3000 tcp:3000
    else
      echo "[警告] 找不到 adb 指令，無法自動執行 adb reverse。"
      echo "[警告] 請先設定 adb PATH，或手動執行 adb reverse tcp:3000 tcp:3000。"
    fi
    ;;
  ios-simulator)
    api_url="http://localhost:3000/api/v1"
    ;;
  ios-device)
    mac_ip="$(ifconfig | awk '/inet / && $2 != "127.0.0.1" {print $2; exit}')"
    if [[ -z "$mac_ip" ]]; then
      echo "[錯誤] 無法取得 Mac 區域 IP，請確認網路已連線。"
      exit 5
    fi
    api_url="http://${mac_ip}:3000/api/v1"
    ;;
  *)
    echo "[錯誤] 無法判斷裝置型別：$device_name ($device_id)"
    exit 6
    ;;
esac

echo "[資訊] 裝置：$device_name ($device_id)"
echo "[資訊] 型別：$device_kind"
echo "[資訊] API_URL：$api_url"

exec flutter run -d "$device_id" \
  --dart-define="API_URL=${api_url}" \
  --dart-define="LINE_CHANNEL_ID=${line_channel_id}" \
  --dart-define="GOOGLE_SERVER_CLIENT_ID=${google_server_client_id}"
