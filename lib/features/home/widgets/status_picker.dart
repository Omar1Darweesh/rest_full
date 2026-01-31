import 'package:flutter/material.dart';
import '../../../theme/app_colors.dart';
import '../models/order_status.dart';

Future<OrderStatus?> showStatusPicker(
  BuildContext context,
  OrderStatus current,
) {
  return showModalBottomSheet<OrderStatus>(
    context: context,
    backgroundColor: AppColors.navbar,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (context) {
      return SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 8),
            Container(
              width: 36,
              height: 4,
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: AppColors.divider,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            _tile(context, OrderStatus.pending, current),
            _tile(context, OrderStatus.toStore, current),
            _tile(context, OrderStatus.toCustomer, current),
            _tile(context, OrderStatus.delivered, current),
            const SizedBox(height: 12),
          ],
        ),
      );
    },
  );
}

Widget _tile(BuildContext context, OrderStatus value, OrderStatus group) {
  final selected = value == group;
  return ListTile(
    onTap: () => Navigator.pop(context, value),
    leading: Container(
      width: 14,
      height: 14,
      decoration: BoxDecoration(color: value.color, shape: BoxShape.circle),
    ),
    title: Text(
      value.label,
      style: TextStyle(
        color: Colors.white,
        fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
      ),
    ),
    trailing: selected
        ? const Icon(Icons.check, color: Colors.white)
        : const SizedBox.shrink(),
    iconColor: Colors.white,
    textColor: Colors.white,
  );
}
