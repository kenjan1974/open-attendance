// lib/shared/utils/date_formatter.dart
import 'package:intl/intl.dart';

/// 日期格式化工具
class DateFormatter {
  static final _ymd = DateFormat('yyyy-MM-dd');
  static final _mdChinese = DateFormat('M月d日');
  static final _hm = DateFormat('HH:mm');
  static final _ymdHm = DateFormat('yyyy-MM-dd HH:mm');

  /// 2026-03-20
  static String ymd(DateTime dt) => _ymd.format(dt);

  /// 3月20日
  static String mdChinese(DateTime dt) => _mdChinese.format(dt);

  /// 09:30
  static String hm(DateTime dt) => _hm.format(dt);

  /// 2026-03-20 09:30
  static String ymdHm(DateTime dt) => _ymdHm.format(dt);

  /// 解析 yyyy-MM-dd 字串
  static DateTime parseDate(String s) => _ymd.parse(s);
}
