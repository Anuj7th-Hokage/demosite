import 'dart:convert';
import 'package:latlong2/latlong.dart';

class AppUser {
  final String userId;
  final String password;
  final String fullName;
  final String role;
  final String? userType;
  final int? regionId;
  final String designation;
  final String email;

  const AppUser({
    required this.userId,
    required this.password,
    required this.fullName,
    required this.role,
    this.userType,
    this.regionId,
    required this.designation,
    required this.email,
  });

  String get normalizedRole {
    if (role == 'Users' && userType == 'REGIONAL') return 'Users-REGIONAL';
    if (role == 'Users' && userType == 'HQ') return 'Users-HQ';
    return role;
  }

  bool get isRegionalUser => normalizedRole == 'Users-REGIONAL';

  factory AppUser.fromMap(Map<String, dynamic> map) {
    return AppUser(
      userId: map['user_id'] as String,
      password: map['password'] as String,
      fullName: map['full_name'] as String,
      role: map['role'] as String,
      userType: map['user_type'] as String?,
      regionId: map['region_id'] as int?,
      designation: (map['designation'] as String?) ?? '',
      email: (map['email'] as String?) ?? '',
    );
  }

  Map<String, dynamic> toMap() => {
        'user_id': userId,
        'password': password,
        'full_name': fullName,
        'role': role,
        'user_type': userType,
        'region_id': regionId,
        'designation': designation,
        'email': email,
      };
}

class DistrictItem {
  final int id;
  final String code;
  final String name;
  final int regionId;

  const DistrictItem({
    required this.id,
    required this.code,
    required this.name,
    required this.regionId,
  });

  factory DistrictItem.fromMap(Map<String, dynamic> map) {
    return DistrictItem(
      id: map['id'] as int,
      code: map['code'] as String,
      name: map['name'] as String,
      regionId: map['region_id'] as int,
    );
  }
}

class ProjectItem {
  final int id;
  final String code;
  final String title;
  final int regionId;
  final int districtId;
  final String status;
  final int progressPct;
  final String? assignedUserId;
  final double sanctionedCostLakhs;
  final double expenditureLakhs;
  final String startDate;
  final String expectedEndDate;
  final double latitude;
  final double longitude;
  final String address;
  final String description;
  final bool hiddenFromMobileMapPicker;

  const ProjectItem({
    required this.id,
    required this.code,
    required this.title,
    required this.regionId,
    required this.districtId,
    required this.status,
    required this.progressPct,
    this.assignedUserId,
    required this.sanctionedCostLakhs,
    required this.expenditureLakhs,
    required this.startDate,
    required this.expectedEndDate,
    required this.latitude,
    required this.longitude,
    required this.address,
    required this.description,
    required this.hiddenFromMobileMapPicker,
  });

  factory ProjectItem.fromMap(Map<String, dynamic> map) {
    return ProjectItem(
      id: map['id'] as int,
      code: map['code'] as String,
      title: map['title'] as String,
      regionId: map['region_id'] as int,
      districtId: map['district_id'] as int,
      status: map['status'] as String,
      progressPct: (map['progress_pct'] as num).toInt(),
      assignedUserId: map['assigned_user_id'] as String?,
      sanctionedCostLakhs: (map['sanctioned_cost_lakhs'] as num?)?.toDouble() ?? 0.0,
      expenditureLakhs: (map['expenditure_lakhs'] as num?)?.toDouble() ?? 0.0,
      startDate: (map['start_date'] as String?) ?? '',
      expectedEndDate: (map['expected_end_date'] as String?) ?? '',
      latitude: (map['latitude'] as num?)?.toDouble() ?? 18.5204,
      longitude: (map['longitude'] as num?)?.toDouble() ?? 73.8567,
      address: (map['address'] as String?) ?? '',
      description: (map['description'] as String?) ?? '',
      hiddenFromMobileMapPicker:
          map['hidden_from_mobile_map_picker'] == 1 ||
              map['hidden_from_mobile_map_picker'] == true,
    );
  }
}

class SiteVisitItem {
  final int? id;
  final int projectId;
  final String visitDate;
  final String visitedById;
  final String visitedByName;
  final String stage;
  final int progressPct;
  final int workforceCount;
  final String weather;
  final double latitude;
  final double longitude;
  final String remarks;

  const SiteVisitItem({
    this.id,
    required this.projectId,
    required this.visitDate,
    required this.visitedById,
    required this.visitedByName,
    required this.stage,
    required this.progressPct,
    required this.workforceCount,
    required this.weather,
    required this.latitude,
    required this.longitude,
    required this.remarks,
  });

