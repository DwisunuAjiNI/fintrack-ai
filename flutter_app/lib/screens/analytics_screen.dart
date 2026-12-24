import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';

/// Alokasi Dana & Budget (50/30/20) Screen matching `AllocationView.jsx`
/// with editable monthly category budgets & income source breakdown.
class AnalyticsScreen extends StatefulWidget {
  final FinTrackStore store;

  const AnalyticsScreen({super.key, required this.store});

  @override
  State<AnalyticsScreen> createState() => _AnalyticsScreenState();
}

class _AnalyticsScreenState extends State<AnalyticsScreen> {
  String _filterGroup = 'all';

  void _editBudgetDialog(CategoryModel cat) {
    final ctrl = TextEditingController(
      text: cat.monthlyBudget.round().toString(),
    );
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: Text(
          'Budget Bulanan · ${cat.name}',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(
            labelText: 'Batas Budget / Bulan',
            prefixText: 'Rp ',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(minimumSize: const Size(100, 42)),
            onPressed: () {
              final val = double.tryParse(
                    ctrl.text.replaceAll(RegExp(r'[^0-9]'), ''),
                  ) ??
                  0;
              widget.store.updateCategoryBudget(cat.id, val);
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Budget kategori diperbarui.'),
                  behavior: SnackBarBehavior.floating,
                ),
              );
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

    final basis =
        store.periodIncome > 0 ? store.periodIncome : store.periodExpense;
    final needsAmt = store.spentForGroup('needs');
    final wantsAmt = store.spentForGroup('wants');
    final savingsAmt = store.spentForGroup('savings');

    int pctOf(double v) => basis <= 0 ? 0 : ((v / basis) * 100).round();

    final groups = [
      (
        id: 'needs',
        name: 'Kebutuhan Pokok',
        sub: 'Makan harian, tagihan, transport',
        amount: needsAmt,
        pct: pctOf(needsAmt),
        target: store.needsTargetPct,
        color: AppColors.primaryBlue,
      ),
      (
        id: 'wants',
        name: 'Gaya Hidup',
        sub: 'Hiburan, langganan, belanja',
        amount: wantsAmt,
        pct: pctOf(wantsAmt),
        target: store.wantsTargetPct,
        color: AppColors.purple,
      ),
      (
        id: 'savings',
        name: 'Tabungan & Investasi',
        sub: 'Kantong Jago, reksadana, sisa dana',
        amount: savingsAmt,
        pct: pctOf(savingsAmt),
        target: store.savingsTargetPct,
        color: AppColors.positive,
      ),
    ];

    final expenseCats = store.categories
        .where((c) => c.allocationGroup != 'income')
        .where((c) => _filterGroup == 'all' || c.allocationGroup == _filterGroup)
        .toList();

    final incomeCats =
        store.categories.where((c) => c.allocationGroup == 'income').toList();

    return SafeArea(
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 110),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Alokasi Dana',
                style: TextStyle(
                  fontSize: 26,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.6,
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.primaryBlue.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Text(
                  store.periodLabel,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryBlue,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Target ${store.needsTargetPct} / ${store.wantsTargetPct} / ${store.savingsTargetPct} · Basis ${store.periodIncome > 0 ? 'Pemasukan' : 'Pengeluaran'} ${formatCompactRp(basis)}',
            style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
          ),
          const SizedBox(height: 16),

          // Stacked Apple Storage-style Bar (matching FinTrack AI)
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
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: SizedBox(
                    height: 14,
                    child: Row(
                      children: groups.map((g) {
                        final flex = g.pct.clamp(1, 100);
                        return Expanded(
                          flex: flex,
                          child: Container(
                            margin: const EdgeInsets.only(right: 2),
                            color: g.color,
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                ...groups.map((g) {
                  final over = g.id != 'savings' && g.pct > g.target;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Row(
                      children: [
                        Container(
                          width: 10,
                          height: 10,
                          decoration: BoxDecoration(
                            color: g.color,
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                g.name,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                '${g.sub} · Target ${g.target}%',
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              formatCompactRp(g.amount),
                              style: const TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            Text(
                              '${g.pct}%',
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: over ? AppColors.negative : g.color,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                }),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Anggaran & Rincian Kategori
          const Text(
            'Anggaran per Kategori',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 4),
          const Text(
            'Ketuk ikon pensil untuk ubah budget bulanan',
            style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
          ),
          const SizedBox(height: 10),

          // Group Filter Chips
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                ('all', 'Semua'),
                ('needs', 'Kebutuhan'),
                ('wants', 'Gaya Hidup'),
                ('savings', 'Tabungan'),
              ].map((f) {
                final active = _filterGroup == f.$1;
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(
                      f.$2,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: active ? Colors.white : null,
                      ),
                    ),
                    selected: active,
                    selectedColor: AppColors.primaryBlue,
                    onSelected: (_) => setState(() => _filterGroup = f.$1),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 12),

          ...expenseCats.map((cat) {
            final spent = store.spentForCategory(cat.id);
            final ratio = cat.monthlyBudget <= 0
                ? 0.0
                : (spent / cat.monthlyBudget).clamp(0.0, 1.0);
            final pct = cat.monthlyBudget <= 0
                ? 0
                : ((spent / cat.monthlyBudget) * 100).round();
            final barColor = pct >= 100
                ? AppColors.negative
                : pct >= 80
                    ? AppColors.warning
                    : cat.color;

            return Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: borderColor),
              ),
              child: Column(
                children: [
                  Row(
                    children: [
                      Container(
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(
                          color: cat.color.withOpacity(0.14),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Icon(cat.icon, color: cat.color, size: 20),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              cat.name,
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              '${cat.groupLabel} · Terpakai ${formatCompactRp(spent)} / ${formatCompactRp(cat.monthlyBudget)}',
                              style: const TextStyle(
                                fontSize: 11.5,
                                color: AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Text(
                        '$pct%',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          color: barColor,
                        ),
                      ),
                      IconButton(
                        icon: const Icon(
                          Icons.edit_outlined,
                          size: 18,
                          color: AppColors.textSecondary,
                        ),
                        onPressed: () => _editBudgetDialog(cat),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(6),
                    child: LinearProgressIndicator(
                      value: ratio,
                      minHeight: 7,
                      backgroundColor: borderColor,
                      valueColor: AlwaysStoppedAnimation(barColor),
                    ),
                  ),
                ],
              ),
            );
          }),

          const SizedBox(height: 16),
          const Text(
            'Sumber Pemasukan',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          ...incomeCats.map((cat) {
            final total = store.incomeForCategory(cat.id);
            return Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: cardBg,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: borderColor),
              ),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: AppColors.positive.withOpacity(0.14),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(cat.icon, color: AppColors.positive, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      cat.name,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  Text(
                    '+${formatRupiah(total)}',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                      color: AppColors.positive,
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }
}
