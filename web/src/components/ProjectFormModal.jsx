import React, { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { croreInputFromLakhs, croreInputFromRupees, croreToLakhs, croreToRupees } from '../utils/money';

const fieldClass = 'w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:border-blue-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500';

const PROJECT_STATUSES = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'tender', label: 'Tender Stage' },
  { value: 'work_order', label: 'Work Order Issued' },
  { value: 'work_started', label: 'Work Started' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
];

function yesNo(value) {
  if (value === true || value === 'true') return 'true';
  if (value === false || value === 'false') return 'false';
  return '';
}

function isYes(value) {
  return value === 'true' || value === true;
}

function typeKind(name) {
  const label = String(name || '').toLowerCase();
  if (label.includes('resident')) return 'residential';
  if (label.includes('admin')) return 'administrative';
  if (label.includes('other')) return 'other';
  return '';
}

function Field({ label, children }) {
  return (
    <div className="block text-sm">
      <span className="mb-1.5 block font-medium text-slate-700">{label}</span>
      {children}
    </div>
  );
}

function YesNoField({ label, value, onChange }) {
  return (
    <Field label={label}>
      <select className={fieldClass} value={yesNo(value)} onChange={(event) => onChange(event.target.value)}>
        <option value="">Select</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    </Field>
  );
}

