import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';

/// FinTrack AI Agent Screen matching `AgentView.jsx`:
/// Tab 1: Chat AI Agent (Q&A + 2-second natural chat transaction logging)
/// Tab 2: Gmail Auto-Scanner, Paste Email Bank Parser, & Riwayat Sinkronisasi
class AiAgentScreen extends StatefulWidget {
  final FinTrackStore store;

  const AiAgentScreen({super.key, required this.store});

  @override
  State<AiAgentScreen> createState() => _AiAgentScreenState();
}

class _AiAgentScreenState extends State<AiAgentScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final _chatCtrl = TextEditingController();
  final _emailSubjectCtrl = TextEditingController();
  final _emailBodyCtrl = TextEditingController();

  static const _suggestions = [
    'Pengeluaran terbesar bulan ini apa?',
    'Alokasi gajiku udah sehat belum?',
    "Bandingkan pengeluaran Bank Jago vs Livin'",
    'beli kopi 38rb jago',
    'masuk 5jt bca gaji',
  ];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    _chatCtrl.dispose();
    _emailSubjectCtrl.dispose();
    _emailBodyCtrl.dispose();
    super.dispose();
  }

  void _sendChat([String? prompt]) {
    final text = (prompt ?? _chatCtrl.text).trim();
    if (text.isEmpty) return;
    widget.store.sendAgentMessage(text);
    _chatCtrl.clear();
  }

  void _parseEmail() {
    final subj = _emailSubjectCtrl.text.trim();
    final body = _emailBodyCtrl.text.trim();
    if (subj.isEmpty && body.isEmpty) return;
    final tx = widget.store.parseBankEmailOrNotif(
      subject: subj,
      text: body,
      mode: 'gmail_sync',
    );
    if (tx == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Nominal Rp tidak ditemukan pada teks email.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }
    _emailSubjectCtrl.clear();
    _emailBodyCtrl.clear();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'AI mengekstrak: ${tx.merchant} (${formatRupiah(tx.amount)}) — ${tx.bankSource}!',
        ),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? AppColors.darkSurface : AppColors.surface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.border;

    return AnimatedBuilder(
      animation: widget.store,
      builder: (context, _) {
        final store = widget.store;
        return Scaffold(
          appBar: AppBar(
            leading: IconButton(
              icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
              onPressed: () => Navigator.of(context).pop(),
            ),
            title: const Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.auto_awesome_rounded,
                  color: AppColors.primaryBlue,
                  size: 18,
                ),
                SizedBox(width: 6),
                Text(
                  'FinTrack AI Agent',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
              ],
            ),
            actions: [
              if (store.chatHistory.isNotEmpty)
                IconButton(
                  tooltip: 'Bersihkan chat',
                  icon: const Icon(Icons.delete_sweep_outlined, size: 20),
                  onPressed: store.clearChat,
                ),
            ],
            bottom: TabBar(
              controller: _tabController,
              indicatorColor: AppColors.primaryBlue,
              labelColor: AppColors.primaryBlue,
              unselectedLabelColor: AppColors.textSecondary,
              labelStyle:
                  const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
              tabs: const [
                Tab(text: 'Chat AI Agent'),
                Tab(text: 'Gmail & Email Parser'),
              ],
            ),
          ),
          body: TabBarView(
            controller: _tabController,
            children: [
              // TAB 1: Chat AI Agent
              Column(
                children: [
                  SizedBox(
                    height: 46,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 6,
                      ),
                      itemCount: _suggestions.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 8),
                      itemBuilder: (_, i) => ActionChip(
                        label: Text(
                          _suggestions[i],
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        backgroundColor: cardBg,
                        side: BorderSide(color: borderColor),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(20),
                        ),
                        onPressed: () => _sendChat(_suggestions[i]),
                      ),
                    ),
                  ),
                  Expanded(
                    child: ListView.builder(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 10,
                      ),
                      itemCount: store.chatHistory.length,
                      itemBuilder: (_, index) {
                        final msg = store.chatHistory[index];
                        return Align(
                          alignment: msg.isUser
                              ? Alignment.centerRight
                              : Alignment.centerLeft,
                          child: Container(
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 15,
                              vertical: 12,
                            ),
                            constraints: BoxConstraints(
                              maxWidth:
                                  MediaQuery.of(context).size.width * 0.80,
                            ),
                            decoration: BoxDecoration(
                              color: msg.isUser
                                  ? AppColors.primaryBlue
                                  : cardBg,
                              borderRadius: BorderRadius.circular(18).copyWith(
                                bottomRight: msg.isUser
                                    ? const Radius.circular(4)
                                    : const Radius.circular(18),
                                bottomLeft: msg.isUser
                                    ? const Radius.circular(18)
                                    : const Radius.circular(4),
                              ),
                              border: msg.isUser
                                  ? null
                                  : Border.all(color: borderColor),
                            ),
                            child: Text(
                              msg.text,
                              style: TextStyle(
                                color: msg.isUser ? Colors.white : null,
                                fontSize: 13.5,
                                height: 1.45,
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  SafeArea(
                    top: false,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _chatCtrl,
                              textInputAction: TextInputAction.send,
                              onSubmitted: (_) => _sendChat(),
                              decoration: const InputDecoration(
                                hintText:
                                    'Tanya keuangan atau ketik "beli kopi 38rb jago"...',
                                contentPadding: EdgeInsets.symmetric(
                                  horizontal: 16,
                                  vertical: 12,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          InkWell(
                            onTap: () => _sendChat(),
                            borderRadius: BorderRadius.circular(24),
                            child: Container(
                              width: 48,
                              height: 48,
                              decoration: const BoxDecoration(
                                color: AppColors.primaryBlue,
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.arrow_upward_rounded,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),

              // TAB 2: Gmail Auto-Scanner, Email Parser, & Sync Logs
              ListView(
                padding: const EdgeInsets.fromLTRB(18, 16, 18, 32),
                children: [
                  // Gmail Scanner Control
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: borderColor),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'Gmail Auto-Scanner',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: (store.gmailConfigured
                                        ? AppColors.positive
                                        : AppColors.warning)
                                    .withOpacity(0.14),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Text(
                                store.gmailConfigured
                                    ? 'Terhubung'
                                    : 'Mode Demo',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: store.gmailConfigured
                                      ? AppColors.positive
                                      : AppColors.warning,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            Expanded(
                              child: ElevatedButton.icon(
                                onPressed: store.syncing
                                    ? null
                                    : () async {
                                        final msg =
                                            await store.simulateGmailSync();
                                        if (!context.mounted) return;
                                        ScaffoldMessenger.of(context)
                                            .showSnackBar(
                                          SnackBar(
                                            content: Text(msg),
                                            behavior: SnackBarBehavior.floating,
                                          ),
                                        );
                                      },
                                style: ElevatedButton.styleFrom(
                                  minimumSize: const Size(0, 44),
                                ),
                                icon: const Icon(Icons.sync_rounded, size: 17),
                                label: const Text(
                                  'Sync Gmail',
                                  style: TextStyle(fontSize: 13),
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed: store.syncing
                                    ? null
                                    : () async {
                                        final msg = await store
                                            .simulateGmailSync(isDemo: true);
                                        if (!context.mounted) return;
                                        ScaffoldMessenger.of(context)
                                            .showSnackBar(
                                          SnackBar(
                                            content: Text(msg),
                                            behavior: SnackBarBehavior.floating,
                                          ),
                                        );
                                      },
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size(0, 44),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(24),
                                  ),
                                ),
                                icon: const Icon(
                                  Icons.auto_fix_high_rounded,
                                  size: 16,
                                ),
                                label: const Text(
                                  'Simulasi',
                                  style: TextStyle(fontSize: 13),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Impor / Tes Email Bank
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: borderColor),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Impor / Tes Email Bank',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          "Paste isi email notifikasi Bank Jago / Livin' untuk diekstrak langsung ke transaksi.",
                          style: TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _emailSubjectCtrl,
                          decoration: const InputDecoration(
                            hintText:
                                'Subjek (mis: Pembayaran QRIS berhasil - Bank Jago)',
                          ),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _emailBodyCtrl,
                          maxLines: 3,
                          decoration: const InputDecoration(
                            hintText:
                                'Paste isi email (mis: Transaksi Rp 45.000 di Kopi Kenangan via QRIS Bank Jago)',
                          ),
                        ),
                        const SizedBox(height: 12),
                        ElevatedButton(
                          onPressed: _parseEmail,
                          style: ElevatedButton.styleFrom(
                            minimumSize: const Size(double.infinity, 46),
                          ),
                          child: const Text('Ekstrak & Simpan Transaksi'),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Riwayat Sinkronisasi
                  const Text(
                    'Riwayat Sinkronisasi',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 8),
                  ...store.syncLogs.map((log) {
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: cardBg,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: borderColor),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              const Icon(
                                Icons.check_circle_rounded,
                                size: 15,
                                color: AppColors.positive,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                log.modeLabel,
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            log.message,
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
                ],
              ),
            ],
          ),
        );
      },
    );
  }
}
