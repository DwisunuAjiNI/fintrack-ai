import 'package:flutter/material.dart';

enum FinTrackPeriod { day, week, month, year }

extension FinTrackPeriodX on FinTrackPeriod {
  String get id => switch (this) {
        FinTrackPeriod.day => 'day',
        FinTrackPeriod.week => 'week',
        FinTrackPeriod.month => 'month',
        FinTrackPeriod.year => 'year',
      };

  String get label => switch (this) {
        FinTrackPeriod.day => 'Harian',
        FinTrackPeriod.week => 'Mingguan',
        FinTrackPeriod.month => 'Bulanan',
        FinTrackPeriod.year => 'Tahunan',
      };
}

enum TxType { expense, income, transfer }

extension TxTypeX on TxType {
  String get id => switch (this) {
        TxType.expense => 'expense',
        TxType.income => 'income',
        TxType.transfer => 'transfer',
      };

  String get label => switch (this) {
        TxType.expense => 'Pengeluaran',
        TxType.income => 'Pemasukan',
        TxType.transfer => 'Transfer',
      };
}

class BankAccountModel {
  final String id; // bank_jago, livin_mandiri, bca, bni, bsi, cash_other
  final String name;
  final String code; // JG, LV, BCA, BNI, BSI, RP
  final String accountHint;
  final List<Color> gradientColors;
  double initialBalance;

  BankAccountModel({
    required this.id,
    required this.name,
    required this.code,
    required this.accountHint,
    required this.gradientColors,
    required this.initialBalance,
  });
}

class CategoryModel {
  final String id;
  final String name;
  final String allocationGroup; // 'needs' | 'wants' | 'savings' | 'income'
  final IconData icon;
  final Color color;
  double monthlyBudget;

  CategoryModel({
    required this.id,
    required this.name,
    required this.allocationGroup,
    required this.icon,
    required this.color,
    required this.monthlyBudget,
  });

  String get groupLabel => switch (allocationGroup) {
        'needs' => 'Kebutuhan',
        'wants' => 'Gaya Hidup',
        'savings' => 'Tabungan',
        _ => 'Pemasukan',
      };
}

class TransactionModel {
  final String id;
  final String merchant;
  final TxType type;
  final double amount;
  final String accountId;
  final String bankSource;
  final String categoryId;
  final String paymentMethod; // QRIS, BI-FAST, Virtual Account, Kartu Debit, Manual
  final String? pocketName; // Kantong Jago
  final String note;
  final DateTime occurredAt;
  final bool isManual;
  final bool isDemo;

  const TransactionModel({
    required this.id,
    required this.merchant,
    required this.type,
    required this.amount,
    required this.accountId,
    required this.bankSource,
    required this.categoryId,
    required this.paymentMethod,
    this.pocketName,
    this.note = '',
    required this.occurredAt,
    this.isManual = false,
    this.isDemo = false,
  });

  TransactionModel copyWith({
    String? merchant,
    TxType? type,
    double? amount,
    String? accountId,
    String? bankSource,
    String? categoryId,
    String? paymentMethod,
    String? pocketName,
    String? note,
    DateTime? occurredAt,
    bool? isManual,
  }) {
    return TransactionModel(
      id: id,
      merchant: merchant ?? this.merchant,
      type: type ?? this.type,
      amount: amount ?? this.amount,
      accountId: accountId ?? this.accountId,
      bankSource: bankSource ?? this.bankSource,
      categoryId: categoryId ?? this.categoryId,
      paymentMethod: paymentMethod ?? this.paymentMethod,
      pocketName: pocketName ?? this.pocketName,
      note: note ?? this.note,
      occurredAt: occurredAt ?? this.occurredAt,
      isManual: isManual ?? this.isManual,
      isDemo: isDemo,
    );
  }
}

class AiInsightModel {
  final String id;
  final String type; // 'success' | 'warning' | 'danger' | 'info'
  final String badge;
  final String title;
  final String body;

  const AiInsightModel({
    required this.id,
    required this.type,
    required this.badge,
    required this.title,
    required this.body,
  });
}

class SyncLogModel {
  final String id;
  final String mode; // gmail_sync | auto_cron | phone_webhook | demo_sync
  final String status; // success | error
  final String message;
  final DateTime finishedAt;

