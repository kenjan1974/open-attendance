// lib/features/profile/presentation/profile_screen.dart
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../auth/auth_notifier.dart';
import '../../approvals/approvals_api.dart';
import '../../../core/models/api_error.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final employee = ref.watch(authProvider).employee;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('個人')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (employee != null) ...[
            // 頭像 + 姓名區塊
            Center(
              child: Column(
                children: [
                  CircleAvatar(
                    radius: 44,
                    backgroundColor: theme.colorScheme.primaryContainer,
                    child: Text(
                      employee.name.isNotEmpty
                          ? employee.name.characters.first
                          : '?',
                      style: TextStyle(
                        fontSize: 36,
                        color: theme.colorScheme.onPrimaryContainer,
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(employee.name, style: theme.textTheme.titleLarge),
                  const SizedBox(height: 4),
                  Text(
                    '員工編號：${employee.empNo}',
                    style: const TextStyle(color: Colors.grey),
                  ),
                  const SizedBox(height: 4),
                  _RoleChip(role: employee.role),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // LINE 綁定狀態
            Card(
              child: employee.lineUserId != null
                  ? ListTile(
                      leading: const Icon(
                        Icons.chat_bubble,
                        color: Color(0xFF06C755),
                      ),
                      title: const Text('LINE 已綁定'),
                      subtitle: const Text('帳號已與 LINE 帳號連結'),
                      trailing: TextButton(
                        style: TextButton.styleFrom(
                          foregroundColor: Colors.red,
                        ),
                        onPressed: () => _confirmUnbindLine(context, ref),
                        child: const Text('解除綁定'),
                      ),
                    )
                  : ListTile(
                      leading: const Icon(
                        Icons.chat_bubble_outline,
                        color: Colors.grey,
                      ),
                      title: const Text('LINE 尚未綁定'),
                      subtitle: const Text('綁定後可透過 LINE 接收通知'),
                      trailing: TextButton(
                        onPressed: () async {
                          final result = await ref
                              .read(authProvider.notifier)
                              .loginWithLine();
                          if (result.status == 'unbound' &&
                              context.mounted &&
                              result.tempToken != null) {
                            context.push('/line-bind', extra: result.tempToken);
                          }
                        },
                        child: const Text('立即綁定'),
                      ),
                    ),
            ),
            const SizedBox(height: 8),
            if (defaultTargetPlatform == TargetPlatform.android) ...[
              _SocialBindingCard(
                label: 'Google',
                isBound: employee.googleId != null,
                icon: Icons.g_mobiledata,
                color: Colors.blue,
                onBind: () => _bindSocialFromProfile(context, ref, 'google'),
                onUnbind: () => _confirmUnbindSocial(context, ref, 'google'),
              ),
              const SizedBox(height: 8),
            ],
            if (defaultTargetPlatform == TargetPlatform.iOS) ...[
              _SocialBindingCard(
                label: 'Apple',
                isBound: employee.appleId != null,
                icon: Icons.apple,
                color: Colors.black,
                onBind: () => _bindSocialFromProfile(context, ref, 'apple'),
                onUnbind: () => _confirmUnbindSocial(context, ref, 'apple'),
              ),
              const SizedBox(height: 8),
            ],

            // 快捷功能
            Card(
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.assignment_outlined),
                    title: const Text('我的申請紀錄'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.go('/requests'),
                  ),
                  const Divider(height: 1, indent: 56),
                  _ApprovalCenterEntry(),
                  const Divider(height: 1, indent: 56),
                  ListTile(
                    leading: const Icon(Icons.calendar_today_outlined),
                    title: const Text('月出勤報表'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push('/calendar/report'),
                  ),
                  const Divider(height: 1, indent: 56),
                  ListTile(
                    leading: const Icon(Icons.lock_outline),
                    title: const Text('變更密碼'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => _showChangePasswordDialog(context, ref),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),

            // 關於系統
            Card(
              child: ListTile(
                leading: const Icon(Icons.info_outline),
                title: const Text('關於系統'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => showAboutDialog(
                  context: context,
                  applicationName: '差勤管理系統',
                  applicationVersion: '1.0.0',
                  applicationLegalese: '\u00a9 2026 All rights reserved.',
                  children: const [
                    SizedBox(height: 16),
                    Text('後端 API：v1'),
                    SizedBox(height: 8),
                    Text('技術支援：support@company.com'),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 8),
          ],

          // 登出
          Card(
            child: ListTile(
              leading: const Icon(Icons.logout, color: Colors.red),
              title: const Text('登出', style: TextStyle(color: Colors.red)),
              onTap: () async {
                final confirmed = await showDialog<bool>(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    title: const Text('確認登出'),
                    content: const Text('確定要登出嗎？'),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx, false),
                        child: const Text('取消'),
                      ),
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.red,
                        ),
                        onPressed: () => Navigator.pop(ctx, true),
                        child: const Text(
                          '登出',
                          style: TextStyle(color: Colors.white),
                        ),
                      ),
                    ],
                  ),
                );
                if (confirmed == true && context.mounted) {
                  await ref.read(authProvider.notifier).logout();
                }
              },
            ),
          ),
        ],
      ),
    );
  }

  void _showChangePasswordDialog(BuildContext context, WidgetRef ref) {
    final currentPwCtrl = TextEditingController();
    final newPwCtrl = TextEditingController();
    final confirmPwCtrl = TextEditingController();
    final formKey = GlobalKey<FormState>();

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('變更密碼'),
        content: Form(
          key: formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: currentPwCtrl,
                obscureText: true,
                decoration: const InputDecoration(labelText: '目前密碼'),
                validator: (v) => v == null || v.isEmpty ? '請輸入目前密碼' : null,
              ),
              const SizedBox(height: 8),
              TextFormField(
                controller: newPwCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: '新密碼（8碼以上，含英文與數字）',
                ),
                validator: (v) {
                  if (v == null || v.length < 8) return '新密碼需至少 8 個字元';
                  if (!RegExp(r'^(?=.*[a-zA-Z])(?=.*\d).+$').hasMatch(v)) {
                    return '需包含英文與數字';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 8),
              TextFormField(
                controller: confirmPwCtrl,
                obscureText: true,
                decoration: const InputDecoration(labelText: '確認新密碼'),
                validator: (v) => v != newPwCtrl.text ? '兩次輸入的密碼不一致' : null,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          ElevatedButton(
            onPressed: () async {
              if (!formKey.currentState!.validate()) return;
              try {
                await ref
                    .read(authProvider.notifier)
                    .changePassword(
                      currentPassword: currentPwCtrl.text,
                      newPassword: newPwCtrl.text,
                    );
                if (ctx.mounted) Navigator.pop(ctx);
                if (context.mounted) {
                  ScaffoldMessenger.of(
                    context,
                  ).showSnackBar(const SnackBar(content: Text('密碼已變更成功')));
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(extractApiErrorMessage(e))),
                  );
                }
              }
            },
            child: const Text('確認'),
          ),
        ],
      ),
    );
  }

  void _confirmUnbindLine(BuildContext context, WidgetRef ref) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('解除 LINE 綁定'),
        content: const Text('解除綁定後將無法透過 LINE 登入與接收通知。確定要解除嗎？'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () async {
              Navigator.pop(ctx);
              try {
                await ref.read(authProvider.notifier).unbindLine();
                if (context.mounted) {
                  ScaffoldMessenger.of(
                    context,
                  ).showSnackBar(const SnackBar(content: Text('已解除 LINE 綁定')));
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(extractApiErrorMessage(e))),
                  );
                }
              }
            },
            child: const Text('確認解除', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  Future<void> _bindSocialFromProfile(
    BuildContext context,
    WidgetRef ref,
    String provider,
  ) async {
    try {
      final notifier = ref.read(authProvider.notifier);
      final result = provider == 'google'
          ? await notifier.loginWithGoogle()
          : await notifier.loginWithApple();
      if (!context.mounted) return;
      if (result.status == 'unbound' && result.tempToken != null) {
        context.push(
          '/social-bind',
          extra: {'provider': result.provider, 'tempToken': result.tempToken},
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              '已綁定 ${provider == 'google' ? 'Google' : 'Apple'} 帳號',
            ),
          ),
        );
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(extractApiErrorMessage(e))));
      }
    }
  }

  void _confirmUnbindSocial(
    BuildContext context,
    WidgetRef ref,
    String provider,
  ) {
    final label = provider == 'google' ? 'Google' : 'Apple';
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('解除 $label 綁定'),
        content: Text('解除綁定後將無法透過 $label 登入。確定要解除嗎？'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () async {
              Navigator.pop(ctx);
              try {
                if (provider == 'google') {
                  await ref.read(authProvider.notifier).unbindGoogle();
                } else {
                  await ref.read(authProvider.notifier).unbindApple();
                }
                if (context.mounted) {
                  ScaffoldMessenger.of(
                    context,
                  ).showSnackBar(SnackBar(content: Text('已解除 $label 綁定')));
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(extractApiErrorMessage(e))),
                  );
                }
              }
            },
            child: const Text('確認解除', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }
}

