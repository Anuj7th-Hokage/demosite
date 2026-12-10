export const MIN_MAP_UNIT_CORNERS = 4;
export const SQ_METERS_PER_SQ_FOOT = 0.09290304;

const EARTH_RADIUS_METERS = 6371008.8;
const RADIANS_PER_DEGREE = Math.PI / 180;

function coordinateNumber(value) {
  if (typeof value === 'number') return value;
  return typeof value === 'string' && value.trim() ? Number(value) : NaN;
}

function normalizeCorners(points) {
  if (!Array.isArray(points)) return null;

  const corners = [];
  for (const point of points) {
    if (!Array.isArray(point) || point.length !== 2) return null;
    const [lat, lng] = point.map(coordinateNumber);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return null;
    }
    corners.push([lat, lng]);
  }

  const first = corners[0];
  const last = corners.at(-1);
  if (corners.length > 1 && first[0] === last[0] && first[1] === last[1]) corners.pop();
  return corners;
}

export function readMapUnitCoordinates(unit) {
  const stored = unit?.coordinates ?? unit?.coordinates_json;
  try {
    return normalizeCorners(typeof stored === 'string' ? JSON.parse(stored) : stored) ?? [];
  } catch {
    return [];
  }
}

function orientation(a, b, c) {
  const first = (b[1] - a[1]) * (c[0] - a[0]);
  const second = (b[0] - a[0]) * (c[1] - a[1]);
  const crossProduct = first - second;
  const tolerance = Number.EPSILON * (Math.abs(first) + Math.abs(second)) * 8;
  return Math.abs(crossProduct) <= tolerance ? 0 : Math.sign(crossProduct);
}

function between(point, endA, endB) {
  return point.every((value, i) => value >= Math.min(endA[i], endB[i]) && value <= Math.max(endA[i], endB[i]));
}

function segmentsIntersect(a, b, c, d) {
  const abc = orientation(a, b, c);
  const abd = orientation(a, b, d);
  const cda = orientation(c, d, a);
  const cdb = orientation(c, d, b);
  return (abc * abd < 0 && cda * cdb < 0) ||
    (abc === 0 && between(c, a, b)) ||
    (abd === 0 && between(d, a, b)) ||
    (cda === 0 && between(a, c, d)) ||
    (cdb === 0 && between(b, c, d));
}

function hasCrossingEdges(corners) {
  for (let i = 0; i < corners.length; i += 1) {
    for (let j = i + 2; j < corners.length; j += 1) {
      if (i === 0 && j === corners.length - 1) continue;
      if (segmentsIntersect(corners[i], corners[i + 1], corners[j], corners[(j + 1) % corners.length])) {
        return true;
      }
    }
  }
  return false;
}

function sphericalArea(coordinates) {
  // Integrate the boundary on the same sphere as Turf's polygon area calculation.
  const count = coordinates.length;
  let total = 0;
  for (let index = 0; index < count; index += 1) {
    const lowerLongitude = coordinates[index][1] * RADIANS_PER_DEGREE;
    const middleLatitude = coordinates[(index + 1) % count][0] * RADIANS_PER_DEGREE;
    const upperLongitude = coordinates[(index + 2) % count][1] * RADIANS_PER_DEGREE;
    total += (upperLongitude - lowerLongitude) * Math.sin(middleLatitude);
  }
  return Math.abs(total * (EARTH_RADIUS_METERS * EARTH_RADIUS_METERS / 2));
}

export function validateMapUnitGeometry(points) {
  const coordinates = normalizeCorners(points);
  if (!coordinates) {
    return { error: 'Enter valid latitude and longitude for every corner.' };
  }
  if (coordinates.length < MIN_MAP_UNIT_CORNERS) {
    return { error: `Add at least ${MIN_MAP_UNIT_CORNERS} corners to map a unit.` };
  }
  if (new Set(coordinates.map((corner) => corner.join(','))).size !== coordinates.length) {
    return { error: 'Each corner must have a different location.' };
  }
  if (hasCrossingEdges(coordinates)) {
    return { error: 'The boundary crosses itself. Reorder or move the crossing corners.' };
  }

  const rawArea = sphericalArea(coordinates);
  const areaSqMeters = Number(rawArea.toFixed(2));
  if (areaSqMeters === 0) return { error: 'The corners must enclose a measurable area.' };

  // The reference form averages the six-decimal corner values to get its center.
  const [latSum, lngSum] = coordinates.reduce(([latTotal, lngTotal], [lat, lng]) => [
    latTotal + Number(lat.toFixed(6)),
    lngTotal + Number(lng.toFixed(6)),
  ], [0, 0]);

  return {
    coordinates,
    area_sq_m: areaSqMeters,
    area_sq_ft: Number((rawArea / SQ_METERS_PER_SQ_FOOT).toFixed(2)),
    center_lat: Number((latSum / coordinates.length).toFixed(7)),
    center_lng: Number((lngSum / coordinates.length).toFixed(7)),
  };
}
