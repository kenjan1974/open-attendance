// lib/core/network/dio_client.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../config/app_config.dart';
import '../storage/secure_storage.dart';
import 'auth_interceptor.dart';

// TokenService provider（flutter_secure_storage 封裝）
final tokenServiceProvider = Provider<TokenService>((ref) => TokenService());

// 已掛載 AuthInterceptor 的 Dio 實例
final authenticatedDioProvider = Provider<Dio>((ref) {
  final tokenService = ref.read(tokenServiceProvider);
  final dio = Dio(
    BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 10),
      headers: {'Content-Type': 'application/json'},
    ),
  );
  dio.interceptors.add(AuthInterceptor(dio: dio, tokenService: tokenService));
  return dio;
});
