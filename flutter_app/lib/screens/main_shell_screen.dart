import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';
import 'ai_agent_screen.dart';
import 'analytics_screen.dart';
import 'home_dashboard_screen.dart';
import 'settings_screen.dart';
import 'transactions_screen.dart';

/// Main app shell combining the video's 5-slot floating Bottom Nav Bar
/// with FinTrack AI's exact 5 modules:
/// Ringkasan | Alokasi | [Center Royal Blue AI Agent FAB] | Transaksi | Pengaturan
class MainShellScreen extends StatefulWidget {
  final FinTrackStore store;

  const MainShellScreen({super.key, required this.store});

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  int _tabIndex = 0;

  void _openAiAgent() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => AiAgentScreen(store: widget.store),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return AnimatedBuilder(
      animation: widget.store,
      builder: (context, _) {
        final pages = [
          HomeDashboardScreen(
            store: widget.store,
            onNavigateTab: (idx) => setState(() => _tabIndex = idx),
            onOpenAiAgent: _openAiAgent,
          ),
          AnalyticsScreen(store: widget.store),
          TransactionsScreen(store: widget.store),
          SettingsScreen(store: widget.store),
        ];

        return Scaffold(
          extendBody: true,
          body: IndexedStack(index: _tabIndex, children: pages),
          floatingActionButtonLocation:
              FloatingActionButtonLocation.centerDocked,
          floatingActionButton: Container(
            width: 58,
            height: 58,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.primaryBlue,
              boxShadow: [
                BoxShadow(
                  color: AppColors.primaryBlue.withOpacity(0.38),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: _openAiAgent,
                child: const Icon(
                  Icons.auto_awesome_rounded,
                  color: Colors.white,
                  size: 26,
                ),
              ),
            ),
          ),
          bottomNavigationBar: BottomAppBar(
            color: isDark ? AppColors.darkSurface : Colors.white,
            elevation: 16,
            shadowColor: Colors.black.withOpacity(0.10),
            surfaceTintColor: isDark ? AppColors.darkSurface : Colors.white,
            notchMargin: 8,
            shape: const CircularNotchedRectangle(),
            padding: const EdgeInsets.symmetric(horizontal: 6),
            height: 68,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _NavItem(
                  icon: Icons.grid_view_rounded,
                  label: 'Ringkasan',
                  active: _tabIndex == 0,
                  onTap: () => setState(() => _tabIndex = 0),
                ),
                _NavItem(
                  icon: Icons.pie_chart_outline_rounded,
                  label: 'Alokasi',
                  active: _tabIndex == 1,
                  onTap: () => setState(() => _tabIndex = 1),
                ),
                const SizedBox(width: 48), // space for center AI Agent FAB
                _NavItem(
                  icon: Icons.receipt_long_rounded,
                  label: 'Transaksi',
                  active: _tabIndex == 2,
                  onTap: () => setState(() => _tabIndex = 2),
                ),
                _NavItem(
                  icon: Icons.settings_outlined,
                  label: 'Pengaturan',
                  active: _tabIndex == 3,
                  onTap: () => setState(() => _tabIndex = 3),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _NavItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _NavItem({
    required this.icon,
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final activeColor = Theme.of(context).brightness == Brightness.dark
        ? Colors.white
        : AppColors.primaryBlue;
    final color = active ? activeColor : AppColors.textMuted;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 22, color: color),
            const SizedBox(height: 3),
            Text(
              label,
              style: TextStyle(
                fontSize: 10.5,
                fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
