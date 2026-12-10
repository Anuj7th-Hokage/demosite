import 'dart:math' as math;
import 'package:latlong2/latlong.dart';

class GeometryUtils {
  static const int minCorners = 4;

  static bool hasMinimumCorners(List<LatLng> points) {
    return points.length >= minCorners;
  }

  /// Checks whether any two non-adjacent edges of the closed polygon intersect.
  static bool isSelfIntersecting(List<LatLng> points) {
    final n = points.length;
    if (n < 4) return false;

    for (int i = 0; i < n; i++) {
      final a1 = points[i];
      final a2 = points[(i + 1) % n];

      for (int j = i + 1; j < n; j++) {
        // Skip same edge and adjacent edges that share a vertex
        if (j == i || j == (i + 1) % n || (i == 0 && j == n - 1)) {
          continue;
        }
        final b1 = points[j];
        final b2 = points[(j + 1) % n];
        if (_segmentsIntersect(a1, a2, b1, b2)) {
          return true;
        }
      }
    }
    return false;
  }

  static bool _segmentsIntersect(LatLng p1, LatLng q1, LatLng p2, LatLng q2) {
    final o1 = _orientation(p1, q1, p2);
    final o2 = _orientation(p1, q1, q2);
    final o3 = _orientation(p2, q2, p1);
    final o4 = _orientation(p2, q2, q1);

    if (o1 != o2 && o3 != o4) return true;
    if (o1 == 0 && _onSegment(p1, p2, q1)) return true;
    if (o2 == 0 && _onSegment(p1, q2, q1)) return true;
    if (o3 == 0 && _onSegment(p2, p1, q2)) return true;
    if (o4 == 0 && _onSegment(p2, q1, q2)) return true;

    return false;
  }

  static int _orientation(LatLng p, LatLng q, LatLng r) {
    final val = (q.latitude - p.latitude) * (r.longitude - q.longitude) -
        (q.longitude - p.longitude) * (r.latitude - q.latitude);
    if (val.abs() < 1e-12) return 0;
    return val > 0 ? 1 : 2;
  }

  static bool _onSegment(LatLng p, LatLng q, LatLng r) {
    return q.longitude <= math.max(p.longitude, r.longitude) + 1e-12 &&
        q.longitude >= math.min(p.longitude, r.longitude) - 1e-12 &&
        q.latitude <= math.max(p.latitude, r.latitude) + 1e-12 &&
        q.latitude >= math.min(p.latitude, r.latitude) - 1e-12;
  }

  /// Calculates polygon area in square meters using local equirectangular projection.
  static double calculateAreaSqM(List<LatLng> points) {
    if (points.length < 3) return 0.0;
    const earthRadius = 6378137.0;
    final avgLatRad =
        points.map((p) => p.latitude).reduce((a, b) => a + b) / points.length * math.pi / 180.0;
    final cosLat = math.cos(avgLatRad);

    double sum = 0.0;
    for (int i = 0; i < points.length; i++) {
      final p1 = points[i];
      final p2 = points[(i + 1) % points.length];

      final x1 = p1.longitude * math.pi / 180.0 * earthRadius * cosLat;
      final y1 = p1.latitude * math.pi / 180.0 * earthRadius;
      final x2 = p2.longitude * math.pi / 180.0 * earthRadius * cosLat;
      final y2 = p2.latitude * math.pi / 180.0 * earthRadius;

      sum += (x1 * y2 - x2 * y1);
    }
    return (sum.abs() * 0.5);
  }

  static LatLng calculateCentroid(List<LatLng> points) {
    if (points.isEmpty) return const LatLng(18.6757, 73.8986);
    final avgLat = points.map((p) => p.latitude).reduce((a, b) => a + b) / points.length;
    final avgLng = points.map((p) => p.longitude).reduce((a, b) => a + b) / points.length;
    return LatLng(avgLat, avgLng);
  }
}
