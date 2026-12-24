import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';

/// Edit Transaction & "Ajari AI Agent" (learn merchant -> category rule) Bottom Sheet
/// matching FinTrack AI's `TransactionModal.jsx`.
Future<void> showTransactionDetailSheet({
  required BuildContext context,
  required FinTrackStore store,
  required TransactionModel tx,
}) async {
  final merchantCtrl = TextEditingController(text: tx.merchant);
  final noteCtrl = TextEditingController(text: tx.note);
  String selectedCatId = tx.categoryId;
  bool learnRule = true;

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (sheetCtx) {
      final isDark = Theme.of(sheetCtx).brightness == Brightness.dark;
      final sheetBg = isDark ? AppColors.darkSurface : Colors.white;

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
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
              child: SafeArea(
                top: false,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Expanded(
                            child: Text(
                              'Detail & Edit Transaksi',
                              style: TextStyle(
                                fontSize: 17,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                          IconButton(
                            onPressed: () {
                              store.deleteTransaction(tx.id);
                              Navigator.pop(ctx);
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Transaksi dihapus.'),
                                  behavior: SnackBarBehavior.floating,
                                ),
                              );
                            },
                            icon: const Icon(
                              Icons.delete_outline_rounded,
                              color: AppColors.negative,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${tx.bankSource} · ${tx.paymentMethod} · ${formatRupiah(tx.amount)}',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: AppColors.primaryBlue,
                        ),
                      ),
                      const SizedBox(height: 14),
                      TextField(
                        controller: merchantCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Merchant',
                        ),
                      ),
                      const SizedBox(height: 12),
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
                        children: store.categories.map((cat) {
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
                      TextField(
                        controller: noteCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Catatan',
                        ),
                      ),
                      const SizedBox(height: 8),
                      SwitchListTile(
                        contentPadding: EdgeInsets.zero,
                        value: learnRule,
                        activeColor: AppColors.primaryBlue,
                        onChanged: (v) => setModalState(() => learnRule = v),
                        title: const Text(
                          'Ajari AI Agent',
                          style: TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        subtitle: const Text(
                          'Otomatis gunakan kategori ini untuk merchant yang sama di masa depan',
                          style: TextStyle(fontSize: 11.5),
                        ),
                      ),
                      const SizedBox(height: 12),
                      ElevatedButton(
                        onPressed: () {
                          store.updateTransaction(
                            tx.copyWith(
                              merchant: merchantCtrl.text.trim().isEmpty
                                  ? tx.merchant
                                  : merchantCtrl.text.trim(),
                              categoryId: selectedCatId,
                              note: noteCtrl.text.trim(),
                            ),
                            learnRule: learnRule,
                          );
                          Navigator.pop(ctx);
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                learnRule
                                    ? 'Transaksi diperbarui & AI Agent sudah mempelajari pola merchant ini!'
                                    : 'Transaksi berhasil diperbarui.',
                              ),
                              behavior: SnackBarBehavior.floating,
                            ),
                          );
                        },
                        child: const Text('Simpan Perubahan'),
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
}
