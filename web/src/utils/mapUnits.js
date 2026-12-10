import { getRoleConfig, normalizeUserRole } from '../config/rolePermissions.js';
import { readMapUnitCoordinates, SQ_METERS_PER_SQ_FOOT, validateMapUnitGeometry } from './mapUnitGeometry.js';
import { calculateMapUnitPricing, getMapUnitLocationDefaults } from './mapUnitPricing.js';

const DETAIL_FIELDS = [
  'survey_number',
  'village_or_city',
  'taluka',
  'land_type',
  'ownership_status',
  'landmark',
  'land_issue',
  'residential_quarters',
  'police_headquarters',
  'police_stations',
  'other_units',
  'remarks',
];
const DECIMAL_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const GROUPED_DECIMAL_NUMBER = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d+)?$/;

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function cleanName(value) {
  return cleanText(value).replace(/\s+/g, ' ');
}

function suppliedValue(values, existing, field) {
  return Object.hasOwn(values, field) ? values[field] : existing?.[field];
}

function optionalNumber(value) {
  if (value == null) return null;
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return NaN;
  const text = value.trim();
  if (!text) return null;
  if (DECIMAL_NUMBER.test(text)) return Number(text);
  return GROUPED_DECIMAL_NUMBER.test(text) ? Number(text.replaceAll(',', '')) : NaN;
}

