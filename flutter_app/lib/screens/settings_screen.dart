import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';
import 'onboarding_screen.dart';

/// Full Settings Screen matching `SettingsView.jsx`:
/// Gmail Auto-Tracking (Google OAuth / IMAP), Auto-Sync Scheduler,
/// Phone Notification Webhook & Tester, Gemini API Key, Saldo Awal Rekening,
/// Target Alokasi 50/30/20, Mode Gelap, & Logout.
class SettingsScreen extends StatefulWidget {
  final FinTrackStore store;

  const SettingsScreen({super.key, required this.store});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final _sampleNotifCtrl = TextEditingController(
    text:
        'Anda menerima dana sebesar Rp 500.000 dari Budi Santoso ke rekening Mandiri Anda.',
  );
  final _geminiKeyCtrl = TextEditingController();

  @override
  void dispose() {
    _sampleNotifCtrl.dispose();
    _geminiKeyCtrl.dispose();
    super.dispose();
  }

  void _editAllocationTargetsDialog() {
    final store = widget.store;
    final nCtrl = TextEditingController(text: '${store.needsTargetPct}');
    final wCtrl = TextEditingController(text: '${store.wantsTargetPct}');
    final sCtrl = TextEditingController(text: '${store.savingsTargetPct}');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text(
          'Target Alokasi (%)',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
        content: Row(
          children: [
            Expanded(
              child: TextField(
                controller: nCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Kebutuhan'),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: wCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Gaya Hidup'),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: sCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Tabungan'),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(96, 42)),
            onPressed: () {
              store.updateAllocationTargets(
                int.tryParse(nCtrl.text) ?? 50,
                int.tryParse(wCtrl.text) ?? 30,
                int.tryParse(sCtrl.text) ?? 20,
              );
              Navigator.pop(ctx);
            },
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
  }

  void _editAccountBalanceDialog(BankAccountModel acc) {
    final ctrl = TextEditingController(
      text: acc.initialBalance.round().toString(),
    );
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: Text(
          'Saldo Awal · ${acc.name}',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(
            labelText: 'Saldo Awal',
            prefixText: 'Rp ',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(96, 42)),
            onPressed: () {
              final v = double.tryParse(
                    ctrl.text.replaceAll(RegExp(r'[^0-9]'), ''),
                  ) ??
                  0;
              widget.store.updateAccountInitialBalance(acc.id, v);
              Navigator.pop(ctx);
            },
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? AppColors.darkSurface : AppColors.surface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.border;

    return SafeArea(
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 110),
        children: [
          const Text(
            'Pengaturan',
            style: TextStyle(
              fontSize: 26,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.6,
            ),
          ),
          const SizedBox(height: 16),

          // 0. Profile Card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: cardBg,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: borderColor),
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 26,
                  backgroundColor: AppColors.primaryBlue,
                  child: Text(
                    store.userName.substring(0, 1).toUpperCase(),
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      fontSize: 18,
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        store.userName,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        '${store.userEmail} · ${store.googleConnected ? 'Google Connected' : 'Mode Demo'}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // 1. Gmail Auto-Tracking
          _SectionCard(
            bg: cardBg,
            border: borderColor,
            title: "Auto-Tracking Gmail (Bank Jago & Livin')",
            subtitle: 'Read-Only notifikasi bank · Terenkripsi AES-256',
            child: Column(
              children: [
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  value: store.googleConnected,
                  activeColor: AppColors.positive,
                  onChanged: store.toggleGoogleConnected,
                  title: const Text(
                    'Hubungkan Akun Google (OAuth)',
                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    store.googleConnected
                        ? 'Gmail aktif memindai tiap ${store.autoSyncIntervalMin} menit'
                        : 'Aktifkan untuk auto-track Gmail aslimu',
                    style: const TextStyle(fontSize: 11.5),
                  ),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  value: store.autoSyncEnabled,
                  activeColor: AppColors.primaryBlue,
                  onChanged: (v) {
                    store.autoSyncEnabled = v;
                    store.notifyListeners();
                  },
                  title: const Text(
                    'Auto-Sync di Latar Belakang',
                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // 2. Real-Time Phone Notification Webhook (Android APK / MacroDroid / iOS Shortcuts)
          _SectionCard(
            bg: cardBg,
            border: borderColor,
            title: 'Auto-Baca Notifikasi HP (Webhook)',
            subtitle:
                "Catat uang masuk & keluar Livin' & Bank Jago real-time dalam 1 detik",
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: isDark ? AppColors.darkBackground : Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: borderColor),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          store.webhookUrl,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.copy_rounded, size: 17),
                        onPressed: () {
                          Clipboard.setData(
                            ClipboardData(text: store.webhookUrl),
                          );
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('URL Webhook disalin!'),
                              behavior: SnackBarBehavior.floating,
                            ),
                          );
                        },
                      ),
                      IconButton(
                        icon: const Icon(Icons.refresh_rounded, size: 17),
                        onPressed: store.regenerateWebhookToken,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _sampleNotifCtrl,
                  style: const TextStyle(fontSize: 12.5),
                  decoration: const InputDecoration(
                    labelText: 'Tes Parser Notifikasi HP',
                  ),
                ),
                const SizedBox(height: 8),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    minimumSize: const Size(double.infinity, 44),
                    backgroundColor: AppColors.positive,
                  ),
                  onPressed: () {
                    final tx = store.parseBankEmailOrNotif(
                      subject: "Notifikasi Livin' by Mandiri",
                      text: _sampleNotifCtrl.text,
                      mode: 'phone_webhook',
                    );
                    if (tx != null) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            'Berhasil! Terdeteksi ${tx.type.label} ${formatRupiah(tx.amount)} (${tx.bankSource})',
                          ),
                          behavior: SnackBarBehavior.floating,
                        ),
                      );
                    }
                  },
                  child: const Text(
                    'Tes Masuk ke Dashboard',
                    style: TextStyle(fontSize: 13),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // 3. Saldo Awal Rekening
          _SectionCard(
            bg: cardBg,
            border: borderColor,
            title: 'Saldo Awal Rekening',
            subtitle: 'Ketuk rekening untuk ubah saldo awal',
            child: Column(
              children: store.accounts.map((acc) {
                return ListTile(
                  contentPadding: EdgeInsets.zero,
                  dense: true,
                  title: Text(
                    acc.name,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  trailing: Text(
                    formatRupiah(acc.initialBalance),
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primaryBlue,
                    ),
                  ),
                  onTap: () => _editAccountBalanceDialog(acc),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 14),

          // 4. Target Alokasi, Gemini Key & Mode Gelap
          _SectionCard(
            bg: cardBg,
            border: borderColor,
            title: 'Preferensi & Tampilan',
            subtitle: 'Alokasi, Gemini API Key, dan Mode Gelap',
            child: Column(
              children: [
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text(
                    'Target Alokasi Dana',
                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    'Kebutuhan ${store.needsTargetPct}% · Gaya Hidup ${store.wantsTargetPct}% · Tabungan ${store.savingsTargetPct}%',
                    style: const TextStyle(fontSize: 12),
                  ),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: _editAllocationTargetsDialog,
                ),
                const Divider(height: 1),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  value: store.darkMode,
                  activeColor: AppColors.primaryBlue,
                  onChanged: store.toggleDarkMode,
                  title: const Text(
                    'Mode Gelap (OLED Dark Mode)',
                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                  ),
                ),
                const Divider(height: 1),
                const SizedBox(height: 10),
                TextField(
                  controller: _geminiKeyCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'Gemini AI Key Pribadi (Opsional)',
                    hintText: 'AIzaSy...',
                  ),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () {
                    Navigator.of(context).pushReplacement(
                      MaterialPageRoute(
                        builder: (_) => OnboardingScreen(store: store),
                      ),
                    );
                  },
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.negative,
                    side: const BorderSide(color: AppColors.negative),
                    minimumSize: const Size(double.infinity, 46),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(24),
                    ),
                  ),
                  icon: const Icon(Icons.logout_rounded, size: 18),
                  label: const Text('Keluar / Kembali ke Onboarding'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  final Color bg;
  final Color border;
  final String title;
  final String subtitle;
  final Widget child;

  const _SectionCard({
    required this.bg,
    required this.border,
    required this.title,
    required this.subtitle,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            style: const TextStyle(
              fontSize: 11.5,
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }
}