  const SyncLogModel({
    required this.id,
    required this.mode,
    required this.status,
    required this.message,
    required this.finishedAt,
  });

  String get modeLabel => switch (mode) {
        'demo_sync' => 'Simulasi Demo',
        'phone_webhook' => 'Notifikasi HP',
        'auto_cron' => 'Auto-Sync',
        _ => 'Gmail Sync',
      };
}

class ChatMessageModel {
  final String id;
  final bool isUser;
  final String text;
  final DateTime timestamp;

  const ChatMessageModel({
    required this.id,
    required this.isUser,
    required this.text,
    required this.timestamp,
  });
}

/// Complete reactive state mirroring FinTrack AI (`App.jsx` + `server/`).
class FinTrackStore extends ChangeNotifier {
  String userName = 'Dwisunu Aji';
  String userEmail = 'dwisunu@fintrack.ai';
  bool isDemoUser = true;
  bool googleConnected = false;
  bool darkMode = false;
  bool hideBalance = false;

  // Dashboard filters
  FinTrackPeriod period = FinTrackPeriod.month;
  DateTime anchorDate = DateTime.now();
  String selectedAccountId = 'all';

  // Sync & Settings
  bool syncing = false;
  bool autoSyncEnabled = true;
  String autoSyncIntervalMin = '15';
  String syncDaysBack = '90';
  String gmailEmail = '';
  String geminiApiKey = '';
  String backendBaseUrl = 'https://fintrack-ai-self.vercel.app';
  String webhookToken = 'ft_live_9a82c4e1b0f3';

  // Allocation 50/30/20 Targets
  int needsTargetPct = 50;
  int wantsTargetPct = 30;
  int savingsTargetPct = 20;

  // Learned merchant -> category rules ("Ajari AI Agent")
  final Map<String, String> learnedMerchantRules = {};

  final List<BankAccountModel> accounts;
  final List<CategoryModel> categories;
  final List<TransactionModel> transactions;
  final List<SyncLogModel> syncLogs;
  final List<ChatMessageModel> chatHistory;

  FinTrackStore({
    required List<BankAccountModel> accounts,
    required List<CategoryModel> categories,
    required List<TransactionModel> transactions,
    required List<SyncLogModel> syncLogs,
    required List<ChatMessageModel> chatHistory,
  })  : accounts = List.of(accounts),
        categories = List.of(categories),
        transactions = List.of(transactions),
        syncLogs = List.of(syncLogs),
        chatHistory = List.of(chatHistory);

  bool get gmailConfigured => googleConnected || gmailEmail.isNotEmpty;

  String get webhookUrl => '$backendBaseUrl/api/webhook/notify/$webhookToken';

