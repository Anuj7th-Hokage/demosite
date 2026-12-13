import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, MapPinned, Layers, ExternalLink, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import StatusBadge from '../components/StatusBadge';
import ProjectMapDetailsPanel from '../components/ProjectMapDetailsPanel';
import { getRoleConfig } from '../config/rolePermissions';
import { readMapUnitCoordinates } from '../utils/mapUnitGeometry';
import { attachMaharashtraFrame, MAHARASHTRA_BOUNDS, MAHARASHTRA_CENTER } from '../utils/maharashtraMap';
import { formatLakhsAsCrore } from '../utils/money';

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
    mask: '#ffffff',
  },
};

/**
 * Site selection framing: about ±500m around the point so the site is clear
 * with neighborhood context — not street-tight, not city-wide.
 */
const SITE_CONTEXT_DEG = 0.0045;
const SITE_FOCUS_MAX_ZOOM = 15;
const SITE_FOCUS_DURATION = 0.85;

function flyToSite(map, lat, lng) {
  if (!map) return false;
  const nextLat = Number(lat);
  const nextLng = Number(lng);
  if (Number.isNaN(nextLat) || Number.isNaN(nextLng)) return false;
  if (!MAHARASHTRA_BOUNDS.contains([nextLat, nextLng])) return false;

  // Cancel any in-flight pan/zoom so the new focus feels crisp.
  if (typeof map.stop === 'function') map.stop();

  const frame = L.latLngBounds(
    [nextLat - SITE_CONTEXT_DEG, nextLng - SITE_CONTEXT_DEG],
    [nextLat + SITE_CONTEXT_DEG, nextLng + SITE_CONTEXT_DEG]
  );

  map.flyToBounds(frame, {
    padding: [56, 56],
    maxZoom: SITE_FOCUS_MAX_ZOOM,
    animate: true,
    duration: SITE_FOCUS_DURATION,
    easeLinearity: 0.2,
  });
  return true;
}

function resolveSiteCoordinates(project, visits = []) {
  const latestVisit = visits[0];
  const visitLat = Number(latestVisit?.latitude);
  const visitLng = Number(latestVisit?.longitude);
  if (!Number.isNaN(visitLat) && !Number.isNaN(visitLng)) {
    return { lat: visitLat, lng: visitLng, fromVisit: true };
  }
  const lat = Number(project?.latitude);
  const lng = Number(project?.longitude);
  if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
    return { lat, lng, fromVisit: false };
  }
  return null;
}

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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatVisitDate(value) {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  return value;
}