function positiveNumber(value) {
  const number = optionalNumber(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function savedCoordinate(value, limit, fallback) {
  const number = optionalNumber(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : fallback;
}

export function normalizeMapUnitPoliceDeptName(value) {
  const text = String(value ?? '').trim().toLowerCase();
  if (text === 'true' || text === 'yes') return 'Yes';
  if (text === 'false' || text === 'no') return 'No';
  return ['na', 'n/a'].includes(text) ? 'NA' : '';
}

export function calculateMapUnitAreaDifference(mappedAreaSqft, declaredAreaSqft) {
  const mapped = optionalNumber(mappedAreaSqft);
  const declared = positiveNumber(declaredAreaSqft);
  if (!Number.isFinite(mapped) || mapped < 0 || declared === null) return null;
  const percent = (mapped - declared) / declared * 100;
  return Number.isFinite(percent) ? Number(percent.toFixed(2)) : null;
}

export function measureMapUnitGeometry(points, existing) {
  const measurement = validateMapUnitGeometry(points);
  if (!existing) return measurement;

  const original = readMapUnitCoordinates(existing);
  const corners = readMapUnitCoordinates({ coordinates: points });
  const sameBoundary = original.length >= 3 && original.length === corners.length &&
    original.every(([lat, lng], index) => lat === corners[index][0] && lng === corners[index][1]);
  if (!sameBoundary) return measurement;

  // Keep saved measurements on details-only edits, including units measured by older clients.
  const savedMeters = positiveNumber(existing.area_sq_m);
  const savedFeet = positiveNumber(existing.area_sq_ft);
  return {
    coordinates: corners,
    area_sq_m: savedMeters ?? (savedFeet === null
      ? measurement.area_sq_m ?? null
      : Number((savedFeet * SQ_METERS_PER_SQ_FOOT).toFixed(2))),
    area_sq_ft: savedFeet ?? (savedMeters === null
      ? measurement.area_sq_ft ?? null
      : Number((savedMeters / SQ_METERS_PER_SQ_FOOT).toFixed(2))),
    center_lat: savedCoordinate(existing.center_lat, 90, measurement.center_lat ?? null),
    center_lng: savedCoordinate(existing.center_lng, 180, measurement.center_lng ?? null),
  };
}

function positiveId(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function matchesId(value, id) {
  return id != null && positiveId(value) === id;
}

export function getMapUnitScope(data, userRole, user) {
  const regionId = positiveId(user?.region_id);
  const userId = cleanText(user?.user_id);
  if (!getRoleConfig(userRole)?.mapUnits || normalizeUserRole(user) !== userRole || !userId || regionId == null) {
    return null;
  }

  return {
    regionId,
    userId,
    projects: data.projects.filter((project) => matchesId(project.region_id, regionId)),
  };
}

export function allMapUnits(data) {
  return Array.isArray(data.map_units) ? data.map_units : [];
}

export function listVisibleMapUnits(data, scope) {
  if (!scope) return [];
  const projectIds = new Set(scope.projects.map((project) => positiveId(project.id)));
  return allMapUnits(data)
    .filter((unit) => {
      const projectId = positiveId(unit?.project_id);
      return projectId != null && projectIds.has(projectId);
    })
    .sort((a, b) => Number(b.id) - Number(a.id));
}

export function ownsMapUnit(unit, scope) {
  return Boolean(scope && cleanText(unit?.created_by_id).toLowerCase() === scope.userId.toLowerCase());
}

export function getOwnedMapUnit(data, scope, unitId) {
  const id = positiveId(unitId);
  if (!scope || id == null) return undefined;

  return allMapUnits(data).find((unit) => matchesId(unit?.id, id) && ownsMapUnit(unit, scope) &&
    scope.projects.some((project) => matchesId(project.id, positiveId(unit.project_id))));
}

export function prepareMapUnit(data, scope, values, existing) {
  const name = cleanName(values?.name);
  const code = cleanText(values?.code).toUpperCase();
  if (!name) return { ok: false, error: 'Enter a map unit name.' };
  if (!code) return { ok: false, error: 'Enter a map unit code.' };
  if (name.length > 150) return { ok: false, error: 'Unit name must be 150 characters or fewer.' };
  if (code.length > 20) return { ok: false, error: 'Unit code must be 20 characters or fewer.' };

  const projectId = positiveId(values.project_id);
  const project = scope.projects.find((item) => matchesId(item.id, projectId));
  if (!project) return { ok: false, error: 'Choose a project in your region.' };

  const districtId = positiveId(values.district_id ?? project.district_id);
  const district = data.districts?.find((item) => matchesId(item.id, districtId) && matchesId(item.region_id, scope.regionId));
  if (!district) {
    return { ok: false, error: 'Choose a district in your region.' };
  }

  const otherUnits = allMapUnits(data).filter((unit) => unit && !matchesId(unit.id, positiveId(existing?.id)));
  if (otherUnits.some((unit) => cleanName(unit.name).toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: 'A map unit already uses that name.' };
  }
  if (otherUnits.some((unit) => cleanText(unit.code).toUpperCase() === code)) {
    return { ok: false, error: 'A map unit already uses that code.' };
  }

  const declaredArea = optionalNumber(suppliedValue(values, existing, 'declared_area_sqft'));
  if (declaredArea !== null && (!Number.isFinite(declaredArea) || declaredArea <= 0)) {
    return { ok: false, error: 'Enter a declared area greater than zero in square feet.' };
  }
  const mappedAreaOverride = optionalNumber(suppliedValue(values, existing, 'mapped_area_sqft'));
  if (mappedAreaOverride !== null && (!Number.isFinite(mappedAreaOverride) || mappedAreaOverride < 0)) {
    return { ok: false, error: 'Enter a valid mapped area in square feet.' };
  }
  const meterAreaOverride = optionalNumber(suppliedValue(values, existing, 'total_area_meter'));
  if (meterAreaOverride !== null && (!Number.isFinite(meterAreaOverride) || meterAreaOverride < 0)) {
    return { ok: false, error: 'Enter a valid total area in square meters.' };
  }

  const coordinates = values.coordinates ?? readMapUnitCoordinates(existing);
  const geometry = measureMapUnitGeometry(coordinates, existing);
  if (geometry.error) return { ok: false, error: geometry.error };

  const details = Object.fromEntries(DETAIL_FIELDS.map((field) => [field, cleanText(values[field] ?? existing?.[field])]));
  const region = data.regions?.find((item) => matchesId(item.id, scope.regionId));
  const location = getMapUnitLocationDefaults({ project, regionName: region?.name, districtName: district.name });
  const areaName = cleanText(suppliedValue(values, existing, 'area_name') ?? location.areaName);
  const pricing = calculateMapUnitPricing({ ...location, areaName, declaredAreaSqft: declaredArea });
  const active = values.active ?? existing?.active ?? true;
  const unit = {
    ...(existing ?? { created_by_id: scope.userId, created_at: new Date().toISOString() }),
    ...details,
    ...geometry,
    name,
    code,
    address: cleanText(suppliedValue(values, existing, 'address') ?? location.address),
    project_id: projectId,
    region_name: location.regionName,
    district_id: districtId,
    district_name: location.districtName,
    state_name: location.stateName,
    area_name: areaName,
    declared_area_sqft: declaredArea,
    mapped_area_sqft: mappedAreaOverride,
    total_area_meter: meterAreaOverride,
    area_diff_percent: calculateMapUnitAreaDifference(mappedAreaOverride ?? geometry.area_sq_ft, declaredArea),
    in_police_dept_name_as_per_712: normalizeMapUnitPoliceDeptName(suppliedValue(values, existing, 'in_police_dept_name_as_per_712')),
    market_rate_per_sqft: pricing.ratePerSqft,
    market_rate_source_label: pricing.rateSourceLabel,
    market_rate_match_level: pricing.matchLevel,
    market_rate_is_fallback: pricing.isFallback,
    estimated_site_value: pricing.estimatedValue,
    active: active === true || active === 1 || active === '1' || active === 'true',
  };
  delete unit.coordinates_json;
  return { ok: true, unit };
}