class _SocialBindingCard extends StatelessWidget {
  const _SocialBindingCard({
    required this.label,
    required this.isBound,
    required this.icon,
    required this.color,
    required this.onBind,
    required this.onUnbind,
  });

  final String label;
  final bool isBound;
  final IconData icon;
  final Color color;
  final VoidCallback onBind;
  final VoidCallback onUnbind;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        leading: Icon(
          isBound ? icon : Icons.link_off,
          color: isBound ? color : Colors.grey,
        ),
        title: Text('$label ${isBound ? '已綁定' : '尚未綁定'}'),
        subtitle: Text(isBound ? '帳號已與 $label 帳號連結' : '綁定後可透過 $label 快速登入'),
        trailing: TextButton(
          style: TextButton.styleFrom(
            foregroundColor: isBound ? Colors.red : null,
          ),
          onPressed: isBound ? onUnbind : onBind,
          child: Text(isBound ? '解除綁定' : '立即綁定'),
        ),
      ),
    );
  }
}

/// 簽核中心入口（帶待簽核數量 badge）
class _ApprovalCenterEntry extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pendingAsync = ref.watch(pendingApprovalsProvider);
    final count = pendingAsync.maybeWhen(
      data: (list) => list.length,
      orElse: () => 0,
    );

    return ListTile(
      leading: const Icon(Icons.fact_check_outlined),
      title: const Text('簽核中心'),
      subtitle: count > 0
          ? Text(
              '$count 件待簽核',
              style: const TextStyle(color: Color(0xFFFF4D4F), fontSize: 12),
            )
          : null,
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (count > 0)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                color: const Color(0xFFFF4D4F),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                count > 99 ? '99+' : '$count',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          const SizedBox(width: 4),
          const Icon(Icons.chevron_right),
        ],
      ),
      onTap: () => context.push('/approvals'),
    );
  }
}

class _RoleChip extends StatelessWidget {
  const _RoleChip({required this.role});
  final int role;

  @override
  Widget build(BuildContext context) {
    final (label, color) = switch (role) {
      1 => ('管理員', Colors.purple),
      99 => ('老闆', Colors.red),
      _ => ('一般員工', Colors.blue),
    };
    return Chip(
      label: Text(label, style: const TextStyle(fontSize: 12)),
      backgroundColor: color.withValues(alpha: 0.1),
      side: BorderSide(color: color.withValues(alpha: 0.4)),
      labelStyle: TextStyle(color: color),
      padding: const EdgeInsets.symmetric(horizontal: 4),
      visualDensity: VisualDensity.compact,
    );
  }
}