export default function HomeMapPage() {
  const { userRole, currentUser } = useAuth();
  const {
    data,
    getVisibleProjects,
    getVisibleMapUnits,
    getRegionName,
    getDistrictName,
    getBudgetHead,
    getContractorName,
    getPmcName,
    getBuildingTypeName,
  } = useData();
  const navigate = useNavigate();

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const markerByIdRef = useRef({});
  const frameRef = useRef(null);
  const selectedIdRef = useRef(null);
  const focusHandlersRef = useRef({});

  const [regionFilter, setRegionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [basemap, setBasemap] = useState('satellite');
  selectedIdRef.current = selectedId;

  const visibleProjects = getVisibleProjects(userRole, currentUser);
  const canUseMapping = Boolean(getRoleConfig(userRole)?.mapUnits);

  const visitsByProject = useMemo(() => {
    const map = new Map();
    (data.site_visits || []).forEach((visit) => {
      const pid = Number(visit.project_id);
      if (!map.has(pid)) map.set(pid, []);
      map.get(pid).push(visit);
    });
    map.forEach((list) => {
      list.sort((a, b) => String(b.visit_date || '').localeCompare(String(a.visit_date || '')));
    });
    return map;
  }, [data.site_visits]);

  const imagesByProject = useMemo(() => {
    const map = new Map();
    (data.project_images || []).forEach((img) => {
      const pid = Number(img.project_id);
      if (!map.has(pid)) map.set(pid, []);
      map.get(pid).push(img);
    });
    return map;
  }, [data.project_images]);

  const extensionsByProject = useMemo(() => {
    const map = new Map();
    (data.project_extensions || []).forEach((ext) => {
      const pid = Number(ext.project_id);
      if (!map.has(pid)) map.set(pid, []);
      map.get(pid).push(ext);
    });
    return map;
  }, [data.project_extensions]);

  const specsByProject = useMemo(() => {
    const map = new Map();
    (data.building_specs || []).forEach((spec) => {
      const pid = Number(spec.project_id);
      if (!map.has(pid)) map.set(pid, []);
      map.get(pid).push(spec);
    });
    return map;
  }, [data.building_specs]);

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

  const selectedProject = useMemo(
    () => filteredProjects.find((p) => Number(p.id) === Number(selectedId)) || null,
    [filteredProjects, selectedId]
  );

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
      maskFill: BASEMAPS.satellite.mask,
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

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    markerByIdRef.current = {};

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

    filteredProjects.forEach((p) => {
      const lat = Number(p.latitude);
      const lng = Number(p.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;

      const visits = visitsByProject.get(Number(p.id)) || [];
      const latestVisit = visits[0];
      const bh = getBudgetHead(p.budget_head_id);
      const contractor = getContractorName(p.contractor_id);

      const marker = L.marker([lat, lng], {
        icon: createMarkerIcon(p.status, Number(selectedId) === Number(p.id)),
      }).addTo(layerGroup);

      const popupHtml = `
        <div style="min-width:260px;max-width:300px;font-family:system-ui,sans-serif;">
          <div style="font-size:11px;color:#64748b;font-family:ui-monospace,monospace;">${escapeHtml(p.code)}</div>
          <div style="font-size:14px;font-weight:650;color:#0f172a;margin:2px 0 6px;line-height:1.3;">${escapeHtml(p.title)}</div>
          <div style="display:grid;gap:3px;font-size:12px;color:#334155;">
            <div><span style="color:#64748b;">Region</span> · <strong>${escapeHtml(getRegionName(p.region_id))}</strong> / ${escapeHtml(getDistrictName(p.district_id))}</div>
            <div><span style="color:#64748b;">Status</span> · <strong>${escapeHtml(p.status)}</strong> (${Number(p.progress_pct || 0)}%)</div>
            <div><span style="color:#64748b;">Budget</span> · ${escapeHtml(bh?.name || '—')}</div>
            <div><span style="color:#64748b;">Contractor</span> · ${escapeHtml(contractor || '—')}</div>
            <div><span style="color:#64748b;">Sanctioned</span> · ${formatLakhsAsCrore(p.sanctioned_cost_lakhs)} · Exp ${formatLakhsAsCrore(p.expenditure_lakhs)}</div>
            ${
              latestVisit
                ? `<div style="margin-top:4px;padding-top:6px;border-top:1px solid #e2e8f0;">
                    <div style="color:#7c3aed;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.03em;">Latest Site Visit</div>
                    <div style="margin-top:2px;"><strong>${escapeHtml(formatVisitDate(latestVisit.visit_date))}</strong> · ${escapeHtml(latestVisit.stage || 'Visit')}</div>
                    <div style="color:#64748b;">By ${escapeHtml(latestVisit.visited_by_name || '—')} · Progress ${Number(latestVisit.progress_pct || 0)}%</div>
                  </div>`
                : `<div style="margin-top:4px;padding-top:6px;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:11px;">No site visit recorded</div>`
            }
          </div>
          <div style="margin-top:8px;font-size:11px;color:#64748b;">Map zooms to this site · open details for full information</div>
        </div>
      `;
      marker.bindPopup(popupHtml, { maxWidth: 320, className: 'msphc-map-popup' });
      marker.on('click', () => {
        focusHandlersRef.current.handleFocusProject?.(p, true);
      });
      markerByIdRef.current[p.id] = marker;
    });
  }, [
    filteredProjects,
    visibleMapUnits,
    selectedId,
    visitsByProject,
    getRegionName,
    getDistrictName,
    getBudgetHead,
    getContractorName,
  ]);

  const zoomToProjectSite = (project, visits = []) => {
    const map = mapRef.current;
    if (!map || !project) return;

    const unit = visibleMapUnits.find((item) => Number(item.project_id) === Number(project.id));
    const unitCoords = unit ? readMapUnitCoordinates(unit) : [];
    if (unitCoords.length >= 3) {
      const bounds = L.latLngBounds(unitCoords);
      if (bounds.isValid()) {
        if (typeof map.stop === 'function') map.stop();
        // Fit the mapped unit with balanced padding; cap zoom so tiny units are not over-tight.
        map.flyToBounds(bounds.pad(0.35), {
          padding: [64, 64],
          maxZoom: SITE_FOCUS_MAX_ZOOM,
          animate: true,
          duration: SITE_FOCUS_DURATION,
          easeLinearity: 0.2,
        });
        return;
      }
    }

    const coords = resolveSiteCoordinates(project, visits);
    if (!coords) return;
    flyToSite(map, coords.lat, coords.lng);
  };

  const handleFocusProject = (project, openDetails = false) => {
    if (!project) return;
    setSelectedId(project.id);

    const visits = visitsByProject.get(Number(project.id)) || [];
    zoomToProjectSite(project, visits);

    const marker = markerByIdRef.current[project.id];
    if (marker) {
      // Open popup near the end of the fly so the selected site is readable.
      window.setTimeout(() => {
        if (markerByIdRef.current[project.id]) marker.openPopup();
      }, Math.round(SITE_FOCUS_DURATION * 700));
    }

    // Open details after zoom so the site and surroundings are visible first.
    if (openDetails) {
      window.setTimeout(() => {
        setDetailsOpen(true);
      }, Math.round(SITE_FOCUS_DURATION * 1000));
    }
  };

  const handleFocusVisit = (visit) => {
    const map = mapRef.current;
    if (!map || !visit) return;

    const lat = Number(visit.latitude);
    const lng = Number(visit.longitude);
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && flyToSite(map, lat, lng)) {
      setDetailsOpen(false);
      return;
    }

    if (selectedProject) {
      zoomToProjectSite(selectedProject, visitsByProject.get(Number(selectedProject.id)) || []);
      setDetailsOpen(false);
    }
  };

  focusHandlersRef.current = { handleFocusProject, handleFocusVisit };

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
            Click a site on the map to zoom into that location and open full project and visit details.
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
                const visits = visitsByProject.get(Number(project.id)) || [];
                const latestVisit = visits[0];
                return (
                  <div
                    key={project.id}
                    onClick={() => handleFocusProject(project, false)}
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
                    {latestVisit ? (
                      <div className="mt-2 rounded-md border border-violet-100 bg-violet-50/70 px-2.5 py-1.5 text-[11px] text-violet-900">
                        <div className="font-semibold">
                          Site visit · {formatVisitDate(latestVisit.visit_date)}
                        </div>
                        <div className="mt-0.5 text-violet-800/90 truncate">
                          {latestVisit.stage || 'Visit'} · {latestVisit.visited_by_name || '—'}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 text-[11px] text-slate-400">No site visit yet</div>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {Number(project.latitude).toFixed(4)}, {Number(project.longitude).toFixed(4)}
                      </span>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleFocusProject(project, true);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:text-violet-900"
                        >
                          <Eye className="w-3 h-3" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/projects/${project.id}`);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
                        >
                          Open
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <ProjectMapDetailsPanel
        open={detailsOpen && Boolean(selectedProject)}
        project={selectedProject}
        onClose={() => setDetailsOpen(false)}
        onFocusVisit={handleFocusVisit}
        regionName={selectedProject ? getRegionName(selectedProject.region_id) : ''}
        districtName={selectedProject ? getDistrictName(selectedProject.district_id) : ''}
        budgetHead={selectedProject ? getBudgetHead(selectedProject.budget_head_id) : null}
        contractorName={selectedProject ? getContractorName(selectedProject.contractor_id) : ''}
        pmcName={selectedProject ? getPmcName(selectedProject.pmc_id) : ''}
        buildingTypeName={
          selectedProject ? getBuildingTypeName(selectedProject.building_type_id) : ''
        }
        siteVisits={
          selectedProject ? visitsByProject.get(Number(selectedProject.id)) || [] : []
        }
        images={selectedProject ? imagesByProject.get(Number(selectedProject.id)) || [] : []}
        extensions={
          selectedProject ? extensionsByProject.get(Number(selectedProject.id)) || [] : []
        }
        specs={selectedProject ? specsByProject.get(Number(selectedProject.id)) || [] : []}
      />
    </div>
  );
}
