import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';
import '../widgets/transaction_detail_sheet.dart';
import 'send_money_amount_screen.dart';

/// Full Transactions Explorer matching `TransactionsView.jsx`:
/// Search merchant/kantong/note + filter Rekening, Tipe, Kategori + summary totals + tap to edit/learn AI rule.
class TransactionsScreen extends StatefulWidget {
  final FinTrackStore store;

  const TransactionsScreen({super.key, required this.store});

  @override
  State<TransactionsScreen> createState() => _TransactionsScreenState();
}

class _TransactionsScreenState extends State<TransactionsScreen> {
  String _search = '';
  String _accountId = 'all';
  String _typeFilter = 'all';
  String _categoryId = 'all';

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? AppColors.darkSurface : AppColors.surface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.border;

    final filtered = store.transactions.where((tx) {
      if (_accountId != 'all' && tx.accountId != _accountId) return false;
      if (_typeFilter != 'all' && tx.type.id != _typeFilter) return false;
      if (_categoryId != 'all' && tx.categoryId != _categoryId) return false;
      if (_search.isNotEmpty) {
        final q = _search.toLowerCase();
        final match = tx.merchant.toLowerCase().contains(q) ||
            tx.bankSource.toLowerCase().contains(q) ||
            (tx.pocketName?.toLowerCase().contains(q) ?? false) ||
            tx.note.toLowerCase().contains(q);
        if (!match) return false;
      }
      return true;
    }).toList()
      ..sort((a, b) => b.occurredAt.compareTo(a.occurredAt));

    final totalIn = filtered
        .where((t) => t.type == TxType.income)
        .fold(0.0, (s, t) => s + t.amount);
    final totalOut = filtered
        .where((t) => t.type == TxType.expense)
        .fold(0.0, (s, t) => s + t.amount);

    return SafeArea(
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Transaksi',
                      style: TextStyle(
                        fontSize: 26,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.6,
                      ),
                    ),
                    ElevatedButton.icon(
                      onPressed: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => SendMoneyAmountScreen(store: store),
                          ),
                        );
                      },
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size(0, 40),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                      ),
                      icon: const Icon(Icons.add_rounded, size: 18),
                      label: const Text('Catat', style: TextStyle(fontSize: 13)),
                    ),
                  ],
                ),
                const SizedBox(height: 12),

                // Search bar
                TextField(
                  onChanged: (v) => setState(() => _search = v),
                  decoration: const InputDecoration(
                    hintText: 'Cari merchant, kantong Jago, atau catatan...',
                    prefixIcon: Icon(Icons.search_rounded, size: 20),
                    contentPadding: EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
                const SizedBox(height: 10),

                // Horizontal Filter Pills (Rekening & Tipe)
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _FilterDropdown(
                        value: _accountId,
                        items: [
                          const DropdownMenuItem(
                            value: 'all',
                            child: Text('Semua Rekening'),
                          ),
                          ...store.accounts.map(
                            (a) => DropdownMenuItem(
                              value: a.id,
                              child: Text(a.name),
                            ),
                          ),
                        ],
                        onChanged: (v) =>
                            setState(() => _accountId = v ?? 'all'),
                      ),
                      const SizedBox(width: 8),
                      _FilterDropdown(
                        value: _typeFilter,
                        items: const [
                          DropdownMenuItem(value: 'all', child: Text('Semua Tipe')),
                          DropdownMenuItem(
                            value: 'expense',
                            child: Text('Pengeluaran'),
                          ),
                          DropdownMenuItem(
                            value: 'income',
                            child: Text('Pemasukan'),
                          ),
                          DropdownMenuItem(
                            value: 'transfer',
                            child: Text('Transfer'),
                          ),
                        ],
                        onChanged: (v) =>
                            setState(() => _typeFilter = v ?? 'all'),
                      ),
                      const SizedBox(width: 8),
                      _FilterDropdown(
                        value: _categoryId,
                        items: [
                          const DropdownMenuItem(
                            value: 'all',
                            child: Text('Semua Kategori'),
                          ),
                          ...store.categories.map(
                            (c) => DropdownMenuItem(
                              value: c.id,
                              child: Text(c.name),
                            ),
                          ),
                        ],
                        onChanged: (v) =>
                            setState(() => _categoryId = v ?? 'all'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),

                // Summary Bar
                Row(
                  children: [
                    Text(
                      '${filtered.length} transaksi',
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const Spacer(),
                    Text(
                      '+${formatCompactRp(totalIn)}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppColors.positive,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Text(
                      '-${formatCompactRp(totalOut)}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AppColors.negative,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // List
          Expanded(
            child: filtered.isEmpty
                ? const Center(
                    child: Text(
                      'Tidak ada transaksi ditemukan.',
                      style: TextStyle(color: AppColors.textSecondary),
                    ),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(20, 4, 20, 110),
                    itemCount: filtered.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 8),
                    itemBuilder: (context, index) {
                      final tx = filtered[index];
                      final cat = store.categoryById(tx.categoryId);
                      return InkWell(
                        onTap: () => showTransactionDetailSheet(
                          context: context,
                          store: store,
                          tx: tx,
                        ),
                        borderRadius: BorderRadius.circular(18),
                        child: Container(
                          padding: const EdgeInsets.all(13),
                          decoration: BoxDecoration(
                            color: cardBg,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: borderColor),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 44,
                                height: 44,
                                decoration: BoxDecoration(
                                  color: cat.color.withOpacity(0.14),
                                  borderRadius: BorderRadius.circular(13),
                                ),
                                child: Icon(cat.icon, color: cat.color, size: 21),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Flexible(
                                          child: Text(
                                            tx.merchant,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 14.5,
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                        ),
                                        if (!tx.isManual) ...[
                                          const SizedBox(width: 5),
                                          const Icon(
                                            Icons.mail_outline_rounded,
                                            size: 13,
                                            color: AppColors.primaryBlue,
                                          ),
                                        ],
                                      ],
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      '${tx.bankSource} · ${cat.name}${tx.pocketName != null ? ' · ${tx.pocketName}' : ''}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        color: AppColors.textSecondary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 8),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  Text(
                                    '${tx.type == TxType.income ? '+' : tx.type == TxType.expense ? '-' : ''}${formatRupiah(tx.amount)}',
                                    style: TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      color: tx.type == TxType.income
                                          ? AppColors.positive
                                          : tx.type == TxType.expense
                                              ? AppColors.negative
                                              : AppColors.textSecondary,
                                    ),
                                  ),
                                  Text(
                                    tx.paymentMethod,
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                    ),
                                  ),
                                ],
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
    );
  }
}

class _FilterDropdown extends StatelessWidget {
  final String value;
  final List<DropdownMenuItem<String>> items;
  final ValueChanged<String?> onChanged;

  const _FilterDropdown({
    required this.value,
    required this.items,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(
        color: isDark ? AppColors.darkSurface : AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isDark ? AppColors.darkBorder : AppColors.border,
        ),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: value,
          isDense: true,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: isDark ? Colors.white : AppColors.textPrimary,
          ),
          items: items,
          onChanged: onChanged,
        ),
      ),
    );
  }
}
