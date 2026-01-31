// OrderItem class - represents a single item in the order
class OrderItem {
  final String id;
  final String itemName;
  final int quantity;
  final double price;
  final double total;
  final String? notes;

  OrderItem({
    required this.id,
    required this.itemName,
    required this.quantity,
    required this.price,
    required this.total,
    this.notes,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    return OrderItem(
      id: json['id']?.toString() ?? '',
      itemName:
          json['item_name'] ??
          json['name_snapshot'] ??
          json['name'] ??
          'Unknown',
      quantity: (double.tryParse(json['quantity']?.toString() ?? '1') ?? 1.0)
          .toInt(), // ✅ FIXED
      price: double.tryParse(json['price']?.toString() ?? '0') ?? 0.0,
      total: double.tryParse(json['total']?.toString() ?? '0') ?? 0.0,
      notes: json['notes']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'item_name': itemName,
      'quantity': quantity,
      'price': price,
      'total': total,
      'notes': notes,
    };
  }
}

class Order {
  final int id;
  final String? orderNo;
  final int? customerLocationId; // ✅ NEW - Essential for GPS capture!
  final String customerName;
  final String customerAddress;
  final String phone;
  final double subtotal;
  final double tax;
  final double deliveryFee;
  final double serviceCharge;
  final double total;
  final String status;
  final double? latitude;
  final double? longitude;
  final String? storeName;
  final DateTime? createdAt;
  final List<OrderItem> items;

  // Aliases for compatibility
  String? get address => customerAddress;
  String? get customerPhone => phone;
  double? get totalPrice => total;

  Order({
    required this.id,
    this.orderNo,
    this.customerLocationId, // ✅ NEW
    required this.customerName,
    required this.customerAddress,
    required this.phone,
    required this.subtotal,
    required this.tax,
    required this.deliveryFee,
    required this.serviceCharge,
    required this.total,
    required this.status,
    this.latitude,
    this.longitude,
    this.storeName,
    this.createdAt,
    this.items = const [],
  });

  factory Order.fromJson(Map<String, dynamic> json) {
    // Parse items if they exist
    List<OrderItem> orderItems = [];
    if (json['items'] != null && json['items'] is List) {
      orderItems = (json['items'] as List)
          .map((item) => OrderItem.fromJson(item as Map<String, dynamic>))
          .toList();
    }

    return Order(
      id: int.parse(json['id'].toString()),
      orderNo: json['order_no'],
      customerLocationId:
          json['customer_location_id'] !=
              null // ✅ NEW
          ? int.tryParse(json['customer_location_id'].toString())
          : null,
      customerName:
          json['customer_name'] ??
          json['name'] ??
          (json['customer_phone'] != null
              ? 'عميل ${json['customer_phone']}'
              : 'عميل غير معروف'),
      customerAddress:
          json['customer_address'] ?? json['address'] ?? 'لا يوجد عنوان',
      phone:
          json['customer_phone_alt'] ??
          json['customer_phone'] ??
          json['phone'] ??
          '',
      subtotal: double.tryParse(json['subtotal']?.toString() ?? '0') ?? 0.0,
      tax: double.tryParse(json['tax']?.toString() ?? '0') ?? 0.0,
      deliveryFee:
          double.tryParse(json['delivery_fee']?.toString() ?? '0') ?? 0.0,
      serviceCharge:
          double.tryParse(json['service_charge']?.toString() ?? '0') ?? 0.0,
      total: double.parse(json['total'].toString()),
      status: json['status'] ?? 'Pending',
      latitude: json['latitude'] != null
          ? double.tryParse(json['latitude'].toString())
          : null,
      longitude: json['longitude'] != null
          ? double.tryParse(json['longitude'].toString())
          : null,
      storeName: json['store_name'] ?? json['restaurant_name'],
      createdAt: json['created_at'] != null
          ? DateTime.tryParse(json['created_at'].toString())
          : json['order_date'] != null
          ? DateTime.tryParse(json['order_date'].toString())
          : null,
      items: orderItems,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'order_no': orderNo,
      'customer_location_id': customerLocationId, // ✅ NEW
      'customer_name': customerName,
      'customer_address': customerAddress,
      'phone': phone,
      'subtotal': subtotal,
      'tax': tax,
      'delivery_fee': deliveryFee,
      'service_charge': serviceCharge,
      'total': total,
      'status': status,
      'latitude': latitude,
      'longitude': longitude,
      'store_name': storeName,
      'created_at': createdAt?.toIso8601String(),
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}
