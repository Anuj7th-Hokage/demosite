import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Pencil, Save, Trash2 } from 'lucide-react';
import StatusBadge from './StatusBadge';
import UnitMappingCanvas from './UnitMappingCanvas';
import { readMapUnitCoordinates, SQ_METERS_PER_SQ_FOOT } from '../utils/mapUnitGeometry';
import { calculateMapUnitPricing, getMapUnitLocationDefaults } from '../utils/mapUnitPricing';
import { calculateMapUnitAreaDifference, measureMapUnitGeometry, normalizeMapUnitPoliceDeptName } from '../utils/mapUnits';
import { formatRupeesAsCrore } from '../utils/money';

const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const currencyFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const differenceFormat = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });

const landTextFields = [
  ['landmark', 'Landmark'],
  ['residential_quarters', 'Residential quarters'],
  ['police_headquarters', 'Police headquarters'],
  ['police_stations', 'Police stations'],
  ['other_units', 'Other units'],
];
const surveyFields = [
  ['survey_number', 'Survey number'],
  ['village_or_city', 'Village or city'],
  ['taluka', 'Taluka'],
  ['land_type', 'Land type'],
  ['ownership_status', 'Ownership status'],
];
const policeOptions = ['Yes', 'No', 'NA'];
const statuses = ['Active', 'Inactive'];

function isActive(unit) {
  return [true, 1, '1', 'true'].includes(unit.active);
}

export function MapUnitStatus({ unit }) {
  return isActive(unit) ? <StatusBadge value="ACTIVE" label="Active" /> : <StatusBadge value="INACTIVE" label="Inactive" />;
}

