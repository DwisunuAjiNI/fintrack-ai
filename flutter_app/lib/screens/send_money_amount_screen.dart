import 'package:flutter/material.dart';
import '../models/finance_models.dart';
import '../theme/app_theme.dart';
import '../widgets/amount_ruler_slider.dart';
import '../widgets/confirm_transfer_sheet.dart';
import '../widgets/mini_card_art.dart';
import 'choose_card_screen.dart';

/// Catat Transaksi Screen combining the video's iconic Amount Ruler + Keypad UI
/// with FinTrack AI's Expense / Income / Transfer & Multi-Bank Accounts.
class SendMoneyAmountScreen extends StatefulWidget {
  final FinTrackStore store;
  final TxType initialType;

  const SendMoneyAmountScreen({
    super.key,
    required this.store,
    this.initialType = TxType.expense,
  });

  @override
  State<SendMoneyAmountScreen> createState() => _SendMoneyAmountScreenState();
}

class _SendMoneyAmountScreenState extends State<SendMoneyAmountScreen> {
  String _rawDigits = '150000';
  late TxType _type;
  late BankAccountModel _selectedAccount;

  @override
  void initState() {
    super.initState();
    _type = widget.initialType;
    _selectedAccount = widget.store.accounts.first;
  }

  double get _amount => double.tryParse(_rawDigits) ?? 0;

  void _onKeyTap(String key) {
    setState(() {
      if (key == 'DEL') {
        if (_rawDigits.length <= 1) {
          _rawDigits = '0';
        } else {
          _rawDigits = _rawDigits.substring(0, _rawDigits.length - 1);
        }
      } else if (key == '000') {
        if (_rawDigits != '0' && _rawDigits.length <= 6) {
          _rawDigits = '${_rawDigits}000';
        }
      } else {
        if (_rawDigits == '0') {
          _rawDigits = key;
        } else if (_rawDigits.length < 9) {
          _rawDigits = '$_rawDigits$key';
        }
      }
    });
  }

  Future<void> _openAccountPicker() async {
    final chosen = await Navigator.of(context).push<BankAccountModel>(
      MaterialPageRoute(
        builder: (_) => ChooseCardScreen(
          store: widget.store,
          selectedAccount: _selectedAccount,
        ),
      ),
    );
    if (chosen != null) {
      setState(() => _selectedAccount = chosen);
    }
  }

  Future<void> _proceedConfirm() async {
    if (_amount <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Masukkan nominal transaksi terlebih dahulu.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final done = await showConfirmTransactionSheet(
      context: context,
      store: widget.store,
      account: _selectedAccount,
      type: _type,
      amount: _amount,
    );

    if (done && mounted) {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final boxBg = isDark ? AppColors.darkSurface : AppColors.surface;
    final borderColor = isDark ? AppColors.darkBorder : AppColors.border;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: const Text(
          'Catat Transaksi',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
      ),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            // Pengeluaran / Pemasukan / Transfer Pill Selector
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 6),
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: boxBg,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: borderColor),
                ),
                child: Row(
                  children: TxType.values.map((t) {
                    final active = _type == t;
                    return Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _type = t),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          padding: const EdgeInsets.symmetric(vertical: 9),
                          decoration: BoxDecoration(
                            color: active
                                ? AppColors.textPrimary
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            t.label,
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: active
                                  ? Colors.white
                                  : AppColors.textSecondary,
                            ),
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ),

            const Spacer(),

            // Enter Amount Display
            Text(
              'Nominal ${_type.label}',
              style: const TextStyle(
                fontSize: 13,
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              formatRupiah(_amount),
              style: const TextStyle(
                fontSize: 36,
                fontWeight: FontWeight.w800,
                letterSpacing: -1.0,
              ),
            ),
            const SizedBox(height: 16),

            // Interactive Horizontal Ruler Slider (from video)
            AmountRulerSlider(
              value: _amount.clamp(0, 5000000),
              max: 5000000,
              step: 25000,
              onChanged: (v) {
                setState(() => _rawDigits = v.round().toString());
              },
            ),

            const Spacer(),

            // Rekening / Bank Card Picker Row
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: InkWell(
                onTap: _openAccountPicker,
                borderRadius: BorderRadius.circular(18),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: boxBg,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: borderColor),
                  ),
                  child: Row(
                    children: [
                      MiniCardArt(account: _selectedAccount),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _selectedAccount.name,
                              style: const TextStyle(
                                fontSize: 14.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              _selectedAccount.accountHint,
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.chevron_right_rounded,
                        color: AppColors.textSecondary,
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 14),

            // Primary CTA Button
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: ElevatedButton(
                onPressed: _proceedConfirm,
                child: const Text('Lanjut ke Konfirmasi'),
              ),
            ),
            const SizedBox(height: 14),

            // Custom Numeric Keypad (matching video)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
              child: Column(
                children: [
                  _KeypadRow(
                    keys: const ['1', '2', '3'],
                    bg: boxBg,
                    onTap: _onKeyTap,
                  ),
                  const SizedBox(height: 8),
                  _KeypadRow(
                    keys: const ['4', '5', '6'],
                    bg: boxBg,
                    onTap: _onKeyTap,
                  ),
                  const SizedBox(height: 8),
                  _KeypadRow(
                    keys: const ['7', '8', '9'],
                    bg: boxBg,
                    onTap: _onKeyTap,
                  ),
                  const SizedBox(height: 8),
                  _KeypadRow(
                    keys: const ['000', '0', 'DEL'],
                    bg: boxBg,
                    onTap: _onKeyTap,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _KeypadRow extends StatelessWidget {
  final List<String> keys;
  final Color bg;
  final ValueChanged<String> onTap;

  const _KeypadRow({
    required this.keys,
    required this.bg,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: keys.map((k) {
        return Expanded(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: InkWell(
              onTap: () => onTap(k),
              borderRadius: BorderRadius.circular(14),
              child: Container(
                height: 46,
                decoration: BoxDecoration(
                  color: bg,
                  borderRadius: BorderRadius.circular(14),
                ),
                alignment: Alignment.center,
                child: k == 'DEL'
                    ? const Icon(Icons.backspace_outlined, size: 20)
                    : Text(
                        k,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
              ),
            ),
          ),
        );
      }).toList(),
    );
  }
}
