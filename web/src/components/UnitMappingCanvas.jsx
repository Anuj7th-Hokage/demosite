import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ChevronDown, Hand, Keyboard, LocateFixed, Pencil, Trash2, Undo2 } from 'lucide-react';
import { MIN_MAP_UNIT_CORNERS, validateMapUnitGeometry } from '../utils/mapUnitGeometry';
import { attachMaharashtraFrame, MAHARASHTRA_BOUNDS, MAHARASHTRA_CENTER } from '../utils/maharashtraMap';
import './UnitMappingCanvas.css';
const EMPTY_COORDINATES = [];
const BASEMAPS = {
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community',
  },
  streets: {
    label: 'Streets',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  },
};
const coordinateNumber = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const areaFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

function parseCoordinate(latitude, longitude) {
  const latText = String(latitude ?? '').trim();
  const lngText = String(longitude ?? '').trim();
  if (!coordinateNumber.test(latText) || !coordinateNumber.test(lngText)) return null;

  const lat = Number(latText);
  const lng = Number(lngText);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

function pointFromMap(map, location) {
  const { lat, lng } = map.wrapLatLng(location);
  return parseCoordinate(lat.toFixed(7), lng.toFixed(7));
}

function isSamePoint(point, candidate) {
  return point[0] === candidate[0] && point[1] === candidate[1];
}

function fitBoundary(map, coordinates, projectPoint, stateBounds) {
  map.invalidateSize({ animate: false, pan: false });
  if (coordinates.length > 1) {
    map.fitBounds(coordinates, { padding: [34, 34], maxZoom: 19, animate: false });
  } else if (coordinates.length || projectPoint) {
    map.setView(coordinates[0] ?? projectPoint, 16, { animate: false });
  } else if (stateBounds?.isValid?.()) {
    map.fitBounds(stateBounds, { padding: [24, 24], maxZoom: 8, animate: false });
  } else {
    map.setView(MAHARASHTRA_CENTER, 7, { animate: false });
  }
}

function BoundaryCoordinates({ coordinates, onChange }) {
  const latitudeRef = useRef(null);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [editIndex, setEditIndex] = useState(null);
  const [error, setError] = useState('');

  const clearFields = () => {
    setLatitude('');
    setLongitude('');
    setEditIndex(null);
    setError('');
  };

  useEffect(() => {
    if (editIndex !== null && editIndex >= coordinates.length) clearFields();
  }, [coordinates.length, editIndex]);

  const editCorner = (index) => {
    const [lat, lng] = coordinates[index];
    setLatitude(String(lat));
    setLongitude(String(lng));
    setEditIndex(index);
    setError('');
    latitudeRef.current?.focus();
  };

  const saveCorner = () => {
    const point = parseCoordinate(latitude, longitude);
    if (!point) {
      setError('Enter a latitude from −90 to 90 and a longitude from −180 to 180.');
      return;
    }
    if (coordinates.some((coordinate, index) => index !== editIndex && isSamePoint(coordinate, point))) {
      setError('This corner already exists. Enter a different point.');
      return;
    }

    onChange(editIndex === null
      ? [...coordinates, point]
      : coordinates.map((coordinate, index) => index === editIndex ? point : coordinate));
    clearFields();
    latitudeRef.current?.focus();
  };

  const handleEnter = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      saveCorner();
    }
  };

  return (
    <details className="unit-mapping-coordinates">
      <summary>
        <Keyboard size={16} aria-hidden="true" />
        {onChange ? 'Enter or edit coordinates' : 'View coordinates'}
        <ChevronDown className="unit-mapping-coordinate-chevron" size={15} aria-hidden="true" />
      </summary>
      {coordinates.length > 0 && (
        <ol className="unit-mapping-corner-list" aria-label="Boundary corners" role="list">
          {coordinates.map(([lat, lng], index) => (
            <li key={index}>
              <span className="unit-mapping-corner-index" aria-label={`Corner ${index + 1}`}>{index + 1}</span>
              <span>{lat.toFixed(7)}, {lng.toFixed(7)}</span>
              {onChange && (
                <button type="button" className="unit-mapping-tool" onClick={() => editCorner(index)} aria-label={`Edit corner ${index + 1}`} title={`Edit corner ${index + 1}`}>
                  <Pencil size={14} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
      {onChange && (
        <div className="unit-mapping-coordinate-entry">
          <label>
            Latitude
            <input ref={latitudeRef} type="text" inputMode="decimal" value={latitude} onChange={(event) => setLatitude(event.target.value)} onKeyDown={handleEnter} />
          </label>
          <label>
            Longitude
            <input type="text" inputMode="decimal" value={longitude} onChange={(event) => setLongitude(event.target.value)} onKeyDown={handleEnter} />
          </label>
          <div className="unit-mapping-entry-actions">
            <button type="button" className="unit-mapping-tool unit-mapping-coordinate-submit" onClick={saveCorner}>
              {editIndex === null ? 'Add corner' : `Update corner ${editIndex + 1}`}
            </button>
            {editIndex !== null && (
              <button type="button" className="unit-mapping-tool" onClick={clearFields}>Cancel</button>
            )}
          </div>
          {error && <p className="unit-mapping-error" role="alert">{error}</p>}
        </div>
      )}
    </details>
  );
}

export default function UnitMappingCanvas({ coordinates = EMPTY_COORDINATES, onChange, project, readOnly = false, emptyMessage = 'This unit has no saved boundary.' }) {
  const mapContainer = useRef(null);
  const boundaryLayer = useRef(null);
  const projectLayer = useRef(null);
  const frameRef = useRef(null);
  const stateBoundsRef = useRef(null);
  const coordinatesRef = useRef(coordinates);
  const projectFocusRef = useRef(null);
  const lastFocus = useRef(null);
  coordinatesRef.current = coordinates;
  const [map, setMap] = useState(null);
  const [basemap, setBasemap] = useState('satellite');
  const [tool, setTool] = useState('draw');
  const [unavailableBasemap, setUnavailableBasemap] = useState(null);
  const [history, setHistory] = useState([]);
  const helpId = useId();

  const editable = !readOnly && typeof onChange === 'function';
  const drawing = editable && tool === 'draw';
  const [projectLat, projectLng] = parseCoordinate(project?.latitude, project?.longitude) ?? [];
  const projectId = project?.id;
  projectFocusRef.current = projectLat === undefined ? null : [projectLat, projectLng];
  const geometry = useMemo(
    () => editable && coordinates.length >= MIN_MAP_UNIT_CORNERS ? validateMapUnitGeometry(coordinates) : null,
    [coordinates, editable]
  );
  const geometryError = geometry?.error;

  const updateBoundary = useCallback((nextCoordinates) => {
    setHistory((previous) => [...previous, coordinates]);
    onChange(nextCoordinates);
  }, [coordinates, onChange]);

  const undo = () => {
    const previous = history.at(-1);
    if (!previous) return;
    onChange(previous);
    setHistory((steps) => steps.slice(0, -1));
  };

  useEffect(() => {
    if (!mapContainer.current) return undefined;

    const instance = L.map(mapContainer.current, {
      center: MAHARASHTRA_CENTER,
      zoom: 7,
      minZoom: 5,
      maxZoom: 20,
      zoomSnap: 0.25,
      maxBounds: MAHARASHTRA_BOUNDS,
      maxBoundsViscosity: 1,
      scrollWheelZoom: false,
      doubleClickZoom: false,
    });
    const drawPane = instance.createPane('unitDraw');
    drawPane.style.zIndex = '470';
    projectLayer.current = L.layerGroup().addTo(instance);
    boundaryLayer.current = L.layerGroup().addTo(instance);
    frameRef.current = attachMaharashtraFrame(instance, {
      interactive: false,
      maskFill: '#0f172a',
      fit: false,
    });
    let cancelled = false;
    frameRef.current.ready.then((bounds) => {
      stateBoundsRef.current = bounds;
      if (!cancelled && bounds && !coordinatesRef.current.length && !projectFocusRef.current) {
        instance.invalidateSize({ animate: false });
        instance.fitBounds(bounds, { padding: [24, 24], maxZoom: 8, animate: false });
      }
    });
    const observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => instance.invalidateSize({ animate: false }))
      : null;
    observer?.observe(mapContainer.current);
    setMap(instance);

    return () => {
      cancelled = true;
      observer?.disconnect();
      frameRef.current?.remove();
      frameRef.current = null;
      instance.remove();
      projectLayer.current = null;
      boundaryLayer.current = null;
      lastFocus.current = null;
    };
  }, []);

  useEffect(() => {
    if (!map || !projectLayer.current) return;
    const projectPoint = projectLat === undefined ? null : [projectLat, projectLng];
    const focusKey = `${projectId ?? ''}:${projectLat ?? ''}:${projectLng ?? ''}`;
    if (lastFocus.current?.map === map && lastFocus.current.key === focusKey) return;

    const layer = projectLayer.current;
    layer.clearLayers();
    if (projectPoint) {
      L.circleMarker(projectPoint, {
        pane: 'unitDraw',
        radius: 6,
        color: '#255c99',
        fillColor: '#fff',
        fillOpacity: 1,
        weight: 2,
        interactive: false,
      }).addTo(layer);
    }

    lastFocus.current = { map, key: focusKey };
    fitBoundary(map, coordinates, projectPoint, stateBoundsRef.current);
  }, [coordinates, map, projectId, projectLat, projectLng]);

  useEffect(() => {
    if (!map) return undefined;

    const { url, attribution } = BASEMAPS[basemap];
    const tiles = L.tileLayer(url, { attribution, maxNativeZoom: 19, maxZoom: 20 });
    let batchHasError = false;
    const events = {
      loading: () => { batchHasError = false; },
      tileerror: () => { batchHasError = true; setUnavailableBasemap(basemap); },
      load: () => { setUnavailableBasemap(batchHasError ? basemap : null); },
    };
    tiles.on(events).addTo(map);
    frameRef.current?.setMaskFill(basemap === 'satellite' ? '#0f172a' : '#ffffff');

    return () => {
      tiles.off(events);
      tiles.remove();
    };
  }, [basemap, map]);

  useEffect(() => {
    if (!map || !drawing) return undefined;

    const addCorner = ({ latlng }) => {
      const point = pointFromMap(map, latlng);
      if (point && !coordinates.some((coordinate) => isSamePoint(coordinate, point))) {
        updateBoundary([...coordinates, point]);
      }
    };
    map.on('click', addCorner);
    return () => map.off('click', addCorner);
  }, [coordinates, drawing, map, updateBoundary]);

  useEffect(() => {
    if (!map || !boundaryLayer.current) return undefined;

    const layer = boundaryLayer.current;
    layer.clearLayers();
    if (!coordinates.length) return undefined;

    const lineStyle = {
      pane: 'unitDraw',
      className: geometryError ? 'unit-mapping-boundary unit-mapping-boundary-invalid' : 'unit-mapping-boundary',
      color: geometryError ? '#ae3b48' : '#087f73',
      weight: 3,
      interactive: false,
    };
    const shape = coordinates.length >= (readOnly ? 3 : MIN_MAP_UNIT_CORNERS)
      ? L.polygon(coordinates, { ...lineStyle, fillOpacity: 0.19 })
      : L.polyline(coordinates, { ...lineStyle, dashArray: '6 5' });
    shape.addTo(layer);

    coordinates.forEach((point, index) => {
      const marker = L.marker(point, {
        title: `Corner ${index + 1}`,
        pane: 'unitDraw',
        draggable: drawing,
        interactive: drawing,
        keyboard: false,
        icon: L.divIcon({
          className: 'unit-mapping-vertex',
          html: `<span>${index + 1}</span>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
      }).addTo(layer);

      if (drawing) {
        const movedPoints = (target) => {
          const moved = pointFromMap(map, target.getLatLng());
          return coordinates.map((coordinate, i) => i === index && moved ? moved : coordinate);
        };
        marker.on('drag', ({ target }) => shape.setLatLngs(movedPoints(target)));
        marker.on('dragend', ({ target }) => updateBoundary(movedPoints(target)));
      }
    });
    return () => layer.clearLayers();
  }, [coordinates, drawing, geometryError, map, readOnly, updateBoundary]);

  return (
    <div className="unit-mapping-canvas">
      <div className="unit-mapping-toolbar">
        <div className="unit-mapping-tool-group" role="group" aria-label="Base map">
          {Object.entries(BASEMAPS).map(([key, { label }]) => (
            <button key={key} type="button" className="unit-mapping-tool" aria-pressed={key === basemap} onClick={() => setBasemap(key)}>
              {label}
            </button>
          ))}
        </div>
        {editable && (
          <div className="unit-mapping-tool-group" role="group" aria-label="Map interaction mode">
            <button type="button" className="unit-mapping-tool" aria-pressed={drawing} onClick={() => setTool('draw')}>
              <Pencil size={15} aria-hidden="true" /> Draw
            </button>
            <button type="button" className="unit-mapping-tool" aria-pressed={!drawing} onClick={() => setTool('pan')}>
              <Hand size={15} aria-hidden="true" /> Pan
            </button>
          </div>
        )}
        <div className="unit-mapping-map-actions" role="group" aria-label="Map actions">
          <button type="button" className="unit-mapping-tool" disabled={!map} onClick={() => fitBoundary(map, coordinates, projectLat === undefined ? null : [projectLat, projectLng], stateBoundsRef.current)}>
            <LocateFixed size={15} aria-hidden="true" /> Fit map
          </button>
          {editable && (
            <>
              <button type="button" className="unit-mapping-tool" disabled={!history.length} onClick={undo} aria-label="Undo last boundary change">
                <Undo2 size={15} aria-hidden="true" /> Undo
              </button>
              <button type="button" className="unit-mapping-tool" disabled={!coordinates.length} onClick={() => updateBoundary([])} aria-label="Clear boundary">
                <Trash2 size={15} aria-hidden="true" /> Clear
              </button>
            </>
          )}
        </div>
      </div>
      <div className="unit-mapping-map-frame" data-drawing={drawing} data-basemap={basemap}>
        <div className="unit-mapping-map" role="region" aria-label="Unit boundary map" aria-describedby={helpId} ref={mapContainer} />
        {unavailableBasemap === basemap && <span className="unit-mapping-grid-label" role="status">Some map tiles unavailable</span>}
      </div>
      <div className="unit-mapping-map-info">
        <p id={helpId}>
          {editable
            ? drawing ? 'Click the map to add a corner. Drag numbered corners to adjust the boundary.' : 'Pan and zoom to position the map before drawing.'
            : coordinates.length > 0 ? 'Pan and zoom to inspect the saved boundary.' : emptyMessage}
        </p>
        <div className="unit-mapping-map-metrics" aria-live="polite">
          <span><strong>{coordinates.length}</strong> {coordinates.length === 1 ? 'corner' : 'corners'}</span>
          {geometry && !geometryError && (
            <>
              <span><strong>{areaFormat.format(geometry.area_sq_m)}</strong> m²</span>
              <span><strong>{areaFormat.format(geometry.area_sq_ft)}</strong> sq ft</span>
            </>
          )}
        </div>
      </div>
      {editable && coordinates.length < MIN_MAP_UNIT_CORNERS && (
        <p className="unit-mapping-minimum">A boundary needs at least {MIN_MAP_UNIT_CORNERS} corners.</p>
      )}
      {editable && geometryError && <p className="unit-mapping-error unit-mapping-geometry-error" role="status">{geometryError}</p>}
      {(editable || coordinates.length > 0) && <BoundaryCoordinates coordinates={coordinates} onChange={editable ? updateBoundary : undefined} />}
    </div>
  );
}
