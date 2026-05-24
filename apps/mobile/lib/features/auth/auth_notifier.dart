// lib/features/auth/auth_notifier.dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:dio/dio.dart';
import 'package:flutter_line_sdk/flutter_line_sdk.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';
import '../../core/config/app_config.dart';
import '../../core/models/employee.dart';
import '../../core/network/dio_client.dart';
import '../../core/services/fcm_service.dart';
import '../../core/storage/secure_storage.dart';
import 'social_auth_exception.dart';

class LineLoginResult {
  final String status; // 'success' | 'unbound'
  final String? tempToken;
  const LineLoginResult({required this.status, this.tempToken});
}

class SocialLoginResult {
  final String status; // 'success' | 'unbound'
  final String provider; // 'google' | 'apple'
  final String? tempToken;

  const SocialLoginResult({
    required this.status,
    required this.provider,
    this.tempToken,
  });
}

class AuthState {
  final bool isChecking; // 初始化中（讀取儲存的 Token）
  final bool isLoggedIn;
  final Employee? employee;

  const AuthState({
    this.isChecking = true,
    this.isLoggedIn = false,
    this.employee,
  });

  AuthState copyWith({
    bool? isChecking,
    bool? isLoggedIn,
    Employee? employee,
  }) => AuthState(
    isChecking: isChecking ?? this.isChecking,
    isLoggedIn: isLoggedIn ?? this.isLoggedIn,
    employee: employee ?? this.employee,
  );
}

class AuthNotifier extends Notifier<AuthState> {
  late TokenService _tokenService;
  late Dio _dio;

  void _initFcmSafely() {
    final fcm = ref.read(fcmServiceProvider);
    fcm.reset();
    fcm.init().catchError((_) {});
  }

  @override
  AuthState build() {
    _tokenService = ref.read(tokenServiceProvider);
    _dio = ref.read(authenticatedDioProvider);
    _checkStoredAuth();
    return const AuthState(isChecking: true);
  }

  /// APP 啟動時檢查是否有有效 Token
  Future<void> _checkStoredAuth() async {
    final token = await _tokenService.getAccessToken();
    if (token == null) {
      state = const AuthState(isLoggedIn: false, isChecking: false);
      return;
    }
    // 有 Token 就呼叫 /auth/me 取得員工資料
    try {
      final response = await _dio.get('/auth/me');
      final data = response.data['data'] as Map<String, dynamic>;
      state = AuthState(
        isLoggedIn: true,
        isChecking: false,
        employee: Employee.fromJson(data),
      );
      _initFcmSafely();
    } catch (_) {
      // Token 失效，清除並要求重新登入
      await _tokenService.clearTokens();
      state = const AuthState(isLoggedIn: false, isChecking: false);
    }
  }

  /// 帳密登入
  Future<void> loginWithPassword({
    required String empNo,
    required String password,
  }) async {
    try {
      final response = await _dio.post(
        '/auth/login',
        data: {'empNo': empNo, 'password': password},
      );
      final data = response.data['data'] as Map<String, dynamic>;
      await _tokenService.saveTokens(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
      );
      state = AuthState(
        isLoggedIn: true,
        isChecking: false,
        employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
      );
      _initFcmSafely();
    } on DioException catch (e) {
      // 401：帳號或密碼錯誤，從後端回應取得錯誤訊息
      if (e.response?.statusCode == 401) {
        final msg = e.response?.data?['error'] as String? ?? '員工編號或密碼錯誤';
        throw Exception(msg);
      }
      rethrow;
    }
  }

  /// LINE 登入（APP 端）
  Future<LineLoginResult> loginWithLine() async {
    // ── Stage 1：呼叫 LINE SDK ─────────────────────────
    // 客戶最常卡在這裡（access-auto.line.me 連不上、ERR_CONNECTION_CLOSED）
    // 這裡 throw 的話請求根本進不到後端，所以一定要捕捉並結構化。
    final String lineAccessToken;
    try {
      final result = await LineSDK.instance.login(scopes: ['profile', 'openid']);
      lineAccessToken = result.accessToken.value;
    } on PlatformException catch (e) {
      throw _wrapLineSdkException(e);
    } catch (e, st) {
      throw SocialAuthException(
        provider: 'line',
        stage: SocialAuthStage.sdk,
        userMessage: 'LINE 登入過程發生未預期錯誤，請重試或改用 4G/5G 網路。',
        technicalDetails: '${e.runtimeType}: $e\n$st',
        suggestNetworkSwitch: true,
      );
    }

    // ── Stage 2：把 LINE access token 換成系統 JWT ─────
    try {
      final response = await _dio.post(
        '/auth/line/mobile',
        data: {'lineAccessToken': lineAccessToken},
      );
      final data = response.data['data'] as Map<String, dynamic>;

      if (data['status'] == 'bound') {
        await _tokenService.saveTokens(
          accessToken: data['accessToken'] as String,
          refreshToken: data['refreshToken'] as String,
        );
        state = AuthState(
          isLoggedIn: true,
          isChecking: false,
          employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
        );
        _initFcmSafely();
        return const LineLoginResult(status: 'success');
      } else {
        // 需要帳號綁定（回傳 tempToken 供 LineBindScreen 使用）
        return LineLoginResult(
          status: 'unbound',
          tempToken: data['tempToken'] as String,
        );
      }
    } on DioException catch (e) {
      throw _wrapApiDioException(provider: 'line', error: e);
    }
  }

