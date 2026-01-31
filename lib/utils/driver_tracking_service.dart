import 'dart:async';
import 'dart:convert';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';
import '../../../app_config.dart';

class DriverTrackingService {
  final String? driverId;
  final _locationController = StreamController<LatLng>.broadcast();
  Timer? _locationTimer; // ✅ Removed _positionSub (unused)

  String? orderId;
  LatLng? destination;
  String? leg;
  String? statusText;

  Stream<LatLng> get locationStream => _locationController.stream;

  DriverTrackingService({this.driverId});

  void updateOrderContext({
    String? orderId,
    LatLng? destination,
    String? leg,
    String? statusText,
  }) {
    this.orderId = orderId;
    this.destination = destination;
    this.leg = leg;
    this.statusText = statusText;
  }

  Future<bool> _ensurePermission() async {
    bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
    print('[isLocationServiceEnabled] → $serviceEnabled');

    if (!serviceEnabled) {
      return false;
    }

    LocationPermission permission = await Geolocator.checkPermission();
    print('[initial permission] → $permission');

    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      print('[after request permission] → $permission');

      if (permission == LocationPermission.denied) {
        return false;
      }
    }

    if (permission == LocationPermission.deniedForever) {
      print('❌ [permission] deniedForever');
      return false;
    }

    return true;
  }

  Future<bool> start() async {
    print('🟢 [DriverTrackingService.start] called');

    final ok = await _ensurePermission();
    if (!ok) {
      print('❌ Permission or GPS problem, stopping.');
      return false;
    }

    await stop();

    // ✅ Send location every 15 seconds
    _locationTimer = Timer.periodic(const Duration(seconds: 15), (timer) async {
      try {
        final position = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(
            // ✅ Fixed deprecation
            accuracy: LocationAccuracy.high,
            timeLimit: Duration(seconds: 10),
          ),
        );

        final latLng = LatLng(position.latitude, position.longitude);
        print('📍 [DRIVER] GPS Update: $latLng');
        _locationController.add(latLng); // ✅ Fixed: was locationController
        _sendToServer(latLng);
      } catch (e) {
        print('❌ [GPS] Error: $e');
      }
    });

    // Send immediately on start
    try {
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          // ✅ Fixed deprecation
          accuracy: LocationAccuracy.high,
        ),
      );
      final latLng = LatLng(position.latitude, position.longitude);
      _locationController.add(latLng); // ✅ Fixed: was locationController
      _sendToServer(latLng);
      print('✅ [GPS] Initial position sent');
    } catch (e) {
      print('❌ [GPS] Initial position error: $e');
    }

    return true;
  }

  Future<void> stop() async {
    _locationTimer?.cancel();
    _locationTimer = null;
    print('🛑 [GPS] Tracking stopped');
  }

  Future<void> _sendToServer(LatLng driverPoint) async {
    final uri = Uri.parse('$kBaseUrl$kDriverLocationEndpoint');

    final body = {
      'driver_lat': driverPoint.latitude,
      'driver_lng': driverPoint.longitude,
      if (driverId != null) 'driver_id': driverId,
      if (orderId != null) 'order_id': orderId,
      if (destination != null) 'dest_lat': destination!.latitude,
      if (destination != null) 'dest_lng': destination!.longitude,
      if (leg != null) 'leg': leg,
      if (statusText != null) 'status': statusText,
      'timestamp': DateTime.now().toUtc().toIso8601String(),
    };

    try {
      final resp = await http.post(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: jsonEncode(body),
      );

      if (resp.statusCode == 200) {
        print('✅ [API] Location sent successfully');
      } else {
        print('⚠️ [API] Status: ${resp.statusCode}');
      }
    } catch (e) {
      print('❌ [API] Error: $e');
    }
  }

  Future<void> dispose() async {
    await stop();
    await _locationController.close();
  }
}
