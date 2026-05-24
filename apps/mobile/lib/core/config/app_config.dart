// lib/core/config/app_config.dart
class AppConfig {
  // 透過 --dart-define=API_URL=xxx 注入，預設為 Android 模擬器位址
  static const String apiBaseUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );

  // 填入 LINE Developer Console 的 Channel ID
  static const String lineChannelId = String.fromEnvironment(
    'LINE_CHANNEL_ID',
    defaultValue: 'YOUR_LINE_CHANNEL_ID',
  );

  // Google OAuth Web Client ID，供 Android Google Sign-In 取得 server auth ID token
  static const String googleServerClientId = String.fromEnvironment(
    'GOOGLE_SERVER_CLIENT_ID',
    defaultValue: '',
  );
}
