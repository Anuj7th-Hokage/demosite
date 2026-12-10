import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart';
import 'package:msphc_mobile/models/models.dart';
import 'package:msphc_mobile/services/auth_service.dart';
import 'package:msphc_mobile/utils/geometry_utils.dart';

void main() {
  group('AuthService mobile access rules', () {
    const regionalUser = AppUser(
      userId: 'regional.pune',
      password: 'demo123',
      fullName: 'Priya Kulkarni',
      role: 'Users',
      userType: 'REGIONAL',
      regionId: 1,
      designation: 'Regional Site Engineer',
      email: 'priya.kulkarni@msphc.demo',
    );

    const hqUser = AppUser(
      userId: 'hq.pune',
      password: 'demo123',
      fullName: 'Rahul Joshi',
      role: 'Users',
      userType: 'HQ',
      regionId: 1,
      designation: 'HQ Project Officer',
      email: 'rahul.joshi@msphc.demo',
    );

    const itAdmin = AppUser(
      userId: 'it.admin',
      password: 'demo123',
      fullName: 'Neha Shah',
      role: 'IT Admin',
      userType: null,
      regionId: null,
      designation: 'IT Admin',
      email: 'neha.shah@msphc.demo',
    );

    test('allows Users-REGIONAL with valid password', () {
      final res = AuthService.evaluateLogin(
        userId: 'regional.pune',
        password: 'demo123',
        matchedUser: regionalUser,
      );
      expect(res.ok, isTrue);
      expect(res.user?.normalizedRole, 'Users-REGIONAL');
    });

    test('blocks Users-HQ and IT Admin with exact denial message', () {
      for (final blocked in [hqUser, itAdmin]) {
        final res = AuthService.evaluateLogin(
          userId: blocked.userId,
          password: 'demo123',
          matchedUser: blocked,
        );
        expect(res.ok, isFalse);
        expect(res.error, 'Access denied for mobile app. Please contact administrator.');
      }
    });

    test('validates required fields and minimum 6 char password', () {
      expect(AuthService.validateUserId(''), 'User ID is required');
      expect(AuthService.validatePassword(''), 'Password is required');
      expect(AuthService.validatePassword('12345'), 'Password must be at least 6 characters');
    });

    test('reports unknown user and wrong password accurately', () {
      final unknown = AuthService.evaluateLogin(
        userId: 'ghost.user',
        password: 'demo123',
        matchedUser: null,
      );
      expect(unknown.ok, isFalse);
      expect(unknown.error, AuthService.unknownUserMessage);

      final wrongPwd = AuthService.evaluateLogin(
        userId: 'regional.pune',
        password: 'wrongpassword',
        matchedUser: regionalUser,
      );
      expect(wrongPwd.ok, isFalse);
      expect(wrongPwd.error, AuthService.wrongPasswordMessage);
    });
  });

  group('GeometryUtils polygon rules', () {
    test('requires at least 4 corners', () {
      expect(
        GeometryUtils.hasMinimumCorners([
          const LatLng(18.6762, 73.8981),
          const LatLng(18.6762, 73.8991),
          const LatLng(18.6752, 73.8991),
        ]),
        isFalse,
      );
    });

    test('accepts valid 4-corner Alandi plot polygon', () {
      const plot = [
        LatLng(18.6762, 73.8981),
        LatLng(18.6762, 73.8991),
        LatLng(18.6752, 73.8991),
        LatLng(18.6752, 73.8981),
      ];
      expect(GeometryUtils.hasMinimumCorners(plot), isTrue);
      expect(GeometryUtils.isSelfIntersecting(plot), isFalse);
      expect(GeometryUtils.calculateAreaSqM(plot), greaterThan(10000));
    });

    test('detects self-crossing bowtie polygon', () {
      const bowtie = [
        LatLng(18.6762, 73.8981),
        LatLng(18.6752, 73.8991),
        LatLng(18.6762, 73.8991),
        LatLng(18.6752, 73.8981),
      ];
      expect(GeometryUtils.isSelfIntersecting(bowtie), isTrue);
    });
  });
}