  String get periodLabel {
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];
    return switch (period) {
      FinTrackPeriod.day =>
        '${anchorDate.day} ${months[anchorDate.month - 1]} ${anchorDate.year}',
      FinTrackPeriod.week =>
        'Minggu ${((anchorDate.day - 1) ~/ 7) + 1} · ${months[anchorDate.month - 1]}',
      FinTrackPeriod.month => '${months[anchorDate.month - 1]} ${anchorDate.year}',
      FinTrackPeriod.year => 'Tahun ${anchorDate.year}',
    };
  }

  List<TransactionModel> get filteredDashboardTransactions {
    return transactions.where((tx) {
      final accMatch =
          selectedAccountId == 'all' || tx.accountId == selectedAccountId;
      if (!accMatch) return false;
      return switch (period) {
        FinTrackPeriod.day => tx.occurredAt.year == anchorDate.year &&
            tx.occurredAt.month == anchorDate.month &&
            tx.occurredAt.day == anchorDate.day,
        FinTrackPeriod.week =>
          anchorDate.difference(tx.occurredAt).inDays.abs() <= 7,
        FinTrackPeriod.month => tx.occurredAt.year == anchorDate.year &&
            tx.occurredAt.month == anchorDate.month,
        FinTrackPeriod.year => tx.occurredAt.year == anchorDate.year,
      };
    }).toList()
      ..sort((a, b) => b.occurredAt.compareTo(a.occurredAt));
  }

  double get periodIncome => filteredDashboardTransactions
      .where((t) => t.type == TxType.income)
      .fold(0.0, (s, t) => s + t.amount);

  double get periodExpense => filteredDashboardTransactions
      .where((t) => t.type == TxType.expense)
      .fold(0.0, (s, t) => s + t.amount);

  double get netCashflow => periodIncome - periodExpense;

  int get savingsRate {
    if (periodIncome <= 0) return 0;
    return (((periodIncome - periodExpense) / periodIncome) * 100)
        .round()
        .clamp(0, 100);
  }

  double accountBalance(String accountId) {
    final acc = accounts.firstWhere(
      (a) => a.id == accountId,
      orElse: () => accounts.first,
    );
    double bal = acc.initialBalance;
    for (final tx in transactions.where((t) => t.accountId == accountId)) {
      if (tx.type == TxType.income) bal += tx.amount;
      if (tx.type == TxType.expense) bal -= tx.amount;
    }
    return bal;
  }

  double get totalBalance =>
      accounts.fold(0.0, (sum, a) => sum + accountBalance(a.id));

  double accountPeriodIncome(String accountId) => filteredDashboardTransactions
      .where((t) => t.accountId == accountId && t.type == TxType.income)
      .fold(0.0, (s, t) => s + t.amount);

  double accountPeriodExpense(String accountId) => filteredDashboardTransactions
      .where((t) => t.accountId == accountId && t.type == TxType.expense)
      .fold(0.0, (s, t) => s + t.amount);

  int accountPeriodCount(String accountId) => filteredDashboardTransactions
      .where((t) => t.accountId == accountId)
      .length;

  CategoryModel categoryById(String id) => categories.firstWhere(
        (c) => c.id == id,
        orElse: () => categories.first,
      );

  BankAccountModel accountById(String id) => accounts.firstWhere(
        (a) => a.id == id,
        orElse: () => accounts.first,
      );

  double spentForGroup(String group) {
    if (group == 'savings') {
      final invested = filteredDashboardTransactions
          .where((t) =>
              t.type == TxType.expense &&
              categoryById(t.categoryId).allocationGroup == 'savings')
          .fold(0.0, (s, t) => s + t.amount);
      final netSaved = (periodIncome - periodExpense).clamp(0.0, double.infinity);
      return invested + netSaved;
    }
    return filteredDashboardTransactions
        .where((t) =>
            t.type == TxType.expense &&
            categoryById(t.categoryId).allocationGroup == group)
        .fold(0.0, (s, t) => s + t.amount);
  }

  double spentForCategory(String catId) => filteredDashboardTransactions
      .where((t) => t.categoryId == catId && t.type == TxType.expense)
      .fold(0.0, (s, t) => s + t.amount);

  double incomeForCategory(String catId) => filteredDashboardTransactions
      .where((t) => t.categoryId == catId && t.type == TxType.income)
      .fold(0.0, (s, t) => s + t.amount);

  List<AiInsightModel> get dynamicInsights {
    final list = <AiInsightModel>[];
    if (savingsRate >= savingsTargetPct) {
      list.add(
        AiInsightModel(
          id: 'ins_save',
          type: 'success',
          badge: 'Sehat',
          title: 'Rasio tabunganmu $savingsRate% (Target $savingsTargetPct%)',
          body:
              'Cashflow bersih periode ini ${formatRupiah(netCashflow, showSign: true)}. Pertahankan disiplin alokasi dana!',
        ),
      );
    } else {
      list.add(
        AiInsightModel(
          id: 'ins_warn',
          type: 'warning',
          badge: 'Perhatian',
          title: 'Rasio tabungan masih $savingsRate%',
          body:
              'Coba tekan kategori Gaya Hidup agar tabungan mencapai target $savingsTargetPct% dari pemasukan.',
        ),
      );
    }

    final jagoExp = accountPeriodExpense('bank_jago');
    final livinExp = accountPeriodExpense('livin_mandiri');
    list.add(
      AiInsightModel(
        id: 'ins_bank',
        type: 'info',
        badge: 'Bank Jago vs Livin\'',
        title: jagoExp >= livinExp
            ? 'Pengeluaran terbanyak di Bank Jago'
            : 'Pengeluaran terbanyak di Livin\' Mandiri',
        body:
            'Bank Jago: ${formatCompactRp(jagoExp)} · Livin\' Mandiri: ${formatCompactRp(livinExp)} pada periode $periodLabel.',
      ),
    );
    return list;
  }

  // --- Actions ---
  void setPeriod(FinTrackPeriod p) {
    period = p;
    notifyListeners();
  }

  void shiftAnchorDate(int dir) {
    anchorDate = switch (period) {
      FinTrackPeriod.day => anchorDate.add(Duration(days: dir)),
      FinTrackPeriod.week => anchorDate.add(Duration(days: dir * 7)),
      FinTrackPeriod.month =>
        DateTime(anchorDate.year, anchorDate.month + dir, anchorDate.day),
      FinTrackPeriod.year =>
        DateTime(anchorDate.year + dir, anchorDate.month, anchorDate.day),
    };
    notifyListeners();
  }

  void resetToday() {
    anchorDate = DateTime.now();
    notifyListeners();
  }

  void selectAccount(String id) {
    selectedAccountId = selectedAccountId == id ? 'all' : id;
    notifyListeners();
  }

  void toggleHideBalance() {
    hideBalance = !hideBalance;
    notifyListeners();
  }

  void toggleDarkMode(bool v) {
    darkMode = v;
    notifyListeners();
  }

  void toggleGoogleConnected(bool v) {
    googleConnected = v;
    isDemoUser = !v;
    notifyListeners();
  }

  void addTransaction(TransactionModel tx) {
    transactions.insert(0, tx);
    notifyListeners();
  }

  void updateTransaction(TransactionModel updated, {bool learnRule = false}) {
    final idx = transactions.indexWhere((t) => t.id == updated.id);
    if (idx != -1) {
      transactions[idx] = updated;
    }
    if (learnRule) {
      learnedMerchantRules[updated.merchant.toLowerCase()] = updated.categoryId;
    }
    notifyListeners();
  }

  void deleteTransaction(String id) {
    transactions.removeWhere((t) => t.id == id);
    notifyListeners();
  }

  void updateCategoryBudget(String catId, double monthlyBudget) {
    final idx = categories.indexWhere((c) => c.id == catId);
    if (idx != -1) {
      categories[idx].monthlyBudget = monthlyBudget;
      notifyListeners();
    }
  }

  void updateAllocationTargets(int needs, int wants, int savings) {
    needsTargetPct = needs;
    wantsTargetPct = wants;
    savingsTargetPct = savings;
    notifyListeners();
  }

  void updateAccountInitialBalance(String accId, double val) {
    final idx = accounts.indexWhere((a) => a.id == accId);
    if (idx != -1) {
      accounts[idx].initialBalance = val;
      notifyListeners();
    }
  }

  void regenerateWebhookToken() {
    webhookToken = 'ft_live_${DateTime.now().millisecondsSinceEpoch.toRadixString(16)}';
    notifyListeners();
  }

  Future<String> simulateGmailSync({bool isDemo = false}) async {
    syncing = true;
    notifyListeners();
    await Future.delayed(const Duration(milliseconds: 650));

    final now = DateTime.now();
    final newTx = TransactionModel(
      id: 'sync_${now.millisecondsSinceEpoch}',
      merchant: isDemo ? 'Kopi Kenangan (QRIS)' : 'GrabFood — Makan Siang',
      type: TxType.expense,
      amount: isDemo ? 38000 : 54000,
      accountId: isDemo ? 'bank_jago' : 'livin_mandiri',
      bankSource: isDemo ? 'Bank Jago' : "Livin' by Mandiri",
      categoryId: 'cat_food',
      paymentMethod: 'QRIS',
      pocketName: isDemo ? 'Kantong Jajan' : null,
      note: 'Terdeteksi otomatis dari email notifikasi bank',
      occurredAt: now,
      isManual: false,
      isDemo: isDemo,
    );
    transactions.insert(0, newTx);

    final msg = isDemo
        ? 'Simulasi berhasil! 1 transaksi baru Bank Jago (QRIS) diekstrak.'
        : 'Gmail Sync selesai! 1 email notifikasi Livin\' by Mandiri tersimpan.';
    syncLogs.insert(
      0,
      SyncLogModel(
        id: 'log_${now.millisecondsSinceEpoch}',
        mode: isDemo ? 'demo_sync' : 'gmail_sync',
        status: 'success',
        message: msg,
        finishedAt: now,
      ),
    );
    syncing = false;
    notifyListeners();
    return msg;
  }

  TransactionModel? parseBankEmailOrNotif({
    required String subject,
    required String text,
    String mode = 'gmail_sync',
  }) {
    final combined = '$subject $text';
    final lower = combined.toLowerCase();

    // Detect amount (e.g. Rp 500.000 or 38rb or 5jt)
    double amount = 0;
    final rpMatch = RegExp(r'rp\.?\s*([0-9][0-9\.,]*)', caseSensitive: false)
        .firstMatch(combined);
    if (rpMatch != null) {
      final raw = rpMatch.group(1)!.replaceAll('.', '').replaceAll(',', '');
      amount = double.tryParse(raw) ?? 0;
    } else {
      final jtMatch = RegExp(r'(\d+(?:[.,]\d+)?)\s*jt').firstMatch(lower);
      final rbMatch = RegExp(r'(\d+(?:[.,]\d+)?)\s*(?:rb|k)').firstMatch(lower);
      if (jtMatch != null) {
        amount = (double.tryParse(jtMatch.group(1)!.replaceAll(',', '.')) ?? 0) *
            1000000;
      } else if (rbMatch != null) {
        amount = (double.tryParse(rbMatch.group(1)!.replaceAll(',', '.')) ?? 0) *
            1000;
      }
    }
    if (amount <= 0) return null;

    final isIncome = lower.contains('menerima') ||
        lower.contains('masuk') ||
        lower.contains('gaji') ||
        lower.contains('transfer masuk');

    String accId = 'bank_jago';
    String bankName = 'Bank Jago';
    if (lower.contains('mandiri') || lower.contains('livin')) {
      accId = 'livin_mandiri';
      bankName = "Livin' by Mandiri";
    } else if (lower.contains('bca')) {
      accId = 'bca';
      bankName = 'BCA';
    } else if (lower.contains('bni')) {
      accId = 'bni';
      bankName = 'BNI';
    } else if (lower.contains('bsi')) {
      accId = 'bsi';
      bankName = 'BSI';
    }

    final method = lower.contains('qris')
        ? 'QRIS'
        : lower.contains('virtual account') || lower.contains('va')
            ? 'Virtual Account'
            : 'BI-FAST';

    final merchant = subject.trim().isNotEmpty
        ? subject.trim()
        : (isIncome ? 'Dana Masuk $bankName' : 'Transaksi $bankName');

    final catId = learnedMerchantRules[merchant.toLowerCase()] ??
        (isIncome
            ? 'cat_salary'
            : lower.contains('kopi') || lower.contains('makan')
                ? 'cat_food'
                : 'cat_lifestyle');

    final now = DateTime.now();
    final tx = TransactionModel(
      id: 'ext_${now.millisecondsSinceEpoch}',
      merchant: merchant,
      type: isIncome ? TxType.income : TxType.expense,
      amount: amount,
      accountId: accId,
      bankSource: bankName,
      categoryId: catId,
      paymentMethod: method,
      note: text.trim(),
      occurredAt: now,
      isManual: false,
    );
    transactions.insert(0, tx);
    syncLogs.insert(
      0,
      SyncLogModel(
        id: 'log_${now.millisecondsSinceEpoch}',
        mode: mode,
        status: 'success',
        message: 'AI mengekstrak ${tx.merchant} (${formatRupiah(tx.amount)}) — $bankName',
        finishedAt: now,
      ),
    );
    notifyListeners();
    return tx;
  }

  /// Supports both Q&A and 2-second quick-log chat commands (e.g. `beli kopi 38rb jago`, `masuk 5jt bca gaji`).
  void sendAgentMessage(String userText) {
    final now = DateTime.now();
    chatHistory.add(
      ChatMessageModel(
        id: 'u_${now.millisecondsSinceEpoch}',
        isUser: true,
        text: userText,
        timestamp: now,
      ),
    );

    final lower = userText.toLowerCase();
    String reply;

    // 2-second natural chat transaction logging (exact FinTrack AI feature!)
    if ((lower.contains('beli ') ||
            lower.contains('bayar ') ||
            lower.contains('masuk ') ||
            lower.contains('keluar ')) &&
        RegExp(r'\d').hasMatch(lower)) {
      final parsed = parseBankEmailOrNotif(
        subject: userText,
        text: 'Dicatat via Chat FinTrack AI',
        mode: 'auto_cron',
      );
      if (parsed != null) {
        reply =
            'Siap! Sudah kucatat otomatis:\n• ${parsed.merchant}\n• Nominal: ${formatRupiah(parsed.amount)}\n• Rekening: ${parsed.bankSource}\n• Tipe: ${parsed.type.label}\nDashboard & Alokasi langsung diperbarui!';
      } else {
        reply =
            'Format nominal belum terbaca. Coba ketik contoh: "beli kopi 38rb jago" atau "masuk 5jt bca gaji".';
      }
    } else if (lower.contains('terbesar') || lower.contains('boros')) {
      final expenses = filteredDashboardTransactions
          .where((t) => t.type == TxType.expense)
          .toList()
        ..sort((a, b) => b.amount.compareTo(a.amount));
      if (expenses.isEmpty) {
        reply = 'Belum ada pengeluaran pada periode $periodLabel.';
      } else {
        final top = expenses.first;
        reply =
            'Pengeluaran terbesar di $periodLabel adalah **${top.merchant}** sebesar **${formatRupiah(top.amount)}** (${top.bankSource}). Total pengeluaran periode ini ${formatRupiah(periodExpense)}.';
      }
    } else if (lower.contains('jago') && lower.contains('livin')) {
      reply =
          'Perbandingan periode $periodLabel:\n• Bank Jago: keluar ${formatRupiah(accountPeriodExpense('bank_jago'))} | masuk ${formatRupiah(accountPeriodIncome('bank_jago'))}\n• Livin\' Mandiri: keluar ${formatRupiah(accountPeriodExpense('livin_mandiri'))} | masuk ${formatRupiah(accountPeriodIncome('livin_mandiri'))}';
    } else if (lower.contains('alokasi') || lower.contains('sehat') || lower.contains('gaji')) {
      reply =
          'Evaluasi Alokasi $needsTargetPct/$wantsTargetPct/$savingsTargetPct ($periodLabel):\n• Kebutuhan Pokok: ${formatRupiah(spentForGroup('needs'))}\n• Gaya Hidup: ${formatRupiah(spentForGroup('wants'))}\n• Tabungan & Investasi: ${formatRupiah(spentForGroup('savings'))}\nRasio tabunganmu saat ini **$savingsRate%** (${savingsRate >= savingsTargetPct ? 'Sehat!' : 'Perlu ditingkatkan'}).';
    } else {
      reply =
          'Ringkasan $periodLabel: Pemasukan ${formatRupiah(periodIncome)}, Pengeluaran ${formatRupiah(periodExpense)}, Cashflow Bersih ${formatRupiah(netCashflow, showSign: true)}. Kamu juga bisa catat cepat di sini, misal: "beli kopi 38rb jago".';
    }

    chatHistory.add(
      ChatMessageModel(
        id: 'a_${now.millisecondsSinceEpoch + 1}',
        isUser: false,
        text: reply,
        timestamp: DateTime.now(),
      ),
    );
    notifyListeners();
  }

  void clearChat() {
    chatHistory.clear();
    notifyListeners();
  }

  int clearDemoTransactions() {
    final before = transactions.length;
    transactions.removeWhere((t) => t.isDemo);
    notifyListeners();
    return before - transactions.length;
  }
}

String formatRupiah(double amount, {bool showSign = false}) {
  final isNeg = amount < 0;
  final absVal = amount.abs().round();
  final str = absVal.toString();
  final buffer = StringBuffer();
  for (int i = 0; i < str.length; i++) {
    final posFromRight = str.length - i;
    buffer.write(str[i]);
    if (posFromRight > 1 && posFromRight % 3 == 1) {
      buffer.write('.');
    }
  }
  final prefix = showSign ? (isNeg ? '-Rp ' : '+Rp ') : (isNeg ? '-Rp ' : 'Rp ');
  return '$prefix$buffer';
}

String formatCompactRp(double amount) {
  final abs = amount.abs();
  final sign = amount < 0 ? '-' : '';
  if (abs >= 1000000000) {
    return '${sign}Rp ${(abs / 1000000000).toStringAsFixed(1)}M';
  }
  if (abs >= 1000000) {
    return '${sign}Rp ${(abs / 1000000).toStringAsFixed(1)}jt';
  }
  if (abs >= 1000) {
    return '${sign}Rp ${(abs / 1000).round()}rb';
  }
  return '${sign}Rp ${abs.round()}';
}
