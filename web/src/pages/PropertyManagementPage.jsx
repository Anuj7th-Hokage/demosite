import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, MapPin, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { getRoleConfig } from '../config/rolePermissions';
import { readMapUnitCoordinates } from '../utils/mapUnitGeometry';
import {
  formatAreaDifference,
  formatMapUnitArea,
  formatMapUnitCenter,
  formatMapUnitSqft,
  getMapUnitAreas,
  MapUnitStatus,
  UnitMappingDetails,
  UnitMappingEditor,
} from '../components/UnitMappingWorkspace';
import './PropertyManagementPage.css';

function MapUnitRegister({ units, projectsById, getDistrictName, canCreate }) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const results = units.filter((unit) => [
    unit.name,
    unit.code,
    unit.address,
    unit.area_name,
    projectsById.get(Number(unit.project_id))?.title,
    getDistrictName(unit.district_id),
  ].some((value) => String(value ?? '').toLowerCase().includes(search)));

  return (
    <div className="map-unit-page">
      <header className="map-unit-heading">
        <div>
          <h1>Map units</h1>
          <p>Draw and manage parcel boundaries for projects in your region.</p>
        </div>
        {canCreate && (
          <Link to="?mapping=new" className="map-unit-action map-unit-action-primary">
            <Plus size={17} aria-hidden="true" /> Map Unit
          </Link>
        )}
      </header>

      <section className="map-unit-panel map-unit-register" aria-labelledby="registered-units-heading">
        <div className="map-unit-register-header">
          <h2 id="registered-units-heading">Mapped parcels <span>{units.length}</span></h2>
          <div className="map-unit-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search map units"
              placeholder="Search by unit, code, project, or area"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        {results.length ? (
          <div className="map-unit-table-scroll">
            <table className="map-unit-table">
              <thead>
                <tr>
                  <th scope="col">Unit</th>
                  <th scope="col">Project / District</th>
                  <th scope="col">Status</th>
                  <th scope="col">Mapped area</th>
                  <th scope="col">Center</th>
                </tr>
              </thead>
              <tbody>
                {results.map((unit) => {
                  const project = projectsById.get(Number(unit.project_id));
                  const corners = readMapUnitCoordinates(unit).length;
                  const areas = getMapUnitAreas(unit);
                  return (
                    <tr key={unit.id}>
                      <td>
                        <Link to={`?unit=${encodeURIComponent(unit.id)}`} className="map-unit-row-link" aria-label={`View mapping for ${unit.name}`}>
                          {unit.name} <ArrowUpRight size={14} aria-hidden="true" />
                        </Link>
                        <span className="map-unit-table-meta">{unit.code}</span>
                      </td>
                      <td>
                        <strong>{project?.title ?? '—'}</strong>
                        <span className="map-unit-table-meta">{getDistrictName(unit.district_id)}</span>
                      </td>
                      <td><MapUnitStatus unit={unit} /></td>
                      <td className="tabular-nums">
                        <strong>{formatMapUnitSqft(areas.mappedSqft)}</strong>
                        <span className="map-unit-table-meta">{formatMapUnitArea(areas.totalSqm)}</span>
                        {areas.declaredSqft != null && (
                          <span className="map-unit-table-meta">{formatAreaDifference(areas.difference)} vs declared</span>
                        )}
                      </td>
                      <td className="tabular-nums">
                        {formatMapUnitCenter(unit)}
                        <span className="map-unit-table-meta">{corners} {corners === 1 ? 'corner' : 'corners'}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="map-unit-empty">
            <MapPin size={21} aria-hidden="true" />
            <p>{search ? 'No map units match your search.' : 'No mapped parcels in your region.'}</p>
            {!search && !canCreate && <p>Choose a project in your region once one is available.</p>}
          </div>
        )}
      </section>
    </div>
  );
}

export default function PropertyManagementPage() {
  const { userRole } = useAuth();
  const {
    data,
    getDistrictName,
    getRegionName,
    getMapUnitProjects,
    getVisibleMapUnits,
    getEditableMapUnits,
    saveMapUnit,
    deleteMapUnit,
    showToast,
  } = useData();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  if (!getRoleConfig(userRole)?.mapUnits) return <Navigate to="/" replace />;

  const units = getVisibleMapUnits();
  const projects = getMapUnitProjects();
  const projectsById = new Map(projects.map((project) => [Number(project.id), project]));
  const unitId = searchParams.get('unit');
  const mode = searchParams.get('mapping');
  const unit = units.find((item) => String(item.id) === unitId);
  const canEdit = unit && getEditableMapUnits().some((item) => item.id === unit.id);

  const handleSave = (values) => {
    const editing = mode === 'edit';
    const result = saveMapUnit(values, editing ? unit.id : null);
    if (result.ok) {
      showToast(editing ? 'Map unit updated.' : 'Map unit saved.');
      navigate(`?unit=${encodeURIComponent(result.unit.id)}`, { replace: true });
    }
    return result;
  };

  const handleDelete = () => {
    if (!canEdit || !window.confirm(`Delete the map unit “${unit.name}”?`)) return;
    const result = deleteMapUnit(unit.id);
    if (!result.ok) {
      showToast(result.error, 'error');
      return;
    }
    showToast('Map unit deleted.', 'info');
    navigate('.', { replace: true });
  };

  if (mode === 'new' || (mode === 'edit' && canEdit)) {
    return (
      <UnitMappingEditor
        key={mode === 'new' ? 'new' : unit.id}
        unit={mode === 'edit' ? unit : undefined}
        projects={projects}
        districts={data.districts ?? []}
        getRegionName={getRegionName}
        onSave={handleSave}
      />
    );
  }

  if (unitId && !unit) {
    return (
      <div className="map-unit-page">
        <Link to="." className="map-unit-back"><ArrowLeft size={16} aria-hidden="true" /> Map units</Link>
        <section className="map-unit-panel map-unit-empty">
          <h1>Map unit unavailable</h1>
          <p>This parcel is outside your current project scope or has been removed.</p>
        </section>
      </div>
    );
  }

  if (unit) {
    if (mode === 'edit' && !canEdit) {
      return <Navigate to={`?unit=${encodeURIComponent(unit.id)}`} replace />;
    }
    const project = projectsById.get(Number(unit.project_id));
    return (
      <UnitMappingDetails
        key={unit.id}
        unit={unit}
        project={project}
        regionName={getRegionName(project?.region_id)}
        districtName={getDistrictName(unit.district_id)}
        onDelete={canEdit ? handleDelete : undefined}
      />
    );
  }

  return <MapUnitRegister units={units} projectsById={projectsById} getDistrictName={getDistrictName} canCreate={projects.length > 0} />;
}
