import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../social_auth_exception.dart';

/// 社群登入失敗時顯示的細節對話框
///
/// 與 SnackBar 的差別：可顯示完整訊息、技術細節、以及一鍵複製，
/// 方便客戶把錯誤截圖／複製傳給我們，不再需要瞎猜。
class LoginErrorDialog extends StatelessWidget {
  const LoginErrorDialog({required this.error, super.key});

  final SocialAuthException error;

  static Future<void> show(BuildContext context, SocialAuthException error) {
    return showDialog<void>(
      context: context,
      builder: (_) => LoginErrorDialog(error: error),
    );
  }

  String get _title {
    final label = switch (error.provider) {
      'line' => 'LINE',
      'google' => 'Google',
      'apple' => 'Apple',
      _ => '社群',
    };
    return '$label 登入失敗';
  }

  String get _technicalSummary {
    final parts = <String>[
      'provider: ${error.provider}',
      'stage: ${error.stage.name}',
      if (error.code != null) 'code: ${error.code}',
      if (error.httpStatus != null) 'httpStatus: ${error.httpStatus}',
      '---',
      error.technicalDetails,
    ];
    return parts.join('\n');
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      icon: const Icon(Icons.error_outline, color: Colors.red, size: 32),
      title: Text(_title),
      content: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(error.userMessage, style: const TextStyle(fontSize: 15)),
            if (error.suggestNetworkSwitch) ...[
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.amber.shade50,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.amber.shade300),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.lightbulb_outline,
                        size: 20, color: Colors.amber.shade800),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '建議：請改用 4G/5G 行動網路重試。\n'
                        '若仍失敗，請檢查 LINE App 是否能正常使用、'
                        '系統時間是否自動同步。',
                        style: TextStyle(
                            fontSize: 13, color: Colors.amber.shade900),
                      ),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 12),
            Theme(
              data: Theme.of(context)
                  .copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                childrenPadding: EdgeInsets.zero,
                title: const Text(
                  '技術細節（提供給管理員）',
                  style: TextStyle(fontSize: 13, color: Colors.grey),
                ),
                children: [
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Colors.grey.shade100,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: SelectableText(
                      _technicalSummary,
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 11,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton.icon(
          icon: const Icon(Icons.copy, size: 16),
          label: const Text('複製錯誤'),
          onPressed: () async {
            await Clipboard.setData(ClipboardData(text: _technicalSummary));
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('已複製錯誤訊息，可貼給管理員'),
                  duration: Duration(seconds: 2),
                ),
              );
            }
          },
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('關閉'),
        ),
      ],
    );
  }
}
