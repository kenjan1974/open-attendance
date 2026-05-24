import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';

Future<bool> showConfirmClockDialog(
  BuildContext context, {
  required bool isClockIn,
}) async {
  return await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('確認${isClockIn ? '上班' : '下班'}打卡'),
          content: Text('確定要進行${isClockIn ? '上班' : '下班'}打卡嗎？'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('取消'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('確認打卡'),
            ),
          ],
        ),
      ) ??
      false;
}

Future<bool> showRemoteClockDialog(
  BuildContext context, {
  required bool isClockIn,
  required double? distanceMeters,
}) async {
  return await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('外勤打卡'),
          content: Text(
            '目前不在公司範圍內'
            '${distanceMeters != null ? '（距公司約 ${distanceMeters.toStringAsFixed(0)} 公尺）' : ''}，'
            '確定要進行外勤${isClockIn ? '上班' : '下班'}打卡嗎？\n\n外勤打卡需要拍照確認。',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('取消'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('外勤打卡'),
            ),
          ],
        ),
      ) ??
      false;
}

void showLocationPermissionDialog(BuildContext context) {
  showDialog(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('需要位置權限'),
      content: const Text('打卡需要存取您的位置，請在設定中允許。'),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('取消'),
        ),
        ElevatedButton(
          onPressed: () {
            Navigator.pop(ctx);
            Geolocator.openAppSettings();
          },
          child: const Text('前往設定'),
        ),
      ],
    ),
  );
}
