import ratesConfig from '../config/maharashtraPropertyRates.json' with { type: 'json' };

const DEFAULT_STATE = 'Maharashtra';

function cleanText(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

function normalizeName(value) {
  return cleanText(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(district|dist|region|division|taluka|tehsil|india|state)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findPlace(collection, value, allowPartialMatch = true) {
  const target = normalizeName(value);
  if (!collection || target.length < 2) return undefined;

  const places = Object.entries(collection).map(([key, place]) => ({
    place,
    names: [key, place.name, ...(place.aliases ?? [])].map(normalizeName).filter(Boolean),
  }));
  const compactTarget = target.replaceAll(' ', '');
  const exact = places.find(({ names }) => names.some((name) => name.replaceAll(' ', '') === compactTarget));
  if (exact || !allowPartialMatch) return exact?.place;

  return places.find(({ names }) => names.some((name) => (
    (name.length >= 3 && ` ${target} `.includes(` ${name} `)) ||
    (target.length >= 3 && ` ${name} `.includes(` ${target} `))
  )))?.place;
}

function locationRates(stateName, regionName, districtName) {
  const state = findPlace(ratesConfig.states, stateName) ?? ratesConfig.states.maharashtra;
  const region = findPlace(state?.regions, regionName);
  const district = findPlace(region?.districts, districtName) ?? Object.values(state?.regions ?? {})
    .map((item) => findPlace(item.districts, districtName))
    .find(Boolean);

  return { state, region, district };
}

function inferAddressArea(address, stateName, regionName, districtName) {
  const { district } = locationRates(stateName, regionName, districtName);
  const hierarchyNames = [stateName, regionName, districtName, 'India'].map(normalizeName);
  const parts = address.split(/[,•|]/).map((part) => part
    .replace(/[\s-]*\b(?:pin(?:\s*code)?\s*[:\-]?\s*)?\d{6}\b.*$/i, '')
    .trim());
  const localParts = parts.filter((part) => (
    part && !hierarchyNames.includes(normalizeName(part)) && !/^\d/.test(part)
  ));
  const knownArea = localParts.map((part) => findPlace(district?.areas, part, false)).find(Boolean);
  if (knownArea) return knownArea.name;

  return localParts
    .map((part) => part.replace(/\s+Police\b.*$/i, '').trim())
    .filter((part) => part && !/^(?:near|opp\.?|police)\b/i.test(part) && !/\b(?:tal|taluka|tehsil|road|rd|street|lane|plot|campus|highway)\b/i.test(part))
    .at(-1) ?? '';
}

export function getMapUnitLocationDefaults({ project, regionName, districtName } = {}) {
  const state = cleanText(project?.state_name) || DEFAULT_STATE;
  const region = cleanText(regionName) || cleanText(project?.region_name);
  const district = cleanText(districtName) || cleanText(project?.district_name);
  const address = cleanText(project?.address);
  const areaName = [project?.area_name, project?.locality, project?.village_or_city, project?.village]
    .map(cleanText)
    .find(Boolean) ?? inferAddressArea(address, state, region, district);

  return {
    name: (cleanText(project?.title) || cleanText(project?.name)).slice(0, 150),
    address,
    stateName: state,
    regionName: region,
    districtName: district,
    areaName,
  };
}

function positiveNumber(value) {
  const number = typeof value === 'number' ? value : Number(String(value ?? '').replaceAll(',', ''));
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function calculateMapUnitPricing({ stateName, regionName, districtName, areaName, declaredAreaSqft } = {}) {
  const { state, region, district } = locationRates(stateName, regionName, districtName);
  const area = findPlace(district?.areas, areaName);
  const rates = [['area', area], ['district', district], ['region', region], ['state', state]];
  const [matchLevel, place] = rates.find(([, item]) => positiveNumber(item?.ratePerSqft)) ?? ['fallback', null];
  const ratePerSqft = positiveNumber(place?.ratePerSqft) ?? ratesConfig.fallbackRatePerSqft;
  const declaredArea = positiveNumber(declaredAreaSqft);
  const total = declaredArea == null ? null : Math.round(declaredArea * ratePerSqft);

  return {
    ratePerSqft,
    matchLevel,
    rateSourceLabel: place?.name || 'Maharashtra fallback',
    isFallback: matchLevel === 'state' || matchLevel === 'fallback',
    estimatedValue: Number.isFinite(total) ? total : null,
  };
}