function Section({ title, children }) {
  return (
    <section className="border-b border-slate-200 pb-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-900">{title}</h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

export default function ProjectFormModal({
  open,
  onClose,
  initialProject,
  lockedRegionId,
  onSubmit,
}) {
  const { currentUser } = useAuth();
  const { data } = useData();
  const isEdit = Boolean(initialProject);
  const defaultRegionId = Number(lockedRegionId ?? initialProject?.region_id ?? data.regions[0]?.id ?? 1);

  const buildForm = () => {
    const buildingTypeIds = initialProject?.building_type_ids
      || (initialProject?.building_type_id ? [Number(initialProject.building_type_id)] : []);
    const budgetHeadIds = initialProject?.budget_head_ids
      || (initialProject?.budget_head_id ? [Number(initialProject.budget_head_id)] : []);
    const phase = initialProject?.phase
      || (initialProject?.status === 'COMPLETED' ? 'completed' : initialProject ? 'work_started' : '');
    return {
      code: initialProject?.code || '',
      title: initialProject?.title || '',
      address: initialProject?.address || '',
      latitude: initialProject?.latitude ?? '',
      longitude: initialProject?.longitude ?? '',
      region_id: defaultRegionId,
      district_id: initialProject?.district_id ? Number(initialProject.district_id) : '',
      unit_id: initialProject?.unit_id ? Number(initialProject.unit_id) : '',
      sub_unit_id: initialProject?.sub_unit_id ? Number(initialProject.sub_unit_id) : '',
      regional_user_id: initialProject?.regional_user_id || initialProject?.assigned_user_id || '',
      hq_engineer_id: initialProject?.hq_engineer_id || (!isEdit && currentUser?.user_type === 'HQ' ? currentUser.user_id : ''),
      se_hq_user_id: initialProject?.se_hq_user_id || '',
      building_type_ids: buildingTypeIds.map(Number),
      building_sub_type_ids: (initialProject?.building_sub_type_ids || []).map(Number),
      residential_count: initialProject?.residential_count ?? '',
      administrative_count: initialProject?.administrative_count ?? '',
      other_count: initialProject?.other_count ?? '',
      from_priority_list: yesNo(initialProject?.from_priority_list),
      priority_id: initialProject?.priority_id ? Number(initialProject.priority_id) : '',
      priority_list_date: initialProject?.priority_list_date || '',
      priority_number: initialProject?.priority_number || '',
      priority_total_works: initialProject?.priority_total_works ?? '',
      priority_residential: initialProject?.priority_residential ?? '',
      priority_admin: initialProject?.priority_admin ?? '',
      priority_other: initialProject?.priority_other ?? '',
      is_project_on_hold: yesNo(initialProject?.is_project_on_hold ?? phase === 'on_hold'),
      on_hold_reason: initialProject?.on_hold_reason || '',
      pmc_appointed: yesNo(initialProject?.pmc_appointed),
      pmc_id: initialProject?.pmc_id ? Number(initialProject.pmc_id) : '',
      pmc_order: initialProject?.pmc_order || '',
      pmc_appointment_date: initialProject?.pmc_appointment_date || '',
      architect_name: initialProject?.architect_name || '',
      plan_approved: yesNo(initialProject?.plan_approved),
      built_up_area_sqm: initialProject?.built_up_area_sqm ?? '',
      plan_approval_date: initialProject?.plan_approval_date || '',
      fsi: initialProject?.fsi ?? '',
      carpet_area_sqm: initialProject?.carpet_area_sqm ?? '',
      admin_approved: yesNo(initialProject?.admin_approved),
      aa_cost_rs: initialProject?.aa_cost_rs
        ? croreInputFromRupees(initialProject.aa_cost_rs)
        : (initialProject?.sanctioned_cost_lakhs ? croreInputFromLakhs(initialProject.sanctioned_cost_lakhs) : ''),
      aa_date: initialProject?.aa_date || '',
      approved_by: initialProject?.approved_by || '',
      bod_id: initialProject?.bod_id ? Number(initialProject.bod_id) : '',
      meeting_date: initialProject?.meeting_date || '',
      resolution_no: initialProject?.resolution_no || '',
      order_no: initialProject?.order_no || '',
      order_date: initialProject?.order_date || '',
      other_details: initialProject?.other_details || initialProject?.description || '',
      tender_published: yesNo(initialProject?.tender_published),
      tender_id: initialProject?.tender_id ? Number(initialProject.tender_id) : '',
      tender_notice: initialProject?.tender_notice || '',
      tender_reference: initialProject?.tender_reference || '',
      tender_cost_rs: initialProject?.tender_cost_rs ? croreInputFromRupees(initialProject.tender_cost_rs) : '',
      accepted_tender_cost_rs: initialProject?.accepted_tender_cost_rs ? croreInputFromRupees(initialProject.accepted_tender_cost_rs) : '',
      tender_published_date: initialProject?.tender_published_date || '',
      tender_accepted: yesNo(initialProject?.tender_accepted),
      tender_approved_by: initialProject?.tender_approved_by || '',
      work_order_issued: yesNo(initialProject?.work_order_issued),
      work_order_no: initialProject?.work_order_no || '',
      work_order_date: initialProject?.work_order_date || '',
      completion_months: initialProject?.completion_months ?? '',
      stipulated_completion_date: initialProject?.stipulated_completion_date || initialProject?.expected_end_date || '',
      contractor_id: initialProject?.contractor_id ? Number(initialProject.contractor_id) : '',
      phase,
      budget_head_ids: budgetHeadIds.map(Number),
    };
  };

  const [form, setForm] = useState(buildForm);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(buildForm());
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialProject, lockedRegionId]);

  const set = (patch) => setForm((current) => ({ ...current, ...patch }));
  const regions = lockedRegionId != null
    ? data.regions.filter((region) => Number(region.id) === Number(lockedRegionId))
    : data.regions;
  const districts = data.districts.filter((district) => Number(district.region_id) === Number(form.region_id));
  const subUnits = (data.sub_units || []).filter((unit) => Number(unit.unit_id) === Number(form.unit_id));
  const commander = subUnits.find((unit) => Number(unit.id) === Number(form.sub_unit_id))?.commander_name || '';
  const regionalUsers = (data.users || []).filter((user) => user.user_type === 'REGIONAL' && user.active !== false
    && (form.region_id === '' || Number(user.region_id) === Number(form.region_id)));
  const hqUsers = (data.users || []).filter((user) => user.user_type === 'HQ' && user.active !== false);
  const selectedTypes = (data.building_types || []).filter((type) => form.building_type_ids.includes(Number(type.id)));
  const selectedKinds = new Set(selectedTypes.map((type) => typeKind(type.name)).filter(Boolean));
  const subTypeOptions = (data.building_sub_types || []).filter((subType) => form.building_type_ids.includes(Number(subType.building_type_id)));
  const totalWork = [form.residential_count, form.administrative_count, form.other_count]
    .reduce((sum, value) => sum + (Number(value) || 0), 0);

  const toggleId = (key, id) => {
    const values = form[key].includes(id) ? form[key].filter((item) => item !== id) : [...form[key], id];
    const patch = { [key]: values };
    if (key === 'building_type_ids') {
      const allowed = new Set((data.building_sub_types || [])
        .filter((subType) => values.includes(Number(subType.building_type_id)))
        .map((subType) => Number(subType.id)));
      patch.building_sub_type_ids = form.building_sub_type_ids.filter((subTypeId) => allowed.has(subTypeId));
    }
    set(patch);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!form.code.trim() || !form.title.trim()) {
      setError('Project ID and Project Name are required.');
      return;
    }
    if (!form.region_id || !form.district_id) {
      setError('MSPHC Region and District are required.');
      return;
    }
    if (form.building_type_ids.length === 0) {
      setError('Select at least one building type.');
      return;
    }
    const latitude = form.latitude === '' ? 18.5204 : Number(form.latitude);
    const longitude = form.longitude === '' ? 73.8567 : Number(form.longitude);
    if (Number.isNaN(latitude) || latitude < -90 || latitude > 90 || Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
      setError('Latitude must be between -90 and 90, and longitude between -180 and 180.');
      return;
    }
    const sanctioned = form.aa_cost_rs !== '' && Number.isFinite(Number(form.aa_cost_rs))
      ? croreToLakhs(form.aa_cost_rs)
      : Number(initialProject?.sanctioned_cost_lakhs || 0);
    const completed = form.phase === 'completed';

    onSubmit({
      ...form,
      code: form.code.trim(),
      title: form.title.trim(),
      address: form.address.trim(),
      latitude,
      longitude,
      region_id: Number(form.region_id),
      district_id: Number(form.district_id),
      unit_id: form.unit_id ? Number(form.unit_id) : null,
      sub_unit_id: form.sub_unit_id ? Number(form.sub_unit_id) : null,
      sub_unit_commander_name: commander,
      building_type_id: form.building_type_ids[0],
      building_type_ids: form.building_type_ids.map(Number),
      building_sub_type_ids: form.building_sub_type_ids.map(Number),
      budget_head_id: form.budget_head_ids[0] || initialProject?.budget_head_id || data.budget_heads[0]?.id || null,
      budget_head_ids: form.budget_head_ids.map(Number),
      budget_head_shares: (() => {
        const ids = form.budget_head_ids.map(Number);
        if (!ids.length) return [];
        const equal = Number((100 / ids.length).toFixed(4));
        return ids.map((id, index) => ({
          budget_head_id: id,
          percentage:
            index === ids.length - 1
              ? Number((100 - equal * (ids.length - 1)).toFixed(4))
              : equal,
        }));
      })(),
      contractor_id: form.contractor_id ? Number(form.contractor_id) : null,
      pmc_id: form.pmc_id ? Number(form.pmc_id) : null,
      assigned_user_id: form.regional_user_id || null,
      status: completed ? 'COMPLETED' : 'ONGOING',
      progress_pct: completed ? 100 : Number(initialProject?.progress_pct || 0),
      aa_cost_rs: form.aa_cost_rs === '' ? '' : croreToRupees(form.aa_cost_rs),
      tender_cost_rs: form.tender_cost_rs === '' ? '' : croreToRupees(form.tender_cost_rs),
      accepted_tender_cost_rs: form.accepted_tender_cost_rs === '' ? '' : croreToRupees(form.accepted_tender_cost_rs),
      sanctioned_cost_lakhs: sanctioned,
      expenditure_lakhs: Number(initialProject?.expenditure_lakhs || 0),
      start_date: form.work_order_date || initialProject?.start_date || '',
      expected_end_date: form.stipulated_completion_date || initialProject?.expected_end_date || '',
      description: form.other_details.trim(),
      from_priority_list: isYes(form.from_priority_list),
      is_project_on_hold: isYes(form.is_project_on_hold) || form.phase === 'on_hold',
      pmc_appointed: isYes(form.pmc_appointed),
      plan_approved: isYes(form.plan_approved),
      admin_approved: isYes(form.admin_approved),
      tender_published: isYes(form.tender_published),
      tender_accepted: isYes(form.tender_accepted),
      work_order_issued: isYes(form.work_order_issued),
      hidden_from_mobile_map_picker: initialProject?.hidden_from_mobile_map_picker || false,
    });
    onClose();
  };

  const numberInput = (key, disabled = false, placeholder = '') => (
    <input
      className={fieldClass}
      type="number"
      min="0"
      step="1"
      disabled={disabled}
      placeholder={placeholder}
      value={form[key]}
      onChange={(event) => set({ [key]: event.target.value })}
    />
  );

  const userOptions = useMemo(() => hqUsers, [hqUsers]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Project' : 'Add New Project'}
      subtitle={lockedRegionId != null ? 'Project for your assigned MSPHC region (Pune)' : 'Enter the project sanction and execution details'}
      maxWidth="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

        <Section title="Project Information">
          <Field label="Project ID (UID) *">
            <input className={fieldClass} required value={form.code} onChange={(event) => set({ code: event.target.value })} />
          </Field>
          <Field label="Project Name *">
            <input className={fieldClass} required value={form.title} onChange={(event) => set({ title: event.target.value })} />
          </Field>
          <Field label="Project Address">
            <input className={fieldClass} value={form.address} onChange={(event) => set({ address: event.target.value })} />
          </Field>
          <Field label="Latitude">
            <input className={fieldClass} type="number" step="0.0001" min="-90" max="90" placeholder="e.g., 18.5204" value={form.latitude} onChange={(event) => set({ latitude: event.target.value })} />
          </Field>
          <Field label="Longitude">
            <input className={fieldClass} type="number" step="0.0001" min="-180" max="180" placeholder="e.g., 73.8567" value={form.longitude} onChange={(event) => set({ longitude: event.target.value })} />
          </Field>
          <Field label="MSPHC Region *">
            <select className={fieldClass} required disabled={lockedRegionId != null} value={form.region_id} onChange={(event) => set({ region_id: Number(event.target.value), district_id: '', regional_user_id: '' })}>
              {regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
            </select>
          </Field>
          <Field label="District *">
            <select className={fieldClass} required disabled={!form.region_id} value={form.district_id} onChange={(event) => set({ district_id: Number(event.target.value) })}>
              <option value="">{form.region_id ? 'Select District' : 'Select Region first'}</option>
              {districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
            </select>
          </Field>
          <Field label="Units">
            <select className={fieldClass} value={form.unit_id} onChange={(event) => set({ unit_id: event.target.value ? Number(event.target.value) : '', sub_unit_id: '' })}>
              <option value="">Select Unit</option>
              {(data.units || []).map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
            </select>
          </Field>
          <Field label="Sub Unit">
            <select className={fieldClass} disabled={!form.unit_id || subUnits.length === 0} value={form.sub_unit_id} onChange={(event) => set({ sub_unit_id: event.target.value ? Number(event.target.value) : '' })}>
              <option value="">{!form.unit_id ? 'Select Unit first' : subUnits.length ? 'Select Sub Unit' : 'No sub-units available'}</option>
              {subUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
            </select>
          </Field>
          <Field label="Unit Commander Name">
            <input className={fieldClass} readOnly value={commander} placeholder="Filled when a sub unit is selected" />
          </Field>
          <Field label="Regional User">
            <select className={fieldClass} value={form.regional_user_id} onChange={(event) => set({ regional_user_id: event.target.value })}>
              <option value="">{regionalUsers.length ? 'Select Regional User' : 'No regional users available'}</option>
              {regionalUsers.map((user) => <option key={user.user_id} value={user.user_id}>{user.full_name}</option>)}
            </select>
          </Field>
          <Field label="HQ Engineer">
            <select className={fieldClass} value={form.hq_engineer_id} onChange={(event) => set({ hq_engineer_id: event.target.value })}>
              <option value="">{userOptions.length ? 'Select HQ Engineer' : 'No HQ engineers available'}</option>
              {userOptions.map((user) => <option key={user.user_id} value={user.user_id}>{user.full_name}</option>)}
            </select>
          </Field>
          <Field label="Select Building Type *">
            <div className="flex flex-wrap gap-2">
              {(data.building_types || []).map((type) => (
                <label key={type.id} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm">
                  <input type="checkbox" checked={form.building_type_ids.includes(Number(type.id))} onChange={() => toggleId('building_type_ids', Number(type.id))} />
                  {type.name}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Residential Work Count">{numberInput('residential_count', !selectedKinds.has('residential'), 'Enter residential quarters')}</Field>
          <Field label="Administrative Work Count">{numberInput('administrative_count', !selectedKinds.has('administrative'))}</Field>
          <Field label="Other Work Count">{numberInput('other_count', !selectedKinds.has('other'))}</Field>
          <Field label="Total Work Count">
            <input className={fieldClass} readOnly value={totalWork} />
          </Field>
          <Field label="Name of the SE HQ">
            <select className={fieldClass} value={form.se_hq_user_id} onChange={(event) => set({ se_hq_user_id: event.target.value })}>
              <option value="">Select SE HQ</option>
              {userOptions.map((user) => <option key={user.user_id} value={user.user_id}>{user.full_name}</option>)}
            </select>
          </Field>
        </Section>

        <Section title="Select Building Sub Types">
          <div className="md:col-span-2">
            {subTypeOptions.length === 0 ? (
              <p className="text-sm text-slate-500">Select a building type to see its sub types.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {subTypeOptions.map((subType) => (
                  <label key={subType.id} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm">
                    <input type="checkbox" checked={form.building_sub_type_ids.includes(Number(subType.id))} onChange={() => toggleId('building_sub_type_ids', Number(subType.id))} />
                    {subType.name}
                  </label>
                ))}
              </div>
            )}
          </div>
        </Section>

        <Section title="Priority List Information">
          <YesNoField label="Is Project from Priority List?" value={form.from_priority_list} onChange={(value) => set({ from_priority_list: value })} />
          {isYes(form.from_priority_list) && (
            <>
              <Field label="Priority List Name">
                <select className={fieldClass} value={form.priority_id} onChange={(event) => set({ priority_id: event.target.value ? Number(event.target.value) : '' })}>
                  <option value="">Select priority list</option>
                  {(data.priorities || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
              <Field label="Date of List">
                <input className={fieldClass} type="date" value={form.priority_list_date} onChange={(event) => set({ priority_list_date: event.target.value })} />
              </Field>
              <Field label="Priority Number">
                <input className={fieldClass} value={form.priority_number} onChange={(event) => set({ priority_number: event.target.value })} />
              </Field>
              <Field label="Total No of Work">{numberInput('priority_total_works')}</Field>
              <Field label="No. of. Residential Quaters">{numberInput('priority_residential', !selectedKinds.has('residential'))}</Field>
              <Field label="No. of Admin Building">{numberInput('priority_admin', !selectedKinds.has('administrative'))}</Field>
              <Field label="No. of Other Building">{numberInput('priority_other', !selectedKinds.has('other'))}</Field>
            </>
          )}
        </Section>

        <Section title="Project Hold Status">
          <YesNoField label="Is Project on Hold?" value={form.is_project_on_hold} onChange={(value) => set({ is_project_on_hold: value })} />
          {isYes(form.is_project_on_hold) && (
            <Field label="Reason (if on hold)">
              <textarea className={fieldClass} rows={2} value={form.on_hold_reason} onChange={(event) => set({ on_hold_reason: event.target.value })} placeholder="Enter reason for putting project on hold" />
            </Field>
          )}
        </Section>

        <Section title="PMC Appointment Details">
          <YesNoField label="PMC Appointed?" value={form.pmc_appointed} onChange={(value) => set({ pmc_appointed: value })} />
          {isYes(form.pmc_appointed) && (
            <>
              <Field label="PMC Name">
                <select className={fieldClass} value={form.pmc_id} onChange={(event) => set({ pmc_id: event.target.value ? Number(event.target.value) : '' })}>
                  <option value="">Select PMC</option>
                  {(data.pmcs || []).map((pmc) => <option key={pmc.id} value={pmc.id}>{pmc.name}</option>)}
                </select>
              </Field>
              <Field label="PMC Appointment Order">
                <input className={fieldClass} value={form.pmc_order} onChange={(event) => set({ pmc_order: event.target.value })} />
              </Field>
              <Field label="PMC Appointment Date">
                <input className={fieldClass} type="date" value={form.pmc_appointment_date} onChange={(event) => set({ pmc_appointment_date: event.target.value })} />
              </Field>
              <Field label="Architect Name">
                <input className={fieldClass} value={form.architect_name} onChange={(event) => set({ architect_name: event.target.value })} />
              </Field>
            </>
          )}
        </Section>

        <Section title="Plan Approval Details">
          <YesNoField label="Plan Approval?" value={form.plan_approved} onChange={(value) => set({ plan_approved: value })} />
          {isYes(form.plan_approved) && (
            <>
              <Field label="Built-up Area (in Sq. m.)">{numberInput('built_up_area_sqm')}</Field>
              <Field label="Plan Approval Date">
                <input className={fieldClass} type="date" value={form.plan_approval_date} onChange={(event) => set({ plan_approval_date: event.target.value })} />
              </Field>
              <Field label="FSI">
                <input className={fieldClass} value={form.fsi} onChange={(event) => set({ fsi: event.target.value })} />
              </Field>
              <Field label="Carpet Area (in Sq. m.)">{numberInput('carpet_area_sqm')}</Field>
            </>
          )}
        </Section>

        <Section title="Administrative Approval Details">
          <YesNoField label="Administrative Approval?" value={form.admin_approved} onChange={(value) => set({ admin_approved: value })} />
          {isYes(form.admin_approved) && (
            <>
              <Field label="A.A. Cost (₹ Cr)">
                <input className={fieldClass} type="number" min="0" step="0.0001" value={form.aa_cost_rs} onChange={(event) => set({ aa_cost_rs: event.target.value })} />
              </Field>
              <Field label="A.A. Date">
                <input className={fieldClass} type="date" value={form.aa_date} onChange={(event) => set({ aa_date: event.target.value })} />
              </Field>
              <Field label="Approved By">
                <input className={fieldClass} value={form.approved_by} onChange={(event) => set({ approved_by: event.target.value })} />
              </Field>
              <Field label="BOD Meeting No.List">
                <select className={fieldClass} value={form.bod_id} onChange={(event) => set({ bod_id: event.target.value ? Number(event.target.value) : '' })}>
                  <option value="">Select BOD</option>
                  {(data.bod_members || []).map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                </select>
              </Field>
              <Field label="Meeting Date">
                <input className={fieldClass} type="date" value={form.meeting_date} onChange={(event) => set({ meeting_date: event.target.value })} />
              </Field>
              <Field label="Resolution No.">
                <input className={fieldClass} value={form.resolution_no} onChange={(event) => set({ resolution_no: event.target.value })} />
              </Field>
              <Field label="Order No.">
                <input className={fieldClass} value={form.order_no} onChange={(event) => set({ order_no: event.target.value })} />
              </Field>
              <Field label="Order Date">
                <input className={fieldClass} type="date" value={form.order_date} onChange={(event) => set({ order_date: event.target.value })} />
              </Field>
              <Field label="Other Details">
                <textarea className={fieldClass} rows={2} value={form.other_details} onChange={(event) => set({ other_details: event.target.value })} />
              </Field>
            </>
          )}
        </Section>

        <Section title="Tender Details">
          <YesNoField label="Tender Published?" value={form.tender_published} onChange={(value) => set({ tender_published: value })} />
          {isYes(form.tender_published) && (
            <>
              <Field label="Tender Notice">
                <select className={fieldClass} value={form.tender_id} onChange={(event) => set({ tender_id: event.target.value ? Number(event.target.value) : '' })}>
                  <option value="">Select tender</option>
                  {(data.tenders || []).map((tender) => <option key={tender.id} value={tender.id}>{tender.name}</option>)}
                </select>
              </Field>
              <Field label="Tender ID">
                <input className={fieldClass} value={form.tender_reference} onChange={(event) => set({ tender_reference: event.target.value })} />
              </Field>
              <Field label="Tender Cost (₹ Cr)">
                <input className={fieldClass} type="number" min="0" step="0.0001" value={form.tender_cost_rs} onChange={(event) => set({ tender_cost_rs: event.target.value })} />
              </Field>
              <Field label="Accepted Tender Cost (₹ Cr)">
                <input className={fieldClass} type="number" min="0" step="0.0001" value={form.accepted_tender_cost_rs} onChange={(event) => set({ accepted_tender_cost_rs: event.target.value })} />
              </Field>
              <Field label="Tender Published Date">
                <input className={fieldClass} type="date" value={form.tender_published_date} onChange={(event) => set({ tender_published_date: event.target.value })} />
              </Field>
              <YesNoField label="Tender Accepted?" value={form.tender_accepted} onChange={(value) => set({ tender_accepted: value })} />
              <Field label="Approved By (Tender)">
                <input className={fieldClass} value={form.tender_approved_by} onChange={(event) => set({ tender_approved_by: event.target.value })} />
              </Field>
            </>
          )}
        </Section>

        <Section title="Work Order Details">
          <YesNoField label="Work Order Issued?" value={form.work_order_issued} onChange={(value) => set({ work_order_issued: value })} />
          {isYes(form.work_order_issued) && (
            <>
              <Field label="Work Order No.">
                <input className={fieldClass} value={form.work_order_no} onChange={(event) => set({ work_order_no: event.target.value })} />
              </Field>
              <Field label="Work Order Date">
                <input className={fieldClass} type="date" value={form.work_order_date} onChange={(event) => set({ work_order_date: event.target.value })} />
              </Field>
              <Field label="Project Completion Period (Months)">{numberInput('completion_months')}</Field>
              <Field label="Stipulated Completion Date">
                <input className={fieldClass} type="date" value={form.stipulated_completion_date} onChange={(event) => set({ stipulated_completion_date: event.target.value })} />
              </Field>
            </>
          )}
          <Field label="Awarded to">
            <select className={fieldClass} value={form.contractor_id} onChange={(event) => set({ contractor_id: event.target.value ? Number(event.target.value) : '' })}>
              <option value="">Select Contractor</option>
              {(data.contractors || []).map((contractor) => <option key={contractor.id} value={contractor.id}>{contractor.name}</option>)}
            </select>
          </Field>
          <Field label="Project Status">
            <select className={fieldClass} value={form.phase} onChange={(event) => set({ phase: event.target.value })}>
              <option value="">Select Project Status</option>
              {PROJECT_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Budget Head">
              <div className="flex flex-wrap gap-2">
                {(data.budget_heads || []).map((head) => (
                  <label key={head.id} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm">
                    <input type="checkbox" checked={form.budget_head_ids.includes(Number(head.id))} onChange={() => toggleId('budget_head_ids', Number(head.id))} />
                    {head.name}
                  </label>
                ))}
              </div>
            </Field>
          </div>
        </Section>

        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
          <button type="submit" className="rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F2540]">{isEdit ? 'Save Changes' : 'Create Project'}</button>
        </div>
      </form>
    </Modal>
  );
}
