import 'package:flutter/material.dart';

class ExemptScreen extends StatelessWidget {
  const ExemptScreen({super.key, required this.isBoss});

  final bool isBoss;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              isBoss ? Icons.emoji_events : Icons.verified_user,
              size: 96,
              color: Colors.deepPurple.shade300,
            ),
            const SizedBox(height: 24),
            Text(
              isBoss ? '您是老闆，無需打卡' : '您為免打卡員工',
              style: Theme.of(context).textTheme.titleLarge,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              isBoss
                  ? '系統不會對您進行差勤異常判定。'
                  : '系統不會對您進行差勤異常判定。\n如需請假、加班或補卡，仍可透過申請單送出。',
              style: TextStyle(color: Colors.grey.shade700),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