  /// 把 flutter_line_sdk 拋出的 PlatformException 轉成結構化錯誤
  SocialAuthException _wrapLineSdkException(PlatformException e) {
    final code = e.code.toUpperCase();
    final raw = '${e.code}: ${e.message ?? ''}\n${e.details ?? ''}'.trim();

    // 使用者按了取消／返回——不是錯誤
    if (code == 'CANCEL' || code == 'CANCELLED' || code == 'USER_CANCEL') {
      return SocialAuthException(
        provider: 'line',
        stage: SocialAuthStage.sdk,
        userMessage: '已取消 LINE 登入',
        technicalDetails: raw,
        code: e.code,
        userCancelled: true,
      );
    }

    // 連線類錯誤：access-auto.line.me 連不到、TLS / DNS / 防火牆
    final msg = (e.message ?? '').toLowerCase();
    final looksLikeNetwork = code.contains('NETWORK') ||
        code.contains('AUTHENTICATION_AGENT') ||
        msg.contains('connection') ||
        msg.contains('connect') ||
        msg.contains('network') ||
        msg.contains('timed out') ||
        msg.contains('ssl') ||
        msg.contains('tls');

    return SocialAuthException(
      provider: 'line',
      stage: SocialAuthStage.sdk,
      userMessage: looksLikeNetwork
          ? '無法連上 LINE 認證伺服器。\n'
              '通常是 Wi-Fi 環境擋掉了 LINE 域名（access-auto.line.me）。'
          : 'LINE 登入失敗（${e.code}）。請重試，或聯絡管理員。',
      technicalDetails: raw,
      code: e.code,
      suggestNetworkSwitch: looksLikeNetwork,
    );
  }

  /// 把後端 API 的 DioException 轉成結構化錯誤
  SocialAuthException _wrapApiDioException({
    required String provider,
    required DioException error,
  }) {
    final status = error.response?.statusCode;
    final body = error.response?.data;
    final apiMsg = body is Map<String, dynamic>
        ? (body['error'] ?? body['message']) as String?
        : null;
    final raw =
        'DioException(${error.type.name}) status=$status\n${error.requestOptions.uri}\n${body ?? error.message ?? ''}';

    // 連線層錯誤（沒拿到 response）
    if (error.response == null) {
      final isTimeout = error.type == DioExceptionType.connectionTimeout ||
          error.type == DioExceptionType.sendTimeout ||
          error.type == DioExceptionType.receiveTimeout;
      return SocialAuthException(
        provider: provider,
        stage: SocialAuthStage.api,
        userMessage: isTimeout
            ? '伺服器回應逾時，請確認網路後重試。'
            : '無法連線到伺服器，請確認網路後重試。',
        technicalDetails: raw,
        code: error.type.name,
        suggestNetworkSwitch: true,
      );
    }

    if (status == 401) {
      return SocialAuthException(
        provider: provider,
        stage: SocialAuthStage.api,
        userMessage: apiMsg ?? '$provider 驗證失敗，請重試',
        technicalDetails: raw,
        httpStatus: status,
      );
    }

    return SocialAuthException(
      provider: provider,
      stage: SocialAuthStage.api,
      userMessage: apiMsg ?? '$provider 登入失敗（HTTP $status）',
      technicalDetails: raw,
      httpStatus: status,
    );
  }

