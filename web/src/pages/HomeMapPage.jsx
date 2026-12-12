import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, MapPinned, Layers, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import StatusBadge from '../components/StatusBadge';
import { getRoleConfig } from '../config/rolePermissions';
import { readMapUnitCoordinates } from '../utils/mapUnitGeometry';
import { attachMaharashtraFrame, MAHARASHTRA_BOUNDS, MAHARASHTRA_CENTER } from '../utils/maharashtraMap';

const BASEMAPS = {
  streets: {
    label: 'Streets',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    mask: '#ffffff',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    mask: '#0f172a',
  },
};

function createMarkerIcon(status, selected) {
  const fill = status === 'COMPLETED' ? '#059669' : '#1E40AF';
  const ring = selected ? '#F59E0B' : '#FFFFFF';
  const size = selected ? 20 : 15;
  return L.divIcon({
    className: 'msphc-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:3px solid ${ring};box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export default function HomeMapPage() {
  const { userRole, currentUser } = useAuth();
  const { data, getVisibleProjects, getVisibleMapUnits, getRegionName, getDistrictName } = useData();
  const navigate = useNavigate();

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const markerByIdRef = useRef({});
  const frameRef = useRef(null);
  const selectedIdRef = useRef(null);

  const [regionFilter, setRegionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(null);
  const [basemap, setBasemap] = useState('streets');
  selectedIdRef.current = selectedId;

  const visibleProjects = getVisibleProjects(userRole, currentUser);
  const canUseMapping = Boolean(getRoleConfig(userRole)?.mapUnits);

  const visibleRegionIds = useMemo(() => {
    const ids = new Set(visibleProjects.map((p) => Number(p.region_id)));
    return data.regions.filter((r) => ids.has(Number(r.id)));
  }, [visibleProjects, data.regions]);

  const filteredProjects = useMemo(() => {
    return visibleProjects.filter((p) => {
      if (regionFilter !== 'ALL' && Number(p.region_id) !== Number(regionFilter)) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      return true;
    });
  }, [visibleProjects, regionFilter, statusFilter]);

  const visibleMapUnits = useMemo(() => {
    const pids = new Set(filteredProjects.map((p) => Number(p.id)));
    return getVisibleMapUnits().filter((u) => pids.has(Number(u.project_id)));
  }, [filteredProjects, getVisibleMapUnits]);

  // Initialize Leaflet map once, locked to Maharashtra
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: MAHARASHTRA_CENTER,
      zoom: 7,
      minZoom: 5,
      maxZoom: 18,
      zoomSnap: 0.25,
      maxBounds: MAHARASHTRA_BOUNDS,
      maxBoundsViscosity: 1,
      zoomControl: true,
    });
    const dataPane = map.createPane('projectData');
    dataPane.style.zIndex = '470';

    let stateBounds = null;
    let userAdjusted = false;
    const refitState = () => {
      if (!stateBounds || userAdjusted || selectedIdRef.current || !map.getContainer()?.isConnected) return;
      map.invalidateSize({ animate: false });
      map.fitBounds(stateBounds, { padding: [28, 28], maxZoom: 8, animate: false });
    };
    map.on('dragstart', () => { userAdjusted = true; });
    map.on('zoomstart', (event) => {
      if (event.originalEvent) userAdjusted = true;
    });

    layerGroupRef.current = L.layerGroup().addTo(map);
    frameRef.current = attachMaharashtraFrame(map, {
      interactive: true,
      maskFill: BASEMAPS.streets.mask,
      fit: false,
    });
    frameRef.current.ready.then((bounds) => {
      stateBounds = bounds;
      refitState();
    });
    mapRef.current = map;

    const observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => refitState())
      : null;
    observer?.observe(mapContainerRef.current);

    return () => {
      observer?.disconnect();
      frameRef.current?.remove();
      frameRef.current = null;
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;

    const spec = BASEMAPS[basemap];
    const tiles = [
      L.tileLayer(spec.url, { attribution: spec.attribution, maxZoom: 19 }),
    ];
    if (spec.labels) {
      tiles.push(L.tileLayer(spec.labels, { maxZoom: 19, opacity: 0.9 }));
    }
    tiles.forEach((layer) => layer.addTo(map));
    frameRef.current?.setMaskFill(spec.mask);

    return () => {
      tiles.forEach((layer) => layer.remove());
    };
  }, [basemap]);

  // Re-render markers & map unit polygons when filteredProjects change
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    markerByIdRef.current = {};

    // Draw map units polygons first
    visibleMapUnits.forEach((unit) => {
      const coordinates = readMapUnitCoordinates(unit);
      if (coordinates.length >= 3) {
        const poly = L.polygon(coordinates, {
          pane: 'projectData',
          color: '#1E3A5F',
          weight: 2,
          fillColor: '#3B82F6',
          fillOpacity: 0.22,
        }).addTo(layerGroup);
        const label = document.createElement('span');
        label.textContent = `${unit.name} (${unit.code})`;
        poly.bindTooltip(label, { sticky: true });
      }
    });

    // Draw project markers
    filteredProjects.forEach((p) => {
      const lat = Number(p.latitude);
      const lng = Number(p.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;

      const marker = L.marker([lat, lng], {
        icon: createMarkerIcon(p.status, Number(selectedId) === Number(p.id)),
      }).addTo(layerGroup);

      const popupHtml = `
        <div style="min-width:210px;font-family:Inter,sans-serif;">
          <div style="font-size:11px;color:#64748b;font-family:monospace;">${p.code}</div>
          <div style="font-size:13px;font-weight:600;color:#0f172a;margin:2px 0 4px;">${p.title}</div>
          <div style="font-size:12px;color:#334155;">Region: <strong>${getRegionName(p.region_id)}</strong> · ${getDistrictName(p.district_id)}</div>
          <div style="font-size:12px;color:#334155;margin-top:2px;">Status: <strong>${p.status}</strong> (${p.progress_pct}%)</div>
          <div style="font-size:11px;color:#64748b;margin-top:4px;">${lat.toFixed(4)}, ${lng.toFixed(4)}</div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.on('click', () => setSelectedId(p.id));
      markerByIdRef.current[p.id] = marker;
    });
  }, [filteredProjects, visibleMapUnits, selectedId, getRegionName, getDistrictName]);

  const handleFocusProject = (project) => {
    setSelectedId(project.id);
    const map = mapRef.current;
    const marker = markerByIdRef.current[project.id];
    if (map && project.latitude && project.longitude) {
      const lat = Number(project.latitude);
      const lng = Number(project.longitude);
      if (MAHARASHTRA_BOUNDS.contains([lat, lng])) {
        map.setView([lat, lng], 12, { animate: true });
      }
      if (marker) marker.openPopup();
    }
  };

  const showMaharashtra = () => {
    const map = mapRef.current;
    frameRef.current?.ready.then((bounds) => {
      if (!map || !bounds) return;
      map.fitBounds(bounds, { padding: [20, 20], maxZoom: 8, animate: true });
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Home — Project GIS Map</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {canUseMapping
              ? 'Maharashtra map of visible MSPHC projects and mapped plots.'
              : 'Maharashtra map of visible MSPHC construction projects.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canUseMapping && (
            <Link to="/property-management" className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-[#08776c] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#06675d]">
              <MapPinned size={15} aria-hidden="true" /> Map units
            </Link>
          )}
          {visibleRegionIds.length > 1 && (
            <select
              aria-label="Filter by region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700"
            >
              <option value="ALL">All Regions ({visibleProjects.length})</option>
              {visibleRegionIds.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="ONGOING">Ongoing</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5" role="group" aria-label="Base map">
            {Object.entries(BASEMAPS).map(([key, spec]) => (
              <button
                key={key}
                type="button"
                aria-pressed={basemap === key}
                onClick={() => setBasemap(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded ${basemap === key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {spec.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="home-gis-layout">
        <div className="home-gis-map">
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1E40AF]" />
                Ongoing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                Completed
              </span>
              {canUseMapping && (
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />
                  {visibleMapUnits.length} Mapped Unit{visibleMapUnits.length === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <button type="button" onClick={showMaharashtra} className="text-[11px] font-semibold text-blue-700 hover:text-blue-900">
              Fit Maharashtra
            </button>
          </div>
          <div ref={mapContainerRef} className="home-gis-canvas" />
        </div>

        <div className="home-gis-list">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">
              Visible Sites ({filteredProjects.length})
            </span>
            <MapPin className="w-4 h-4 text-slate-400" />
          </div>

          <div className="home-gis-list-body divide-y divide-slate-100">
            {filteredProjects.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No projects match the current filter.
              </div>
            ) : (
              filteredProjects.map((project) => {
                const isSelected = Number(selectedId) === Number(project.id);
                return (
                  <div
                    key={project.id}
                    onClick={() => handleFocusProject(project)}
                    className={`p-3.5 cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-slate-500">{project.code}</div>
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {project.title}
                        </div>
                      </div>
                      <StatusBadge value={project.status} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                      <span>{getRegionName(project.region_id)} Region</span>
                      <span className="font-medium tabular-nums">{project.progress_pct}%</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {Number(project.latitude).toFixed(4)}, {Number(project.longitude).toFixed(4)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/projects/${project.id}`);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
                      >
                        Details
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
