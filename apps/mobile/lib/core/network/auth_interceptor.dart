// lib/core/network/auth_interceptor.dart
import 'dart:async';
import 'package:dio/dio.dart';
import '../config/app_config.dart';
import '../storage/secure_storage.dart';

class AuthInterceptor extends Interceptor {
  final Dio dio;
  final TokenService tokenService;

  Completer<String?>? _refreshCompleter;

  AuthInterceptor({required this.dio, required this.tokenService});

  @override
  void onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final token = await tokenService.getAccessToken();
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    if (err.response?.statusCode != 401) {
      handler.next(err);
      return;
    }

    // 有 refresh 正在進行中，等待它完成後重試
    if (_refreshCompleter != null) {
      final newToken = await _refreshCompleter!.future;
      if (newToken != null) {
        err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
        try {
          handler.resolve(await dio.fetch(err.requestOptions));
        } catch (_) {
          handler.next(err);
        }
      } else {
        handler.next(err);
      }
      return;
    }

    // 啟動 refresh
    _refreshCompleter = Completer<String?>();

    final refreshToken = await tokenService.getRefreshToken();
    if (refreshToken == null) {
      await tokenService.clearTokens();
      _completeRefresh(null);
      handler.next(err);
      return;
    }

    try {
      final response = await Dio().post(
        '${AppConfig.apiBaseUrl}/auth/refresh',
        options: Options(headers: {'Authorization': 'Bearer $refreshToken'}),
      );
      final newToken = response.data['data']['accessToken'] as String;
      await tokenService.saveTokens(
        accessToken: newToken,
        refreshToken: refreshToken,
      );

      _completeRefresh(newToken);

      err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
      handler.resolve(await dio.fetch(err.requestOptions));
    } catch (_) {
      await tokenService.clearTokens();
      _completeRefresh(null);
      handler.next(err);
    }
  }

  void _completeRefresh(String? token) {
    _refreshCompleter?.complete(token);
    _refreshCompleter = null;
  }
}
