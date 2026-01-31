// lib/app_config.dart

enum MapProvider { osm, google }

const String _provider = String.fromEnvironment(
  'MAP_PROVIDER',
  defaultValue: 'osm',
);

final MapProvider kMapProvider = _provider == 'google'
    ? MapProvider.google
    : MapProvider.osm;

// ==========================
// 🛰️ API Configuration
// ==========================

// ✅ Update to your backend URL
//const String kBaseUrl = 'http://localhost:5000/api'; // ← Change this
const String kBaseUrl = 'https://sabulous-stockishly-almeda.ngrok-free.dev/api';
// Endpoints
const String kDriverLoginEndpoint = '/auth/driver/login';
const String kDriverLocationEndpoint = '/tracking/location';
const String kDriverOrdersEndpoint = '/orders/driver'; // ← New
const String kUpdateOrderStatusEndpoint = '/orders'; // ← New
