import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'data/mock_data.dart';
import 'models/finance_models.dart';
import 'screens/splash_screen.dart';
import 'theme/app_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.light,
    ),
  );
  runApp(const FinTrackApp());
}

class FinTrackApp extends StatefulWidget {
  const FinTrackApp({super.key});

  @override
  State<FinTrackApp> createState() => _FinTrackAppState();
}

class _FinTrackAppState extends State<FinTrackApp> {
  late final FinTrackStore _store = FinTrackStore(
    accounts: MockFinanceData.createAccounts(),
    categories: MockFinanceData.createCategories(),
    transactions: MockFinanceData.createTransactions(),
    syncLogs: MockFinanceData.createSyncLogs(),
    chatHistory: MockFinanceData.createInitialChats(),
  );

  @override
  void dispose() {
    _store.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _store,
      builder: (context, _) {
        return MaterialApp(
          title: 'FinTrack AI',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.lightTheme,
          darkTheme: AppTheme.darkTheme,
          themeMode: _store.darkMode ? ThemeMode.dark : ThemeMode.light,
          home: SplashScreen(store: _store),
        );
      },
    );
  }
}
