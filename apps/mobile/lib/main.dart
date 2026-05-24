import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:flutter_line_sdk/flutter_line_sdk.dart';
import 'core/config/app_config.dart';
import 'features/auth/auth_notifier.dart';
import 'firebase_options.dart';
import 'router/app_router.dart';

final bool _isE2ETest = bool.fromEnvironment('E2E_TEST');

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);

  if (kIsWeb && _isE2ETest) {
    WidgetsBinding.instance.ensureSemantics();
  }

  final shouldInitializeMobileIntegrations = !(kIsWeb && _isE2ETest);

  if (shouldInitializeMobileIntegrations) {
    // Firebase 初始化（FCM推播）
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );

    // LINE SDK 初始化
    await LineSDK.instance.setup(AppConfig.lineChannelId);
  }

  runApp(const ProviderScope(child: AttendanceApp()));
}

class AttendanceApp extends ConsumerWidget {
  const AttendanceApp({super.key});

  static const _systemOverlayStyle = SystemUiOverlayStyle(
    statusBarBrightness: Brightness.light,
    statusBarIconBrightness: Brightness.dark,
    systemNavigationBarIconBrightness: Brightness.dark,
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    final authState = ref.watch(authProvider);

    // Auth 初始化期間顯示 Splash
    if (authState.isChecking) {
      return const MaterialApp(
        home: Scaffold(body: Center(child: CircularProgressIndicator())),
      );
    }

    return MaterialApp.router(
      title: '差勤管理系統',
      routerConfig: router,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.blue),
        useMaterial3: true,
        appBarTheme: const AppBarTheme(systemOverlayStyle: _systemOverlayStyle),
      ),
    );
  }
}
