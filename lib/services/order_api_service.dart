import 'dart:convert';
import 'package:http/http.dart' as http;
import '../app_config.dart';
import '../features/home/models/order.dart';

class OrderApiService {
  final String? authToken;

  OrderApiService({this.authToken});

  // ✅ NEW METHOD - Get all ACTIVE orders for driver
  /// Fetches orders with status: Confirmed, Preparing, Ready, Delivering
  Future<List<Order>> getActiveOrders(int driverId) async {
    final uri = Uri.parse('$kBaseUrl/orders/driver/$driverId/active');
    print('📡 [API] Fetching ACTIVE orders from: $uri');

    try {
      final response = await http.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
          if (authToken != null) 'Authorization': 'Bearer $authToken',
        },
      );

      print('📥 [API] Response status: ${response.statusCode}');
      print('📥 [API] Response body: ${response.body}');

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);

        // Backend returns: { "success": true, "orders": [...], "count": 2 }
        if (data['success'] == true) {
          final List ordersJson = data['orders'] ?? [];
          print('✅ [API] Found ${ordersJson.length} active orders');
          return ordersJson.map((json) => Order.fromJson(json)).toList();
        } else {
          throw Exception('API returned success: false');
        }
      } else {
        throw Exception('Failed to load active orders: ${response.statusCode}');
      }
    } catch (e) {
      print('❌ [API] Error fetching active orders: $e');
      rethrow;
    }
  }

  // ⬇️ KEEP ALL YOUR EXISTING METHODS BELOW ⬇️

  // Get driver's assigned orders
  Future<List<Order>> getDriverOrders(int driverId) async {
    final uri = Uri.parse('$kBaseUrl/orders/driver/$driverId');
    print('📡 [API] Fetching orders from: $uri');

    try {
      final response = await http.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
          if (authToken != null) 'Authorization': 'Bearer $authToken',
        },
      );

      print('📥 [API] Response status: ${response.statusCode}');
      print('📥 [API] Response body: ${response.body}');

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        // Check if response is wrapped in success/data
        final List ordersJson = data is List ? data : (data['data'] ?? []);
        return ordersJson.map((json) => Order.fromJson(json)).toList();
      } else {
        throw Exception('Failed to load orders: ${response.statusCode}');
      }
    } catch (e) {
      print('❌ [API] Error fetching orders: $e');
      rethrow;
    }
  }

  // Get driver's CURRENT active order (single order or null)
  Future<Order?> getCurrentOrder(int driverId) async {
    final uri = Uri.parse('$kBaseUrl/orders/driver/$driverId/current');
    print('📡 [API] Fetching CURRENT order from: $uri');

    try {
      final response = await http.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
          if (authToken != null) 'Authorization': 'Bearer $authToken',
        },
      );

      print('📥 [API] Response status: ${response.statusCode}');
      print('📥 [API] Response body: ${response.body}');

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        // Check if data is null (no active order)
        if (data['data'] == null) {
          print('✅ [API] No active order');
          return null;
        }

        // Parse the single order
        print('✅ [API] Found active order: ${data['data']['id']}');
        return Order.fromJson(data['data']);
      } else {
        throw Exception('Failed to load current order: ${response.statusCode}');
      }
    } catch (e) {
      print('❌ [API] Error fetching current order: $e');
      rethrow;
    }
  }

  // Update order status - ENHANCED VERSION
  /// Returns a Map with: { 'success': bool, 'remainingOrders': int }
  Future<Map<String, dynamic>> updateOrderStatus(
    int orderId,
    String status,
  ) async {
    final uri = Uri.parse('$kBaseUrl/orders/$orderId/status');
    print('📡 [API] Updating order $orderId to status: $status');

    try {
      final response = await http.patch(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
          if (authToken != null) 'Authorization': 'Bearer $authToken',
        },
        body: jsonEncode({'status': status}),
      );

      print('📥 [API] Update response status: ${response.statusCode}');
      print('📥 [API] Update response body: ${response.body}');

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);

        // Backend returns: { "success": true, "message": "...", "remaining_orders": 2 }
        final remainingOrders = data['remaining_orders'] ?? 0;

        print('✅ [API] Status updated. Remaining orders: $remainingOrders');

        return {'success': true, 'remainingOrders': remainingOrders};
      } else {
        print('❌ [API] Failed to update status: ${response.statusCode}');
        return {'success': false, 'remainingOrders': 0};
      }
    } catch (e) {
      print('❌ [API] Error updating status: $e');
      return {'success': false, 'remainingOrders': 0};
    }
  }

  /// Save GPS coordinates for an order (captures customer location)
  /// This is called when completing delivery for orders WITHOUT GPS
  Future<bool> saveOrderLocation(
    int orderId,
    double latitude,
    double longitude,
  ) async {
    final uri = Uri.parse('$kBaseUrl/orders/$orderId/location');
    print('📍 API: Saving GPS for order $orderId: ($latitude, $longitude)');

    try {
      final response = await http.patch(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
          if (authToken != null) 'Authorization': 'Bearer $authToken',
        },
        body: jsonEncode({'latitude': latitude, 'longitude': longitude}),
      );

      print('📍 API: Save GPS response: ${response.statusCode}');

      if (response.statusCode == 200) {
        print('✅ GPS saved successfully for order $orderId');
        return true;
      } else {
        print('❌ Failed to save GPS: ${response.statusCode}');
        return false;
      }
    } catch (e) {
      print('❌ Error saving GPS: $e');
      return false;
    }
  }
}
