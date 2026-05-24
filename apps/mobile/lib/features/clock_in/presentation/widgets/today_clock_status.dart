import 'package:flutter/material.dart';

import '../../../../core/models/today_attendance.dart';

class TodayClockStatus extends StatelessWidget {
  const TodayClockStatus({super.key, required this.status});

  final TodayAttendance? status;

  @override
  Widget build(BuildContext context) {
    if (status == null || status!.status == 'not_clocked') {
      return const SizedBox.shrink();
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _TimeCard(
            label: '上班',
            time: status!.clockIn != null
                ? TimeOfDay.fromDateTime(
                    status!.clockIn!.toLocal(),
                  ).format(context)
                : '--:--',
            icon: Icons.login,
            color: Colors.green,
          ),
          _TimeCard(
            label: '下班',
            time: status!.clockOut != null
                ? TimeOfDay.fromDateTime(
                    status!.clockOut!.toLocal(),
                  ).format(context)
                : '--:--',
            icon: Icons.logout,
            color: Colors.orange,
          ),
        ],
      ),
    );
  }
}

class _TimeCard extends StatelessWidget {
  const _TimeCard({
    required this.label,
    required this.time,
    required this.icon,
    required this.color,
  });

  final String label;
  final String time;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Icon(icon, color: color),
        const SizedBox(height: 4),
        Text(label, style: const TextStyle(color: Colors.grey, fontSize: 12)),
        Text(
          time,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
        ),
      ],
    );
  }
}