function finiteValue(value) {
  if (value == null || String(value).trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function formatMapUnitCenter(unit) {
  const lat = finiteValue(unit.center_lat);
  const lng = finiteValue(unit.center_lng);
  return lat === null || lng === null ? '—' : `${lat.toFixed(7)}, ${lng.toFixed(7)}`;
}

function formatMeasure(value, unit) {
  const number = finiteValue(value);
  return number === null ? '—' : `${numberFormat.format(number)} ${unit}`;
}

function formatMoney(value) {
  const number = finiteValue(value);
  return number === null ? '—' : formatRupeesAsCrore(number);
}

function formatRate(rate) {
  return rate > 0 ? `${currencyFormat.format(rate)} / sq ft` : '—';
}

function estimateMappedValue(mappedSqft, rate) {
  const value = mappedSqft > 0 && rate > 0 ? Math.round(mappedSqft * rate) : null;
  return Number.isFinite(value) ? value : null;
}

export function getMapUnitAreas(unit) {
  const systemSqm = finiteValue(unit.area_sq_m);
  const systemSqft = finiteValue(unit.area_sq_ft) ?? (systemSqm === null ? null : Number((systemSqm / SQ_METERS_PER_SQ_FOOT).toFixed(2)));
  const mappedSqft = finiteValue(unit.mapped_area_sqft) ?? systemSqft;
  const totalSqm = finiteValue(unit.total_area_meter) ?? systemSqm;
  const declaredSqft = finiteValue(unit.declared_area_sqft);
  const differencePercent = calculateMapUnitAreaDifference(mappedSqft, declaredSqft);
  const difference = differencePercent == null ? null : differencePercent / 100;

  return { systemSqm, systemSqft, mappedSqft, totalSqm, declaredSqft, difference };
}

export function formatMapUnitArea(squareMeters) {
  return formatMeasure(squareMeters, 'm²');
}

export function formatMapUnitSqft(squareFeet) {
  return formatMeasure(squareFeet, 'sq ft');
}

export function formatAreaDifference(difference) {
  return difference == null ? '—' : differenceFormat.format(difference);
}

function MapUnitsBackLink() {
  return <Link className="map-unit-back" to="."><ArrowLeft size={16} aria-hidden="true" /> Map units</Link>;
}

function getProjectDistricts(project, districts) {
  if (!project) return [];
  return districts.filter((district) => Number(district.region_id) === Number(project.region_id));
}

function preferredDistrict(project, districts, districtId) {
  const localDistricts = getProjectDistricts(project, districts);
  const preferred = localDistricts.find((district) => Number(district.id) === Number(districtId)) ?? localDistricts[0];
  return preferred ? String(preferred.id) : '';
}

function locationFor(project, districtId, districts, getRegionName) {
  return getMapUnitLocationDefaults({
    project,
    regionName: project ? getRegionName(project.region_id) : '',
    districtName: districts.find((district) => String(district.id) === districtId)?.name ?? '',
  });
}

function initialForm(unit, projects, districts, getRegionName) {
  const project = unit
    ? projects.find((item) => Number(item.id) === Number(unit.project_id))
    : projects.length === 1 ? projects[0] : null;
  const districtId = preferredDistrict(project, districts, unit?.district_id ?? project?.district_id);
  const location = locationFor(project, districtId, districts, getRegionName);
  const textFields = Object.fromEntries([...landTextFields, ...surveyFields].map(([field]) => [field, unit?.[field] ?? '']));

  return {
    ...textFields,
    project_id: project ? String(project.id) : '',
    district_id: districtId,
    coordinates: readMapUnitCoordinates(unit),
    name: unit?.name ?? location.name,
    code: unit?.code ?? '',
    address: unit?.address ?? location.address,
    area_name: unit?.area_name ?? (unit?.village_or_city || location.areaName),
    declared_area_sqft: unit?.declared_area_sqft ?? '',
    mapped_area_sqft: unit?.mapped_area_sqft ?? '',
    total_area_meter: unit?.total_area_meter ?? '',
    in_police_dept_name_as_per_712: normalizeMapUnitPoliceDeptName(unit?.in_police_dept_name_as_per_712),
    land_issue: unit?.land_issue ?? '',
    remarks: unit?.remarks ?? unit?.remark ?? '',
    active: unit ? isActive(unit) : true,
  };
}

function UnitField({ label, value, onChange, required, maxLength, type = 'text', min, calculated }) {
  return (
    <label className="map-unit-field">
      <span className="map-unit-field-heading">
        {label}
        {calculated != null && <small>Calculated <strong>{numberFormat.format(calculated)}</strong></small>}
      </span>
      <input
        type={type}
        step={type === 'number' ? 'any' : undefined}
        min={min}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        maxLength={maxLength}
        placeholder={calculated != null ? String(calculated) : undefined}
      />
    </label>
  );
}

function UnitTextarea({ label, value, onChange }) {
  return (
    <label className="map-unit-field">
      {label}
      <textarea value={value} rows={2} readOnly={!onChange} onChange={onChange && ((event) => onChange(event.target.value))} />
    </label>
  );
}

function UnitSelect({ label, options, value, onChange, optional }) {
  return (
    <label className="map-unit-field">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {optional && <option value="">Select an option</option>}
        {options.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
      </select>
    </label>
  );
}

function DetailRows({ entries, className = 'map-unit-details' }) {
  const visible = entries.filter(([, value]) => value != null && String(value).trim());
  return (
    <dl className={className}>
      {visible.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

function BoundarySummary({ geometry, location, areaName }) {
  const pricing = calculateMapUnitPricing({ ...location, areaName });
  const mappedValue = estimateMappedValue(geometry.area_sq_ft, pricing.ratePerSqft);
  return <DetailRows className="map-unit-calculation map-unit-boundary-summary" entries={[
    ['Mapped area', formatMapUnitSqft(geometry.area_sq_ft)],
    ['Total area', formatMapUnitArea(geometry.area_sq_m)],
    ['Market rate', formatRate(pricing.ratePerSqft)],
    ['Estimated value (mapped area)', mappedValue == null ? null : formatMoney(mappedValue)],
  ]} />;
}

function UnitFormFields({ form, changeField, geometry, location }) {
  const areas = getMapUnitAreas({ ...form, ...geometry });
  const pricing = calculateMapUnitPricing({
    ...location,
    areaName: form.area_name,
    declaredAreaSqft: form.declared_area_sqft,
  });
  const points = geometry?.coordinates ?? form.coordinates;

  return (
    <>
      <div className="map-unit-fields">
        <div className="map-unit-field-pair">
          <UnitField label="Unit name" value={form.name} onChange={changeField('name')} required maxLength={150} />
          <UnitField label="Unit code" value={form.code} onChange={changeField('code')} required maxLength={20} />
        </div>
        <UnitTextarea label="Address" value={form.address} onChange={changeField('address')} />
        <UnitField label="Area / locality" value={form.area_name} onChange={changeField('area_name')} />
        <details className="map-unit-form-disclosure">
          <summary>Mapped coordinates</summary>
          <div className="map-unit-field-pair">
            <UnitTextarea label="Latitudes" value={points.map(([lat]) => lat.toFixed(7)).join(', ')} />
            <UnitTextarea label="Longitudes" value={points.map(([, lng]) => lng.toFixed(7)).join(', ')} />
          </div>
          <p>Center {formatMapUnitCenter(geometry ?? {})}</p>
        </details>
      </div>

      <div className="map-unit-form-section">
        <h3>Area and valuation</h3>
        <div className="map-unit-fields">
          <UnitField label="Declared area (sq ft)" type="number" min="0" value={form.declared_area_sqft} onChange={changeField('declared_area_sqft')} />
          <UnitField label="Total mapped area (sq ft)" type="number" min="0" value={form.mapped_area_sqft} onChange={changeField('mapped_area_sqft')} calculated={areas.systemSqft} />
          <UnitField label="Total area (m²)" type="number" min="0" value={form.total_area_meter} onChange={changeField('total_area_meter')} calculated={areas.systemSqm} />
          <DetailRows className="map-unit-calculation" entries={[
            ['Market rate', formatRate(pricing.ratePerSqft)],
            ['Rate source', pricing.rateSourceLabel],
            ['Estimated unit value', pricing.estimatedValue == null ? 'Enter a declared area' : formatMoney(pricing.estimatedValue)],
            ['Mapped vs declared', areas.difference == null ? null : formatAreaDifference(areas.difference)],
          ]} />
        </div>
      </div>

      <div className="map-unit-form-section">
        <h3>Land and property details</h3>
        <div className="map-unit-fields">
          <UnitSelect label="In Police Dept. name as per 7/12" options={policeOptions} value={form.in_police_dept_name_as_per_712} onChange={changeField('in_police_dept_name_as_per_712')} optional />
          <UnitField label="Landmark" value={form.landmark} onChange={changeField('landmark')} />
          <UnitTextarea label="Land issue" value={form.land_issue} onChange={changeField('land_issue')} />
          <div className="map-unit-field-pair">
            {landTextFields.slice(1).map(([field, label]) => <UnitField key={field} label={label} value={form[field]} onChange={changeField(field)} />)}
          </div>
          <UnitTextarea label="Remark" value={form.remarks} onChange={changeField('remarks')} />
          <UnitSelect label="Status" options={statuses} value={form.active ? 'Active' : 'Inactive'} onChange={(value) => changeField('active')(value === 'Active')} />
          <details className="map-unit-form-disclosure">
            <summary>Survey and ownership</summary>
            <div className="map-unit-field-pair">
              {surveyFields.map(([field, label]) => <UnitField key={field} label={label} value={form[field]} onChange={changeField(field)} />)}
            </div>
          </details>
        </div>
      </div>
    </>
  );
}

export function UnitMappingEditor({ unit, projects, districts, getRegionName, onSave }) {
  const [form, setForm] = useState(() => initialForm(unit, projects, districts, getRegionName));
  const [detailsOpen, setDetailsOpen] = useState(Boolean(unit));
  const [error, setError] = useState('');
  const detailsHeading = useRef(null);
  const project = projects.find((item) => String(item.id) === form.project_id);
  const localDistricts = getProjectDistricts(project, districts);
  const location = locationFor(project, form.district_id, districts, getRegionName);
  const geometry = useMemo(() => measureMapUnitGeometry(form.coordinates, unit), [form.coordinates, unit]);
  const cancelPath = unit ? `?unit=${encodeURIComponent(unit.id)}` : '.';

  useEffect(() => {
    if (detailsOpen && !unit) detailsHeading.current?.focus();
  }, [detailsOpen, unit]);

  const changeField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError('');
  };

  const changeCoordinates = useCallback((coordinates) => {
    setForm((current) => ({ ...current, coordinates }));
    setError('');
  }, []);

  const changeLocation = (selected, districtId) => {
    const next = locationFor(selected, districtId, districts, getRegionName);
    setForm((current) => ({
      ...current,
      project_id: selected ? String(selected.id) : '',
      district_id: districtId,
      name: !unit && current.name === location.name ? next.name : current.name,
      address: current.address === location.address ? next.address : current.address,
      area_name: current.area_name === location.areaName ? next.areaName : current.area_name,
    }));
    setError('');
  };

  const changeProject = (event) => {
    const selected = projects.find((item) => String(item.id) === event.target.value);
    changeLocation(selected, preferredDistrict(selected, districts, selected?.district_id));
  };

  const submit = (event) => {
    event.preventDefault();
    if (!detailsOpen) return;
    const result = onSave(form);
    if (!result.ok) setError(result.error);
  };

  return (
    <div className="map-unit-page">
      <header className="map-unit-heading">
        <div>
          <MapUnitsBackLink />
          <h1>{unit ? 'Edit unit mapping' : 'Unit Mapping'}</h1>
          <p>Choose a project, trace the parcel boundary, and review the unit details.</p>
        </div>
      </header>
      {projects.length === 0 ? (
        <div className="map-unit-panel map-unit-empty">A project in your region is required to map a unit.</div>
      ) : (
        <form className="map-unit-workspace map-unit-workspace-editor" onSubmit={submit}>
          <div className="map-unit-map-column">
            <section className="map-unit-panel map-unit-form-panel" aria-labelledby="map-unit-project-heading">
              <h2 id="map-unit-project-heading">Project location</h2>
              {project && <p className="map-unit-location-context">{[location.stateName, location.regionName].filter(Boolean).join(' · ')}</p>}
              <div className="map-unit-location-fields">
                <label className="map-unit-field">
                  Project
                  <select name="project" value={form.project_id} onChange={changeProject} required>
                    <option value="" disabled>Select a project</option>
                    {projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                </label>
                <label className="map-unit-field">
                  District
                  <select name="district" value={form.district_id} onChange={(event) => changeLocation(project, event.target.value)} disabled={!project} required>
                    <option value="" disabled>Select a district</option>
                    {localDistricts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
                  </select>
                </label>
              </div>
            </section>
            <UnitMappingCanvas
              coordinates={form.coordinates}
              onChange={changeCoordinates}
              project={project}
              readOnly={!project}
              emptyMessage="Select a project to start drawing its boundary."
            />
          </div>
          <section className="map-unit-panel map-unit-form-panel" aria-labelledby="map-unit-details-heading">
            <h2 id="map-unit-details-heading" ref={detailsHeading} tabIndex={-1}>Unit details</h2>
            {detailsOpen ? (
              <>
                <UnitFormFields form={form} changeField={changeField} geometry={geometry.error ? null : geometry} location={location} />
                {error && <p className="map-unit-error" role="alert">{error}</p>}
                <div className="map-unit-form-actions">
                  <Link to={cancelPath} className="map-unit-action">Cancel</Link>
                  <button type="submit" className="map-unit-action map-unit-action-primary">
                    <Save size={16} aria-hidden="true" /> {unit ? 'Save changes' : 'Save map unit'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="map-unit-location-context">{geometry.error ? 'Draw a parcel boundary to fill the unit form.' : 'Review the auto-filled name, coordinates, and area before saving.'}</p>
                {!geometry.error && <BoundarySummary geometry={geometry} location={location} areaName={form.area_name} />}
                <div className="map-unit-form-actions">
                  <button type="button" className="map-unit-action map-unit-action-primary" onClick={() => setDetailsOpen(true)} disabled={!project || !form.district_id || Boolean(geometry.error)}>
                    Continue to unit details <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </section>
        </form>
      )}
    </div>
  );
}

export function UnitMappingDetails({ unit, project, regionName, districtName, onDelete }) {
  const location = getMapUnitLocationDefaults({ project, regionName, districtName });
  const areaName = unit.area_name ?? (unit.village_or_city || location.areaName);
  const areas = getMapUnitAreas(unit);
  const pricing = calculateMapUnitPricing({ ...location, areaName, declaredAreaSqft: areas.declaredSqft });
  const rate = finiteValue(unit.market_rate_per_sqft) ?? pricing.ratePerSqft;
  const mappedValue = estimateMappedValue(areas.mappedSqft, rate);
  const estimate = unit.estimated_site_value ?? pricing.estimatedValue;

  return (
    <div className="map-unit-page">
      <header className="map-unit-heading">
        <div>
          <MapUnitsBackLink />
          <h1>{unit.name}</h1>
          <p>{unit.code}</p>
        </div>
        {onDelete && (
          <div className="map-unit-heading-actions">
            <button type="button" className="map-unit-action map-unit-action-danger" onClick={onDelete}>
              <Trash2 size={16} aria-hidden="true" /> Delete
            </button>
            <Link to={`?unit=${encodeURIComponent(unit.id)}&mapping=edit`} className="map-unit-action map-unit-action-primary">
              <Pencil size={16} aria-hidden="true" /> Edit mapping
            </Link>
          </div>
        )}
      </header>
      <div className="map-unit-workspace">
        <UnitMappingCanvas coordinates={readMapUnitCoordinates(unit)} project={project} readOnly />
        <section className="map-unit-panel map-unit-form-panel" aria-labelledby="map-unit-details-heading">
          <div className="map-unit-detail-header">
            <h2 id="map-unit-details-heading">Unit details</h2>
            <MapUnitStatus unit={unit} />
          </div>
          <DetailRows entries={[
            ['Project', project?.title],
            ['Address', unit.address ?? location.address],
            ['State', unit.state_name ?? location.stateName],
            ['Region', regionName],
            ['District', districtName],
            ['Area / locality', areaName],
            ['Center coordinates', formatMapUnitCenter(unit)],
          ]} />
          <div className="map-unit-form-section">
            <h3>Area and valuation</h3>
            <DetailRows entries={[
              ['Declared area', areas.declaredSqft == null ? null : formatMapUnitSqft(areas.declaredSqft)],
              ['Mapped area', formatMapUnitSqft(areas.mappedSqft)],
              ['Total area', formatMapUnitArea(areas.totalSqm)],
              ['Mapped vs declared', areas.difference == null ? null : formatAreaDifference(areas.difference)],
              ['Market rate', formatRate(rate)],
              ['Rate source', unit.market_rate_source_label || pricing.rateSourceLabel],
              ['Estimated value (declared area)', estimate == null ? null : formatMoney(estimate)],
              ['Estimated value (mapped area)', mappedValue == null ? null : formatMoney(mappedValue)],
            ]} />
          </div>
          <DetailRows entries={[
            ['In Police Dept. name as per 7/12', normalizeMapUnitPoliceDeptName(unit.in_police_dept_name_as_per_712)],
            ...landTextFields.map(([field, label]) => [label, unit[field]]),
            ['Land issue', unit.land_issue],
            ...surveyFields.map(([field, label]) => [label, unit[field]]),
            ['Remark', unit.remarks ?? unit.remark],
          ]} />
        </section>
      </div>
    </div>
  );
}