  factory SiteVisitItem.fromMap(Map<String, dynamic> map) {
    return SiteVisitItem(
      id: map['id'] as int?,
      projectId: map['project_id'] as int,
      visitDate: map['visit_date'] as String,
      visitedById: map['visited_by_id'] as String,
      visitedByName: map['visited_by_name'] as String,
      stage: map['stage'] as String,
      progressPct: (map['progress_pct'] as num).toInt(),
      workforceCount: (map['workforce_count'] as num?)?.toInt() ?? 0,
      weather: (map['weather'] as String?) ?? 'Clear',
      latitude: (map['latitude'] as num?)?.toDouble() ?? 18.5204,
      longitude: (map['longitude'] as num?)?.toDouble() ?? 73.8567,
      remarks: (map['remarks'] as String?) ?? '',
    );
  }

  Map<String, dynamic> toDbMap() => {
        if (id != null) 'id': id,
        'project_id': projectId,
        'visit_date': visitDate,
        'visited_by_id': visitedById,
        'visited_by_name': visitedByName,
        'stage': stage,
        'progress_pct': progressPct,
        'workforce_count': workforceCount,
        'weather': weather,
        'latitude': latitude,
        'longitude': longitude,
        'remarks': remarks,
      };
}

class MapUnitItem {
  final int? id;
  final String name;
  final String code;
  final int projectId;
  final int districtId;
  final bool active;
  final String surveyNumber;
  final String villageOrCity;
  final String taluka;
  final String landType;
  final String ownershipStatus;
  final String remarks;
  final double areaSqM;
  final double centerLat;
  final double centerLng;
  final List<LatLng> coordinates;
  final String createdById;
  final String createdAt;

  const MapUnitItem({
    this.id,
    required this.name,
    required this.code,
    required this.projectId,
    required this.districtId,
    required this.active,
    required this.surveyNumber,
    required this.villageOrCity,
    required this.taluka,
    required this.landType,
    required this.ownershipStatus,
    required this.remarks,
    required this.areaSqM,
    required this.centerLat,
    required this.centerLng,
    required this.coordinates,
    required this.createdById,
    required this.createdAt,
  });

  factory MapUnitItem.fromMap(Map<String, dynamic> map) {
    final rawCoords = map['coordinates_json'] ?? map['coordinates'];
    final List<dynamic> decoded =
        rawCoords is String ? jsonDecode(rawCoords) as List<dynamic> : (rawCoords as List<dynamic>);
    final coords = decoded
        .map((pt) => LatLng((pt[0] as num).toDouble(), (pt[1] as num).toDouble()))
        .toList();

    return MapUnitItem(
      id: map['id'] as int?,
      name: map['name'] as String,
      code: map['code'] as String,
      projectId: map['project_id'] as int,
      districtId: map['district_id'] as int,
      active: map['active'] == 1 || map['active'] == true,
      surveyNumber: (map['survey_number'] as String?) ?? '',
      villageOrCity: (map['village_or_city'] as String?) ?? '',
      taluka: (map['taluka'] as String?) ?? '',
      landType: (map['land_type'] as String?) ?? '',
      ownershipStatus: (map['ownership_status'] as String?) ?? '',
      remarks: (map['remarks'] as String?) ?? '',
      areaSqM: (map['area_sq_m'] as num?)?.toDouble() ?? 0.0,
      centerLat: (map['center_lat'] as num?)?.toDouble() ?? 18.6757,
      centerLng: (map['center_lng'] as num?)?.toDouble() ?? 73.8986,
      coordinates: coords,
      createdById: map['created_by_id'] as String,
      createdAt: (map['created_at'] as String?) ?? '',
    );
  }

  Map<String, dynamic> toDbMap() => {
        if (id != null) 'id': id,
        'name': name,
        'code': code,
        'project_id': projectId,
        'district_id': districtId,
        'active': active ? 1 : 0,
        'survey_number': surveyNumber,
        'village_or_city': villageOrCity,
        'taluka': taluka,
        'land_type': landType,
        'ownership_status': ownershipStatus,
        'remarks': remarks,
        'area_sq_m': areaSqM,
        'center_lat': centerLat,
        'center_lng': centerLng,
        'coordinates_json': jsonEncode(
          coordinates.map((pt) => [pt.latitude, pt.longitude]).toList(),
        ),
        'created_by_id': createdById,
        'created_at': createdAt,
      };
}
