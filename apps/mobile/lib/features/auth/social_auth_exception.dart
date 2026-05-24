/// 社群登入（LINE / Google / Apple）失敗的結構化例外
///
/// 動機：客戶 iPhone 在 LINE OAuth 階段就失敗（看到 access-auto.line.me
/// 的 ERR_CONNECTION_CLOSED），請求根本到不了後端，原本只能拿到一個
/// 不易除錯的 PlatformException。
///
/// 此類別把所有 metadata（階段、錯誤碼、建議）打包，方便：
/// - 在錯誤對話框中顯示細節並讓使用者複製
/// - 透過 LoginErrorReporter 回傳給 API（寫進 Azure log）
enum SocialAuthStage { sdk, api, unknown }

class SocialAuthException implements Exception {
  /// 'line' | 'google' | 'apple'
  final String provider;

  /// 失敗階段：sdk = 在 SDK 層失敗（OAuth/連線）；api = 在後端 API 失敗
  final SocialAuthStage stage;

  /// 給使用者看的友善訊息（一句話、帶建議）
  final String userMessage;

  /// 給工程師看的技術細節（PlatformException stack 等）
  final String technicalDetails;

  /// 平台錯誤碼（例：PlatformException.code）
  final String? code;

  /// 後端回應的 HTTP 狀態碼
  final int? httpStatus;

  /// 是否疑似網路問題（會在對話框顯示「改用 4G/5G」建議）
  final bool suggestNetworkSwitch;

  /// 是否使用者主動取消（這種狀況不顯示錯誤對話框、也不上報）
  final bool userCancelled;

  const SocialAuthException({
    required this.provider,
    required this.stage,
    required this.userMessage,
    required this.technicalDetails,
    this.code,
    this.httpStatus,
    this.suggestNetworkSwitch = false,
    this.userCancelled = false,
  });

  @override
  String toString() => 'SocialAuthException($provider/$stage: $userMessage)';
}