  /// Google 登入（Android）
  Future<SocialLoginResult> loginWithGoogle() async {
    final googleSignIn = GoogleSignIn(
      serverClientId: AppConfig.googleServerClientId.isEmpty
          ? null
          : AppConfig.googleServerClientId,
    );
    final GoogleSignInAccount? account;
    try {
      account = await googleSignIn.signIn();
    } on PlatformException catch (e) {
      throw _wrapGoogleSdkException(e);
    } catch (e, st) {
      throw SocialAuthException(
        provider: 'google',
        stage: SocialAuthStage.sdk,
        userMessage: 'Google 登入過程發生未預期錯誤，請重試或改用 4G/5G 網路。',
        technicalDetails: '${e.runtimeType}: $e\n$st',
        suggestNetworkSwitch: true,
      );
    }
    if (account == null) {
      throw const SocialAuthException(
        provider: 'google',
        stage: SocialAuthStage.sdk,
        userMessage: '已取消 Google 登入',
        technicalDetails: 'GoogleSignIn.signIn() returned null',
        userCancelled: true,
      );
    }

    final auth = await account.authentication;
    final idToken = auth.idToken;
    if (idToken == null || idToken.isEmpty) {
      throw const SocialAuthException(
        provider: 'google',
        stage: SocialAuthStage.sdk,
        userMessage: '無法取得 Google ID Token，請重試。',
        technicalDetails: 'idToken is null or empty',
      );
    }

    try {
      final response = await _dio.post(
        '/auth/google/mobile',
        data: {'idToken': idToken},
      );
      return await _handleSocialLoginResponse(
        provider: 'google',
        data: response.data['data'] as Map<String, dynamic>,
      );
    } on DioException catch (e) {
      throw _wrapApiDioException(provider: 'google', error: e);
    }
  }

  /// Apple 登入（iOS）
  Future<SocialLoginResult> loginWithApple() async {
    final AuthorizationCredentialAppleID credential;
    try {
      credential = await SignInWithApple.getAppleIDCredential(
        scopes: [
          AppleIDAuthorizationScopes.email,
          AppleIDAuthorizationScopes.fullName,
        ],
      );
    } on SignInWithAppleAuthorizationException catch (e) {
      throw _wrapAppleSdkException(e);
    } catch (e, st) {
      throw SocialAuthException(
        provider: 'apple',
        stage: SocialAuthStage.sdk,
        userMessage: 'Apple 登入過程發生未預期錯誤，請重試。',
        technicalDetails: '${e.runtimeType}: $e\n$st',
      );
    }

    final identityToken = credential.identityToken;
    if (identityToken == null || identityToken.isEmpty) {
      throw const SocialAuthException(
        provider: 'apple',
        stage: SocialAuthStage.sdk,
        userMessage: '無法取得 Apple identity token，請重試。',
        technicalDetails: 'identityToken is null or empty',
      );
    }

    final fullName = [
      credential.givenName,
      credential.familyName,
    ].whereType<String>().where((part) => part.isNotEmpty).join(' ');

    try {
      final response = await _dio.post(
        '/auth/apple/mobile',
        data: {
          'identityToken': identityToken,
          if (fullName.isNotEmpty) 'fullName': fullName,
        },
      );
      return await _handleSocialLoginResponse(
        provider: 'apple',
        data: response.data['data'] as Map<String, dynamic>,
      );
    } on DioException catch (e) {
      throw _wrapApiDioException(provider: 'apple', error: e);
    }
  }

  SocialAuthException _wrapGoogleSdkException(PlatformException e) {
    final code = e.code;
    final raw = '${e.code}: ${e.message ?? ''}\n${e.details ?? ''}'.trim();

    // GoogleSignIn 的取消狀態（Android 上是 sign_in_canceled）
    if (code == 'sign_in_canceled' ||
        code == 'cancelled' ||
        code == 'CANCELED') {
      return SocialAuthException(
        provider: 'google',
        stage: SocialAuthStage.sdk,
        userMessage: '已取消 Google 登入',
        technicalDetails: raw,
        code: code,
        userCancelled: true,
      );
    }

    // sign_in_failed + statusCode 10 = DEVELOPER_ERROR (SHA-1 / 套件名錯誤)
    if (code == 'sign_in_failed' &&
        (e.message?.contains('10') == true ||
            e.details?.toString().contains('10') == true)) {
      return SocialAuthException(
        provider: 'google',
        stage: SocialAuthStage.sdk,
        userMessage:
            'Google 登入設定錯誤（DEVELOPER_ERROR）。\n請確認 Android OAuth 的 package name 與 Play App Signing SHA-1。',
        technicalDetails: raw,
        code: code,
      );
    }

    return SocialAuthException(
      provider: 'google',
      stage: SocialAuthStage.sdk,
      userMessage: 'Google 登入失敗：${e.message ?? e.code}',
      technicalDetails: raw,
      code: code,
      suggestNetworkSwitch: code.toLowerCase().contains('network'),
    );
  }

