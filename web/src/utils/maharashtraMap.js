import L from 'leaflet';

export const MAHARASHTRA_CENTER = [19.0, 76.0];
export const MAHARASHTRA_BOUNDS = L.latLngBounds([15.5, 72.5], [22.0, 81.0]);

const REGION_COLORS = {
  'TNK Region': '#ef4444',
  'NAG Region': '#3b82f6',
  'AN Region': '#10b981',
  'Pune Region': '#f59e0b',
  'Mumbai Region': '#14b8a6',
  'Konkan Region': '#06b6d4',
  'Marathwada Region': '#ec4899',
};

const DISTRICT_STYLE = {
  fillColor: '#6366f1',
  fillOpacity: 0.08,
  color: '#6366f1',
  weight: 1,
  opacity: 0.6,
  dashArray: '3, 3',
  className: 'maharashtra-district',
};

const BOUNDARY_STYLE = {
  color: '#3b82f6',
  weight: 3,
  fillOpacity: 0,
  dashArray: '10, 5',
  opacity: 0.9,
  interactive: false,
  className: 'maharashtra-boundary',
};

let geoPromise;

function loadJson(url) {
  return fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${url} (${response.status})`);
    return response.json();
  });
}

export function loadMaharashtraGeo() {
  if (!geoPromise) {
    geoPromise = Promise.all([
      loadJson('/dowloaded_geojson.json'),
      loadJson('/2011_Dist.json'),
      loadJson('/geojson_regions_data.geojson'),
    ]).then(([boundary, districts, regions]) => ({ boundary, districts, regions }))
      .catch((error) => {
        geoPromise = null;
        throw error;
      });
  }
  return geoPromise;
}

function outerRings(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') return geometry.coordinates[0] ? [geometry.coordinates[0]] : [];
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.map((polygon) => polygon[0]).filter(Boolean);
  }
  return [];
}

function inverseMask(boundary) {
  const feature = boundary?.features?.[0];
  const rings = outerRings(feature?.geometry);
  if (!rings.length) return null;

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [
        [[-180, -90], [180, -90], [180, 90], [-180, 90], [-180, -90]],
        ...rings,
      ],
    },
  };
}

function regionStyle(feature) {
  const regionName = feature?.properties?.REGION || 'Unknown';
  const color = REGION_COLORS[regionName] || '#64748b';
  const isMumbai = regionName === 'Mumbai Region';
  return {
    fillColor: color,
    fillOpacity: isMumbai ? 0.35 : 0.2,
    color,
    weight: isMumbai ? 2.5 : 1.5,
    opacity: isMumbai ? 1 : 0.8,
    className: 'region-boundary',
    lineCap: 'round',
    lineJoin: 'round',
  };
}

function regionHoverStyle(feature) {
  const regionName = feature?.properties?.REGION || 'Unknown';
  const isMumbai = regionName === 'Mumbai Region';
  return {
    ...regionStyle(feature),
    fillOpacity: isMumbai ? 0.5 : 0.32,
    weight: isMumbai ? 3.5 : 2.5,
    opacity: 1,
  };
}

function ensurePanes(map) {
  if (!map.getPane('maharashtraMask')) {
    const maskPane = map.createPane('maharashtraMask');
    maskPane.style.zIndex = '350';
    maskPane.style.pointerEvents = 'none';
  }
}

export function attachMaharashtraFrame(map, {
  interactive = true,
  maskFill = '#ffffff',
  showRegions = true,
  showDistricts = true,
  fit = false,
} = {}) {
  ensurePanes(map);
  const group = L.layerGroup().addTo(map);
  let cancelled = false;
  let maskLayer = null;
  let fill = maskFill;

  const ready = loadMaharashtraGeo().then((data) => {
    if (cancelled || !map.getContainer()?.isConnected) return null;

    const mask = inverseMask(data.boundary);
    if (mask) {
      maskLayer = L.geoJSON(mask, {
        interactive: false,
        pane: 'maharashtraMask',
        style: {
          fillColor: fill,
          fillOpacity: 1,
          color: 'transparent',
          weight: 0,
          fillRule: 'evenodd',
          className: 'maharashtra-mask',
        },
      }).addTo(group);
    }

    if (showRegions && data.regions?.features?.length) {
      L.geoJSON(data.regions, {
        interactive,
        style: regionStyle,
        onEachFeature(feature, layer) {
          if (!interactive) return;
          const regionName = feature?.properties?.REGION || 'Unknown Region';
          const districtName = feature?.properties?.DISTRICT || 'Unknown District';
          layer.bindTooltip(`${districtName} — ${regionName}`, {
            sticky: true,
            direction: 'center',
            className: 'region-tooltip',
          });
          layer.on('mouseover', () => layer.setStyle(regionHoverStyle(feature)));
          layer.on('mouseout', () => layer.setStyle(regionStyle(feature)));
        },
      }).addTo(group);
    }

    if (showDistricts && data.districts?.features?.length) {
      L.geoJSON(data.districts, {
        interactive,
        style: () => DISTRICT_STYLE,
        onEachFeature(feature, layer) {
          if (!interactive) return;
          const name = feature?.properties?.DISTRICT
            || feature?.properties?.district
            || feature?.properties?.NAME
            || 'District';
          layer.bindTooltip(name, {
            sticky: true,
            direction: 'center',
            className: 'district-tooltip',
          });
          layer.on('mouseover', () => layer.setStyle({
            ...DISTRICT_STYLE,
            fillOpacity: 0.2,
            weight: 2,
            opacity: 1,
            dashArray: null,
          }));
          layer.on('mouseout', () => layer.setStyle(DISTRICT_STYLE));
        },
      }).addTo(group);
    }

    if (data.boundary) {
      L.geoJSON(data.boundary, { interactive: false, style: BOUNDARY_STYLE }).addTo(group);
    }

    const bounds = L.geoJSON(data.boundary).getBounds();
    if (!bounds.isValid()) return null;

    map.setMaxBounds(bounds.pad(0.04));
    map.setMinZoom(5);
    if (fit) {
      map.invalidateSize({ animate: false });
      map.fitBounds(bounds, { padding: [20, 20], maxZoom: 8, animate: false });
    }
    return bounds;
  }).catch((error) => {
    console.warn('Maharashtra map frame skipped:', error);
    return null;
  });

  return {
    ready,
    setMaskFill(color) {
      fill = color;
      maskLayer?.setStyle({ fillColor: color, fillOpacity: 1, color: 'transparent', weight: 0 });
    },
    remove() {
      cancelled = true;
      group.remove();
    },
  };
}
