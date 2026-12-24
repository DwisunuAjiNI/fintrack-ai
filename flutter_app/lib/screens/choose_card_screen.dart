import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';
import '../widgets/mini_card_art.dart';

/// Choose Bank Account Screen matching video (00:17 - 00:19),
/// adapted to FinTrack AI's 6 accounts (Bank Jago, Livin' Mandiri, BCA, BNI, BSI, Tunai).
class ChooseCardScreen extends StatefulWidget {
  final FinTrackStore store;
  final BankAccountModel selectedAccount;

  const ChooseCardScreen({
    super.key,
    required this.store,
    required this.selectedAccount,
  });

  @override
  State<ChooseCardScreen> createState() => _ChooseCardScreenState();
}

class _ChooseCardScreenState extends State<ChooseCardScreen> {
  late BankAccountModel _current;

  @override
  void initState() {
    super.initState();
    _current = widget.selectedAccount;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? AppColors.darkSurface : AppColors.surface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.border;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Pilih Rekening',
              style: TextStyle(
                fontSize: 26,
                fontWeight: FontWeight.w800,
                letterSpacing: -0.6,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'Pilih sumber dana atau tujuan transaksi',
              style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
            ),
            const SizedBox(height: 16),
            Expanded(
              child: ListView.separated(
                itemCount: widget.store.accounts.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (context, index) {
                  final acc = widget.store.accounts[index];
                  final selected = acc.id == _current.id;
                  return InkWell(
                    onTap: () => setState(() => _current = acc),
                    borderRadius: BorderRadius.circular(18),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: selected
                            ? AppColors.primaryBlue.withOpacity(0.06)
                            : cardBg,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: selected ? AppColors.primaryBlue : borderColor,
                          width: selected ? 1.8 : 1.0,
                        ),
                      ),
                      child: Row(
                        children: [
                          MiniCardArt(account: acc),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  acc.name,
                                  style: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${acc.accountHint} · ${formatCompactRp(widget.store.accountBalance(acc.id))}',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          AnimatedContainer(
                            duration: const Duration(milliseconds: 180),
                            width: 22,
                            height: 22,
                            decoration: BoxDecoration(
                              color: selected
                                  ? AppColors.primaryBlue
                                  : Colors.transparent,
                              borderRadius: BorderRadius.circular(6),
                              border: Border.all(
                                color: selected
                                    ? AppColors.primaryBlue
                                    : borderColor,
                                width: 1.5,
                              ),
                            ),
                            child: selected
                                ? const Icon(
                                    Icons.check_rounded,
                                    color: Colors.white,
                                    size: 15,
                                  )
                                : null,
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 14),
          child: ElevatedButton(
            onPressed: () => Navigator.of(context).pop(_current),
            child: const Text('Lanjutkan'),
          ),
        ),
      ),
    );
  }
}
