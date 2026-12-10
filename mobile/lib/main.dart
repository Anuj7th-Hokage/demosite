import 'package:flutter/material.dart';
import 'data/local_database.dart';
import 'models/models.dart';
import 'screens/home_screen.dart';
import 'screens/login_screen.dart';
import 'services/auth_service.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await LocalDatabase.instance.database;
  runApp(const MsphcMobileApp());
}

class MsphcMobileApp extends StatefulWidget {
  const MsphcMobileApp({super.key});

  @override
  State<MsphcMobileApp> createState() => _MsphcMobileAppState();
}

class _MsphcMobileAppState extends State<MsphcMobileApp> {
  AppUser? _currentUser;
  bool _checkingSession = true;

  @override
  void initState() {
    super.initState();
    _restore();
  }

  Future<void> _restore() async {
    final restored = await AuthService.restoreSession();
    if (mounted) {
      setState(() {
        _currentUser = restored;
        _checkingSession = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Site Engineer Portal',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF1E3A5F),
          primary: const Color(0xFF1E3A5F),
          surface: Colors.white,
        ),
        scaffoldBackgroundColor: const Color(0xFFF8FAFC),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: Colors.white,
          contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(8),
            borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(8),
            borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(8),
            borderSide: const BorderSide(color: Color(0xFF1E40AF), width: 1.5),
          ),
        ),
      ),
      home: _checkingSession
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : _currentUser == null
              ? LoginScreen(
                  onAuthenticated: (user) => setState(() => _currentUser = user),
                )
              : HomeScreen(
                  user: _currentUser!,
                  onLogout: () => setState(() => _currentUser = null),
                ),
    );
  }
}
