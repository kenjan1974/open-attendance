import 'package:flutter/material.dart';

import '../../../../core/models/today_attendance.dart';
import '../../application/clock_in_notifier.dart';
import '../../application/location_eligibility_service.dart';
import 'clock_button.dart';

class ClockSection extends StatelessWidget {
  const ClockSection({
    super.key,
    required this.todayStatus,
    required this.clockState,
    required this.eligibility,
    required this.pulseController,
    required this.onClockIn,
    required this.onClockOut,
  });

  final TodayAttendance? todayStatus;
  final ClockInState clockState;
  final LocationEligibilityResult? eligibility;
  final Animation<double> pulseController;
  final VoidCallback onClockIn;
  final VoidCallback onClockOut;

  @override
  Widget build(BuildContext context) {
    final hasClockedIn = todayStatus?.clockIn != null;
    final hasClockedOut = todayStatus?.clockOut != null;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          _label(hasClockedIn, hasClockedOut),
          style: Theme.of(context).textTheme.titleMedium,
        ),
        const SizedBox(height: 24),
        ClockButton(
          isLoading: clockState.isLoading,
          isDisabled:
              clockState.isLoading || clockState.isProcessing || hasClockedOut,
          hasClockedIn: hasClockedIn,
          hasClockedOut: hasClockedOut,
          shouldPulse:
              (eligibility?.canClockInOffice ?? false) && !hasClockedOut,
          animation: pulseController,
          onPressed: hasClockedIn ? onClockOut : onClockIn,
        ),
        if (todayStatus != null && todayStatus!.status == 'late') ...[
          const SizedBox(height: 16),
          _LateStatusBadge(),
        ],
      ],
    );
  }

  String _label(bool hasClockedIn, bool hasClockedOut) {
    if (hasClockedOut) return '今日已完成打卡';
    if (hasClockedIn) return '已打上班卡，點擊打下班卡';
    return '點擊上班打卡';
  }
}

class _LateStatusBadge extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.yellow.shade100,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.yellow.shade700),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.warning_amber, color: Colors.yellow.shade700),
          const SizedBox(width: 8),
          Text('今日上班打卡為遲到', style: TextStyle(color: Colors.yellow.shade900)),
        ],
      ),
    );
  }
}
