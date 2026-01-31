import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../utils/validators.dart';
import 'app_text_field.dart';

class PhoneField extends StatelessWidget {
  final TextEditingController controller;

  const PhoneField({super.key, required this.controller});

  @override
  Widget build(BuildContext context) {
    return AppTextField(
      controller: controller,
      label: 'رقم الموبايل',
      hint: '01xxxxxxxxx',
      keyboardType: TextInputType.phone,
      inputFormatters: [
        FilteringTextInputFormatter.allow(RegExp(r'[0-9 ]')),
        LengthLimitingTextInputFormatter(11),
      ],
      validator: Validators.phoneEg,
      prefixIcon: const Icon(Icons.phone_outlined),
      textInputAction: TextInputAction.next,
    );
  }
}
