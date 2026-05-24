// lib/features/auth/presentation/login_screen.dart
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';
import '../../../core/services/login_error_reporter.dart';
import '../auth_notifier.dart';
import '../social_auth_exception.dart';
import 'widgets/login_error_dialog.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _empNoController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isLoading = false;
  bool _obscurePassword = true;

  @override
  void dispose() {
    _empNoController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _handlePasswordLogin() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isLoading = true);

    try {
      await ref
          .read(authProvider.notifier)
          .loginWithPassword(
            empNo: _empNoController.text.trim(),
            password: _passwordController.text,
          );
      if (mounted) context.go('/home');
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('登入失敗：${_extractErrorMessage(e)}'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _handleLineLogin() async {
    setState(() => _isLoading = true);
    try {
      final result = await ref.read(authProvider.notifier).loginWithLine();
      if (!mounted) return;
      if (result.status == 'unbound') {
        context.go('/line-bind', extra: result.tempToken);
      } else {
        context.go('/home');
      }
    } on SocialAuthException catch (e) {
      await _handleSocialAuthError(e);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('LINE 登入失敗：${_extractErrorMessage(e)}'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _handleSocialLogin(String provider) async {
    setState(() => _isLoading = true);
    try {
      final notifier = ref.read(authProvider.notifier);
      final result = provider == 'google'
          ? await notifier.loginWithGoogle()
          : await notifier.loginWithApple();
      if (!mounted) return;
      if (result.status == 'unbound') {
        context.go(
          '/social-bind',
          extra: {'provider': result.provider, 'tempToken': result.tempToken},
        );
      } else {
        context.go('/home');
      }
    } on SocialAuthException catch (e) {
      await _handleSocialAuthError(e);
    } catch (e) {
      if (mounted) {
        final label = provider == 'google' ? 'Google' : 'Apple';
        final message = _extractErrorMessage(e);
        final content = message.startsWith('$label 登入失敗')
            ? message
            : '$label 登入失敗：$message';
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(content),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _handleSocialAuthError(SocialAuthException error) async {
    // 使用者主動取消：不顯示錯誤、不上報
    if (error.userCancelled) return;

    // best-effort 把錯誤回傳 API（寫進 Azure log），不 await 不擋 UI
    unawaited(ref.read(loginErrorReporterProvider).report(error));

    if (!mounted) return;
    await LoginErrorDialog.show(context, error);
  }

  String _extractErrorMessage(Object e) {
    // 嘗試從 DioException 取得後端錯誤訊息
    final toString = e.toString();
    if (toString.contains('員工編號或密碼錯誤')) return '員工編號或密碼錯誤';
    if (toString.contains('Connection') ||
        toString.contains('timeout') ||
        toString.contains('SocketException')) {
      return '無法連線到伺服器，請確認網路連線';
    }
    if (toString.contains('DioException')) return '網路連線錯誤，請稍後再試';
    return toString.replaceAll('Exception: ', '');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 400),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Form(
              key: _formKey,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const SizedBox(height: 60),
                  // Logo + 標題
                  Container(
                    width: 80,
                    height: 80,
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.primary,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: const Icon(
                      Icons.fingerprint,
                      color: Colors.white,
                      size: 48,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    '差勤管理系統',
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    '請登入您的帳號',
                    style: Theme.of(
                      context,
                    ).textTheme.bodyMedium?.copyWith(color: Colors.grey),
                  ),
                  const SizedBox(height: 40),
                  // 員工編號
                  TextFormField(
                    controller: _empNoController,
                    decoration: const InputDecoration(
                      labelText: '員工編號',
                      prefixIcon: Icon(Icons.badge),
                      border: OutlineInputBorder(),
                    ),
                    textInputAction: TextInputAction.next,
                    validator: (v) => v?.isEmpty == true ? '請輸入員工編號' : null,
                  ),
                  const SizedBox(height: 16),
                  // 密碼
                  TextFormField(
                    controller: _passwordController,
                    obscureText: _obscurePassword,
                    decoration: InputDecoration(
                      labelText: '密碼',
                      prefixIcon: const Icon(Icons.lock),
                      border: const OutlineInputBorder(),
                      suffixIcon: IconButton(
                        tooltip: _obscurePassword ? '顯示密碼' : '隱藏密碼',
                        icon: Icon(
                          _obscurePassword
                              ? Icons.visibility_off
                              : Icons.visibility,
                        ),
                        onPressed: () => setState(
                          () => _obscurePassword = !_obscurePassword,
                        ),
                      ),
                    ),
                    textInputAction: TextInputAction.done,
                    onFieldSubmitted: (_) =>
                        _isLoading ? null : _handlePasswordLogin(),
                    validator: (v) => v?.isEmpty == true ? '請輸入密碼' : null,
                  ),
                  const SizedBox(height: 24),
                  // 登入按鈕
                  SizedBox(
                    width: double.infinity,
                    height: 50,
                    child: ElevatedButton(
                      onPressed: _isLoading ? null : _handlePasswordLogin,
                      style: ElevatedButton.styleFrom(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                      child: _isLoading
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Text('登入', style: TextStyle(fontSize: 16)),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      const Expanded(child: Divider()),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        child: Text(
                          '或',
                          style: TextStyle(color: Colors.grey.shade600),
                        ),
                      ),
                      const Expanded(child: Divider()),
                    ],
                  ),
                  const SizedBox(height: 16),
                  // LINE 登入按鈕
                  SizedBox(
                    width: double.infinity,
                    height: 50,
                    child: OutlinedButton.icon(
                      icon: const Icon(
                        Icons.chat_bubble,
                        color: Color(0xFF06C755),
                      ),
                      label: const Text(
                        '以 LINE 登入',
                        style: TextStyle(fontSize: 16),
                      ),
                      onPressed: _isLoading ? null : _handleLineLogin,
                      style: OutlinedButton.styleFrom(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                        side: const BorderSide(color: Color(0xFF06C755)),
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '若連不上 LINE，請改用 4G/5G 行動網路重試',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 11,
                      color: Colors.grey.shade600,
                    ),
                  ),
                  if (defaultTargetPlatform == TargetPlatform.android) ...[
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      height: 50,
                      child: OutlinedButton.icon(
                        icon: const Icon(Icons.g_mobiledata, size: 28),
                        label: const Text(
                          '以 Google 登入',
                          style: TextStyle(fontSize: 16),
                        ),
                        onPressed: _isLoading
                            ? null
                            : () => _handleSocialLogin('google'),
                        style: OutlinedButton.styleFrom(
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(8),
                          ),
                        ),
                      ),
                    ),
                  ],
                  if (defaultTargetPlatform == TargetPlatform.iOS) ...[
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      height: 50,
                      child: SignInWithAppleButton(
                        onPressed: _isLoading
                            ? () {}
                            : () => _handleSocialLogin('apple'),
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                  ],
                  const SizedBox(height: 40),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
