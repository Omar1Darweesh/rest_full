import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import '../../theme/app_colors.dart';
import '../../theme/app_text_styles.dart';
import '../../utils/responsive.dart';
import '../../widgets/app_button.dart';
import '../../widgets/password_field.dart';
import '../../widgets/phone_field.dart';
import '../../app_config.dart';
import '../home/models/order_status.dart';
import '../home/home_page.dart';
import '../home/pages/orders_list_page.dart'; // ← Add this
import '../home/main_delivery_page.dart'; // Add this

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _phoneCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _loading = false;

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _onSubmit() async {
    if (!_formKey.currentState!.validate()) return;

    final phone = _phoneCtrl.text.trim();
    final password = _passCtrl.text;

    print('🔐 [LOGIN] محاولة تسجيل دخول:');
    print('   phone = $phone');
    print('   password length = ${password.length}');

    if (password.length < 4) {
      // Changed from 6 to 4 to match backend
      print('❌ [LOGIN] الباسورد أقل من 4 خانات');
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('كلمة المرور لازم تكون 4 خانات على الأقل'),
        ),
      );
      return;
    }

    setState(() => _loading = true);

    final uri = Uri.parse('$kBaseUrl$kDriverLoginEndpoint');
    print('🌐 [LOGIN] إرسال طلب POST إلى: $uri');

    try {
      final resp = await http.post(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true', // ← ✅ Added this
        },
        body: jsonEncode({'phone': phone, 'password': password}),
      );

      print('📥 [LOGIN] Response status: ${resp.statusCode}');
      print('📥 [LOGIN] Response body: ${resp.body}');

      if (!mounted) return;

      if (resp.statusCode == 401 || resp.statusCode == 400) {
        final data = jsonDecode(resp.body);
        final msg = data['error'] ?? 'رقم التليفون أو كلمة المرور غير صحيحة';
        print('⚠️ [LOGIN] الرد من السيرفر: $msg');
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(msg)));
        return;
      }

      if (resp.statusCode != 200) {
        print('❌ [LOGIN] statusCode != 200');
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('فشل الاتصال بالسيرفر (${resp.statusCode})')),
        );
        return;
      }

      final data = jsonDecode(resp.body);
      print('📦 [LOGIN] Decoded JSON: $data');

      if (data['success'] != true) {
        final msg = data['error'] ?? 'رقم التليفون أو كلمة المرور غير صحيحة';
        print('⚠️ [LOGIN] الرد من السيرفر: $msg');
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(msg)));
        return;
      }

      // ✅ نجاح اللوجين
      // ✅ نجاح اللوجين
      final driver = data['driver'];
      final token = data['token'];
      final driverId = int.parse(
        driver['id'].toString(),
      ); // ← Convert String to int
      final driverName = driver['name'];

      final driverPhone = driver['phone'];

      print('✅ [LOGIN] نجاح تسجيل الدخول:');
      print('   id = $driverId');
      print('   name = $driverName');
      print('   phone = $driverPhone');
      print('   token = $token'); // ← Add this

      setState(() => _loading = false);

      // 🚀 Navigate to orders list (UPDATED)
      // 🚀 Navigate to orders list (UPDATED)
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder: (context) => OrdersListPage(
            driverId: int.parse(driver['id'].toString()),
            driverName: driver['name'],
            authToken: token,
          ),
        ),
      );
    } catch (e) {
      print('💥 [LOGIN] Exception: $e');
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('تعذّر الاتصال بالسيرفر')));
      }
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final gap = Screen.gap(context);
    return Scaffold(
      backgroundColor: const Color(0xFF0B0F19),
      body: Container(
        width: double.infinity,
        height: double.infinity,
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFF0F172A), Color(0xFF0B0F19)],
          ),
        ),
        child: Center(
          child: SingleChildScrollView(
            padding: Screen.pagePadding(context),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: Screen.maxFormWidth(context),
              ),
              child: Card(
                elevation: 8,
                color: Colors.white,
                shadowColor: Colors.black12,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(24),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const SizedBox(height: 8),
                        Text(
                          'تطبيق توصيل',
                          style: AppTextStyles.h1,
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'سجّل دخولك برقم الموبايل وكلمة المرور',
                          style: AppTextStyles.caption,
                          textAlign: TextAlign.center,
                        ),
                        SizedBox(height: gap + 8),
                        PhoneField(controller: _phoneCtrl),
                        SizedBox(height: gap),
                        PasswordField(controller: _passCtrl),
                        SizedBox(height: gap + 4),
                        AppButton(
                          label: 'تسجيل الدخول',
                          loading: _loading,
                          onPressed: _onSubmit,
                        ),
                        SizedBox(height: gap),
                        TextButton(
                          onPressed: () {},
                          child: const Text('نسيت كلمة المرور؟'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
