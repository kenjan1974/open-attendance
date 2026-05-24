// lib/core/models/notification_item.dart
class NotificationItem {
  final String id;
  final String channel;      // 'fcm' | 'line' | 'email'
  final String messageType;  // 'leave_approved', 'leave_rejected', etc.
  final String? contentSummary;
  final String? referenceType;
  final String? referenceId;
  final bool isRead;
  final DateTime sentAt;

  const NotificationItem({
    required this.id,
    required this.channel,
    required this.messageType,
    this.contentSummary,
    this.referenceType,
    this.referenceId,
    required this.isRead,
    required this.sentAt,
  });

  factory NotificationItem.fromJson(Map<String, dynamic> json) =>
      NotificationItem(
        id: json['id'] as String,
        channel: json['channel'] as String? ?? 'fcm',
        messageType: json['messageType'] as String? ?? '',
        contentSummary: json['contentSummary'] as String?,
        referenceType: json['referenceType'] as String?,
        referenceId: json['referenceId'] as String?,
        isRead: json['isRead'] as bool? ?? false,
        sentAt: DateTime.parse(json['sentAt'] as String),
      );

  /// 通知類型對應的圖示
  String get displayTitle {
    switch (messageType) {
      case 'leave_approved':
        return '請假申請已核准';
      case 'leave_rejected':
        return '請假申請已駁回';
      case 'leave_submitted':
        return '新請假申請';
      case 'overtime_approved':
        return '加班申請已核准';
      case 'overtime_rejected':
        return '加班申請已駁回';
      case 'overtime_submitted':
        return '新加班申請';
      case 'makeup_approved':
        return '補卡申請已核准';
      case 'makeup_rejected':
        return '補卡申請已駁回';
      case 'makeup_submitted':
        return '新補卡申請';
      default:
        return contentSummary?.split(':').first ?? '系統通知';
    }
  }

  /// 通知對應的路由路徑（for 點擊導航）
  String? get targetRoute {
    final type = referenceType;
    final id = referenceId;
    if (id == null) return null;
    if (type != 'leave' && type != 'overtime' && type != 'makeup') return null;

    // 主管收到簽核通知 → 簽核中心（可核准/駁回）
    if (messageType == 'approval_request') return '/approvals/$type/$id';
    // 申請人收到結果通知 → 申請單詳情
    return '/requests/$type/$id';
  }
}
