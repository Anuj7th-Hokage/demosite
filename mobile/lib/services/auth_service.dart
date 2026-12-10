import 'package:shared_preferences/shared_preferences.dart';
import '../data/local_database.dart';
import '../models/models.dart';

class AuthResult {
  final bool ok;
  final AppUser? user;
  final String? error;

  const AuthResult({required this.ok, this.user, this.error});
}

class AuthService {
  static const accessDeniedMessage =
      'Access denied for mobile app. Please contact administrator.';
  static const unknownUserMessage = 'Invalid User ID. User not found.';
  static const wrongPasswordMessage = 'Invalid password. Please try again.';

  static const _prefUserId = 'msphc_mobile_user_id';
  static const _prefUserRole = 'msphc_mobile_user_role';

  static String? validateUserId(String? value) {
    if (value == null || value.trim().isEmpty) {
      return 'User ID is required';
    }
    return null;
  }

  static String? validatePassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'Password is required';
    }
    if (value.length < 6) {
      return 'Password must be at least 6 characters';
    }
    return null;
  }

  /// Pure evaluation helper also used by unit tests.
  static AuthResult evaluateLogin({
    required String userId,
    required String password,
    required AppUser? matchedUser,
  }) {
    final uidErr = validateUserId(userId);
    if (uidErr != null) return AuthResult(ok: false, error: uidErr);

    final pwdErr = validatePassword(password);
    if (pwdErr != null) return AuthResult(ok: false, error: pwdErr);

    if (matchedUser == null) {
      return const AuthResult(ok: false, error: unknownUserMessage);
    }

    if (matchedUser.password != password) {
      return const AuthResult(ok: false, error: wrongPasswordMessage);
    }

    if (!matchedUser.isRegionalUser) {
      return const AuthResult(ok: false, error: accessDeniedMessage);
    }

    return AuthResult(ok: true, user: matchedUser);
  }

  static Future<AuthResult> login(String userId, String password) async {
    final matched = await LocalDatabase.instance.findUserById(userId);
    final result = evaluateLogin(
      userId: userId,
      password: password,
      matchedUser: matched,
    );

    if (result.ok && result.user != null) {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefUserId, result.user!.userId);
      await prefs.setString(_prefUserRole, result.user!.normalizedRole);
    }

    return result;
  }

  static Future<AppUser?> restoreSession() async {
    final prefs = await SharedPreferences.getInstance();
    final uid = prefs.getString(_prefUserId);
    final role = prefs.getString(_prefUserRole);
    if (uid == null || role != 'Users-REGIONAL') return null;

    final user = await LocalDatabase.instance.findUserById(uid);
    if (user == null || !user.isRegionalUser) return null;
    return user;
  }

  static Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_prefUserId);
    await prefs.remove(_prefUserRole);
  }
}
