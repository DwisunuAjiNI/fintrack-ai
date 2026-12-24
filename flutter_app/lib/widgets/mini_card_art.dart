import 'package:flutter/material.dart';
import '../models/finance_models.dart';

class MiniCardArt extends StatelessWidget {
  final BankAccountModel account;
  final double width;
  final double height;

  const MiniCardArt({
    super.key,
    required this.account,
    this.width = 56,
    this.height = 38,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      padding: const EdgeInsets.all(6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(10),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: account.gradientColors,
        ),
        boxShadow: [
          BoxShadow(
            color: account.gradientColors.last.withOpacity(0.26),
            blurRadius: 8,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Align(
            alignment: Alignment.topRight,
            child: Text(
              account.code,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 8.5,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.4,
              ),
            ),
          ),
          Container(
            width: 10,
            height: 7,
            decoration: BoxDecoration(
              color: const Color(0xFFFDE047).withOpacity(0.92),
              borderRadius: BorderRadius.circular(2),
            ),
          ),
        ],
      ),
    );
  }
}
