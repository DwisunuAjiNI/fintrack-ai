import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';
import 'mini_card_art.dart';

/// Confirm Transaction Bottom Sheet (video 00:20 - 00:21)
/// + Success Dialog (video 00:22 - 00:23), adapted to FinTrack AI fields:
/// Merchant, Kategori, Metode Pembayaran (QRIS/BI-FAST/VA/Debit), Kantong Jago, Catatan.
Future<bool> showConfirmTransactionSheet({
  required BuildContext context,
  required FinTrackStore store,
  required BankAccountModel account,
  required TxType type,
  required double amount,
}) async {
  final merchantCtrl = TextEditingController();
  final pocketCtrl = TextEditingController();
  final noteCtrl = TextEditingController();

  final eligibleCategories = store.categories.where((c) {
    if (type == TxType.income) return c.allocationGroup == 'income';
    return c.allocationGroup != 'income';
  }).toList();

  String selectedCatId = eligibleCategories.first.id;
  String selectedMethod = 'QRIS';
  const methods = ['QRIS', 'BI-FAST', 'Virtual Account', 'Kartu Debit', 'Tunai'];

  final confirmed = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (sheetCtx) {
      final isDark = Theme.of(sheetCtx).brightness == Brightness.dark;
      final sheetBg = isDark ? AppColors.darkSurface : Colors.white;
      final boxBg = isDark ? AppColors.darkBackground : AppColors.surface;
      final borderColor = isDark ? AppColors.darkBorder : AppColors.border;

      return StatefulBuilder(
        builder: (ctx, setModalState) {
          return Padding(
            padding: EdgeInsets.only(
              bottom: MediaQuery.of(ctx).viewInsets.bottom,
            ),
            child: Container(
              decoration: BoxDecoration(
                color: sheetBg,
                borderRadius:
                    const BorderRadius.vertical(top: Radius.circular(28)),
              ),
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 22),
              child: SafeArea(
                top: false,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Header
                      Row(
                        children: [
                          IconButton(
                            onPressed: () => Navigator.pop(ctx, false),
                            icon: const Icon(Icons.arrow_back_rounded, size: 22),
                          ),
                          Expanded(
                            child: Text(
                              'Konfirmasi ${type.label}',
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          IconButton(
                            onPressed: () => Navigator.pop(ctx, false),
                            icon: const Icon(Icons.close_rounded, size: 22),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),

                      // Rekening & Nominal Summary
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: boxBg,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: borderColor),
                        ),
                        child: Row(
                          children: [
                            MiniCardArt(account: account, width: 48, height: 32),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    account.name,
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  Text(
                                    type.label,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: AppColors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Text(
                              formatRupiah(amount),
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w800,
                                color: type == TxType.income
                                    ? AppColors.positive
                                    : AppColors.primaryBlue,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Merchant
                      TextField(
                        controller: merchantCtrl,
                        decoration: InputDecoration(
                          labelText: 'Merchant / Sumber Dana',
                          hintText: type == TxType.income
                              ? 'mis: Gaji Bulanan / Klien Upwork'
                              : 'mis: Starbucks / PLN / Tokopedia',
                        ),
                      ),
                      const SizedBox(height: 12),

                      // Kategori Chips
                      const Text(
                        'Kategori',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: eligibleCategories.map((cat) {
                          final active = cat.id == selectedCatId;
                          return ChoiceChip(
                            label: Text(
                              cat.name,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: active ? Colors.white : null,
                              ),
                            ),
                            selected: active,
                            selectedColor: AppColors.primaryBlue,
                            onSelected: (_) =>
                                setModalState(() => selectedCatId = cat.id),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 12),

                      // Metode Pembayaran
                      const Text(
                        'Metode Pembayaran',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: methods.map((m) {
                          final active = m == selectedMethod;
                          return ChoiceChip(
                            label: Text(
                              m,
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                                color: active ? Colors.white : null,
                              ),
                            ),
                            selected: active,
                            selectedColor: AppColors.textPrimary,
                            onSelected: (_) =>
                                setModalState(() => selectedMethod = m),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 12),

                      // Kantong Jago (if Bank Jago)
                      if (account.id == 'bank_jago') ...[
                        TextField(
                          controller: pocketCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Kantong Jago (opsional)',
                            hintText: 'mis: Kantong Jajan / Kantong Investasi',
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],

                      // Catatan
                      TextField(
                        controller: noteCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Catatan (opsional)',
                          hintText: 'Tambahkan keterangan transaksi...',
                        ),
                      ),
                      const SizedBox(height: 18),

                      ElevatedButton(
                        onPressed: () {
                          final merchant = merchantCtrl.text.trim().isEmpty
                              ? '${type.label} ${account.name}'
                              : merchantCtrl.text.trim();
                          store.addTransaction(
                            TransactionModel(
                              id: 'man_${DateTime.now().millisecondsSinceEpoch}',
                              merchant: merchant,
                              type: type,
                              amount: amount,
                              accountId: account.id,
                              bankSource: account.name,
                              categoryId: selectedCatId,
                              paymentMethod: selectedMethod,
                              pocketName: pocketCtrl.text.trim().isEmpty
                                  ? null
                                  : pocketCtrl.text.trim(),
                              note: noteCtrl.text.trim(),
                              occurredAt: DateTime.now(),
                              isManual: true,
                            ),
                          );
                          Navigator.pop(ctx, true);
                        },
                        child: const Text('Konfirmasi & Simpan'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      );
    },
  );

  if (confirmed == true && context.mounted) {
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogCtx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 30, 24, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  color: AppColors.primaryBlue,
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.primaryBlue.withOpacity(0.32),
                      blurRadius: 18,
                      offset: const Offset(0, 8),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.check_rounded,
                  color: Colors.white,
                  size: 34,
                ),
              ),
              const SizedBox(height: 20),
              const Text(
                'Transaksi Berhasil Dicatat',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              Text(
                '${type.label} sebesar ${formatRupiah(amount)} pada ${account.name} sudah diperbarui di Ringkasan & Alokasi.',
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  color: AppColors.textSecondary,
                  height: 1.45,
                ),
              ),
              const SizedBox(height: 24),
              ElevatedButton(
                onPressed: () => Navigator.pop(dialogCtx),
                child: const Text('Kembali ke Ringkasan'),
              ),
            ],
          ),
        ),
      ),
    );
    return true;
  }

  return false;
}
