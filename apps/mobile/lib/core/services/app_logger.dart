// lib/core/services/app_logger.dart
import 'package:flutter/foundation.dart';

abstract final class AppLogger {
  static void info(String tag, String message) {
    debugPrint('[$tag] $message');
  }

  static void warn(String tag, String message, [Object? error]) {
    debugPrint('[$tag] WARN $message${error != null ? ': $error' : ''}');
  }

  static void error(String tag, String message, [Object? error]) {
    debugPrint('[$tag] ERROR $message${error != null ? ': $error' : ''}');
    // Non-debug builds: plug in Sentry / Firebase Crashlytics here.
    if (!kDebugMode && error != null) {
      // e.g. FirebaseCrashlytics.instance.recordError(error, null, reason: '$tag: $message');
    }
  }
}