  SocialAuthException _wrapAppleSdkException(
    SignInWithAppleAuthorizationException e,
  ) {
    final raw = '${e.code}: ${e.message}';

    if (e.code == AuthorizationErrorCode.canceled) {
      return SocialAuthException(
        provider: 'apple',
        stage: SocialAuthStage.sdk,
        userMessage: '已取消 Apple 登入',
        technicalDetails: raw,
        code: e.code.name,
        userCancelled: true,
      );
    }

    final isNetwork = e.code == AuthorizationErrorCode.failed ||
        e.message.toLowerCase().contains('network') ||
        e.message.toLowerCase().contains('connect');

    return SocialAuthException(
      provider: 'apple',
      stage: SocialAuthStage.sdk,
      userMessage: isNetwork
          ? '無法連上 Apple 認證伺服器，請確認網路後重試。'
          : 'Apple 登入失敗：${e.message}',
      technicalDetails: raw,
      code: e.code.name,
      suggestNetworkSwitch: isNetwork,
    );
  }

  Future<SocialLoginResult> _handleSocialLoginResponse({
    required String provider,
    required Map<String, dynamic> data,
  }) async {
    if (data['status'] == 'bound') {
      await _saveSocialLogin(data);
      return SocialLoginResult(status: 'success', provider: provider);
    }

    return SocialLoginResult(
      status: 'unbound',
      provider: provider,
      tempToken: data['tempToken'] as String,
    );
  }

  Future<void> _saveSocialLogin(Map<String, dynamic> data) async {
    await _tokenService.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    state = AuthState(
      isLoggedIn: true,
      isChecking: false,
      employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
    );
    _initFcmSafely();
  }

  /// LINE 帳號綁定（tempToken 15 分鐘有效）
  Future<void> bindLine({
    required String empNo,
    required String bindingCode,
    required String tempToken,
  }) async {
    // 用另一個 Dio 實例以避免 AuthInterceptor 干擾（tempToken 非 accessToken）
    final response = await Dio().post(
      '${AppConfig.apiBaseUrl}/auth/line/bind',
      data: {'empNo': empNo, 'bindingCode': bindingCode},
      options: Options(headers: {'Authorization': 'Bearer $tempToken'}),
    );
    final data = response.data['data'] as Map<String, dynamic>;
    await _tokenService.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    state = AuthState(
      isLoggedIn: true,
      isChecking: false,
      employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
    );
    _initFcmSafely();
  }

  /// Google / Apple 帳號綁定（tempToken 15 分鐘有效）
  Future<void> bindSocial({
    required String provider,
    required String empNo,
    required String password,
    required String tempToken,
  }) async {
    final response = await Dio().post(
      '${AppConfig.apiBaseUrl}/auth/$provider/bind',
      data: {'empNo': empNo, 'password': password},
      options: Options(headers: {'Authorization': 'Bearer $tempToken'}),
    );
    final data = response.data['data'] as Map<String, dynamic>;
    await _tokenService.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    state = AuthState(
      isLoggedIn: true,
      isChecking: false,
      employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
    );
    _initFcmSafely();
  }

  /// 變更密碼
  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    await _dio.patch(
      '/auth/password',
      data: {'currentPassword': currentPassword, 'newPassword': newPassword},
    );
  }

  /// 解除 LINE 綁定，並更新本地員工資料
  Future<void> unbindLine() async {
    await _dio.delete('/auth/line');
    final response = await _dio.get('/auth/me');
    final data = response.data['data'] as Map<String, dynamic>;
    state = state.copyWith(employee: Employee.fromJson(data));
  }

  /// 解除 Google 綁定，並更新本地員工資料
  Future<void> unbindGoogle() async {
    await _dio.delete('/auth/google');
    final response = await _dio.get('/auth/me');
    final data = response.data['data'] as Map<String, dynamic>;
    state = state.copyWith(employee: Employee.fromJson(data));
  }

  /// 解除 Apple 綁定，並更新本地員工資料
  Future<void> unbindApple() async {
    await _dio.delete('/auth/apple');
    final response = await _dio.get('/auth/me');
    final data = response.data['data'] as Map<String, dynamic>;
    state = state.copyWith(employee: Employee.fromJson(data));
  }

  /// 刷新員工資料（用於外部狀態變更後）
  void refreshEmployee(Map<String, dynamic> data) {
    final emp = Employee.fromJson(data);
    state = state.copyWith(employee: emp);
  }

  /// 登出
  Future<void> logout() async {
    // 先 deregister FCM（token 仍有效），再執行登出
    await ref.read(fcmServiceProvider).deregisterToken();
    try {
      await _dio.post('/auth/logout');
    } catch (_) {}
    await _tokenService.clearTokens();
    state = const AuthState(isLoggedIn: false, isChecking: false);
  }
}

final authProvider = NotifierProvider<AuthNotifier, AuthState>(
  AuthNotifier.new,
);
