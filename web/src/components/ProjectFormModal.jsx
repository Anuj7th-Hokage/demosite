import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { useData } from '../context/DataContext';

export default function ProjectFormModal({
  open,
  onClose,
  initialProject,
  lockedRegionId,
  onSubmit,
}) {
  const { data } = useData();
  const isEdit = Boolean(initialProject);

  const defaultRegionId =
    lockedRegionId != null
      ? Number(lockedRegionId)
      : Number(initialProject?.region_id || data.regions[0]?.id || 1);

  const getInitialForm = () => ({
    code: initialProject?.code || '',
    title: initialProject?.title || '',
    region_id: defaultRegionId,
    district_id: Number(
      initialProject?.district_id ||
        data.districts.find((d) => Number(d.region_id) === defaultRegionId)?.id ||
        data.districts[0]?.id ||
        1
    ),
    budget_head_id: Number(initialProject?.budget_head_id || data.budget_heads[0]?.id || 1),
    contractor_id: Number(initialProject?.contractor_id || data.contractors[0]?.id || 1),
    pmc_id: Number(initialProject?.pmc_id || data.pmcs[0]?.id || 1),
    building_type_id: Number(
      initialProject?.building_type_id || data.building_types[0]?.id || 1
    ),
    status: initialProject?.status || 'ONGOING',
    progress_pct: initialProject?.progress_pct ?? 0,
    sanctioned_cost_lakhs: initialProject?.sanctioned_cost_lakhs ?? '',
    expenditure_lakhs: initialProject?.expenditure_lakhs ?? 0,
    start_date: initialProject?.start_date || '2026-01-01',
    expected_end_date: initialProject?.expected_end_date || '2027-06-30',
    latitude: initialProject?.latitude ?? (defaultRegionId === 2 ? 21.1458 : 18.5204),
    longitude: initialProject?.longitude ?? (defaultRegionId === 2 ? 79.0882 : 73.8567),
    address: initialProject?.address || '',
    description: initialProject?.description || '',
    assigned_user_id: initialProject?.assigned_user_id || '',
  });

  const [form, setForm] = useState(getInitialForm);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(getInitialForm());
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialProject, lockedRegionId]);

  const availableRegions =
    lockedRegionId != null
      ? data.regions.filter((r) => Number(r.id) === Number(lockedRegionId))
      : data.regions;

  const availableDistricts = data.districts.filter(
    (d) => Number(d.region_id) === Number(form.region_id)
  );

  const handleRegionChange = (regionId) => {
    const rid = Number(regionId);
    const matchingDistrict = data.districts.find((d) => Number(d.region_id) === rid);
    setForm((prev) => ({
      ...prev,
      region_id: rid,
      district_id: matchingDistrict ? Number(matchingDistrict.id) : prev.district_id,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.title.trim()) {
      setError('Project Code and Project Title are required.');
      return;
    }
    const cost = Number(form.sanctioned_cost_lakhs);
    const exp = Number(form.expenditure_lakhs);
    const pct = Number(form.progress_pct);
    const lat = Number(form.latitude);
    const lng = Number(form.longitude);

    if (Number.isNaN(cost) || cost < 0) {
      setError('Sanctioned cost must be a valid non-negative number.');
      return;
    }
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      setError('Progress must be between 0 and 100.');
      return;
    }
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      setError('Latitude and longitude must be valid coordinates.');
      return;
    }

    onSubmit({
      code: form.code.trim(),
      title: form.title.trim(),
      region_id: Number(form.region_id),
      district_id: Number(form.district_id),
      budget_head_id: Number(form.budget_head_id),
      contractor_id: Number(form.contractor_id),
      pmc_id: Number(form.pmc_id),
      building_type_id: Number(form.building_type_id),
      status: form.status,
      progress_pct: pct,
      sanctioned_cost_lakhs: cost,
      expenditure_lakhs: Number.isNaN(exp) ? 0 : exp,
      start_date: form.start_date,
      expected_end_date: form.expected_end_date,
      latitude: lat,
      longitude: lng,
      address: form.address.trim(),
      description: form.description.trim(),
      assigned_user_id: form.assigned_user_id || null,
      hidden_from_mobile_map_picker: initialProject?.hidden_from_mobile_map_picker || false,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Project Record' : 'Add New Project'}
      subtitle={
        lockedRegionId != null
          ? 'Scoped to your assigned region'
          : 'Enter project sanction and execution details'
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prj-code" className="block text-xs font-medium text-slate-700 mb-1">
              Project Code *
            </label>
            <input
              id="prj-code"
              type="text"
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="e.g. MSPHC-PN-105"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="prj-status" className="block text-xs font-medium text-slate-700 mb-1">
              Status
            </label>
            <select
              id="prj-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:border-blue-600 focus:outline-none"
            >
              <option value="ONGOING">ONGOING</option>
              <option value="COMPLETED">COMPLETED</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="prj-title" className="block text-xs font-medium text-slate-700 mb-1">
            Project Title *
          </label>
          <input
            id="prj-title"
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Baramati Sub-Divisional Police Office"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prj-region" className="block text-xs font-medium text-slate-700 mb-1">
              Region
            </label>
            <select
              id="prj-region"
              value={form.region_id}
              disabled={lockedRegionId != null}
              onChange={(e) => handleRegionChange(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
            >
              {availableRegions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prj-district" className="block text-xs font-medium text-slate-700 mb-1">
              District
            </label>
            <select
              id="prj-district"
              value={form.district_id}
              onChange={(e) => setForm({ ...form, district_id: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {(availableDistricts.length > 0 ? availableDistricts : data.districts).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prj-budget" className="block text-xs font-medium text-slate-700 mb-1">
              Budget Head
            </label>
            <select
              id="prj-budget"
              value={form.budget_head_id}
              onChange={(e) => setForm({ ...form, budget_head_id: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {data.budget_heads.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prj-building" className="block text-xs font-medium text-slate-700 mb-1">
              Building Type
            </label>
            <select
              id="prj-building"
              value={form.building_type_id}
              onChange={(e) => setForm({ ...form, building_type_id: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {data.building_types.map((bt) => (
                <option key={bt.id} value={bt.id}>
                  {bt.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prj-contractor" className="block text-xs font-medium text-slate-700 mb-1">
              Contractor
            </label>
            <select
              id="prj-contractor"
              value={form.contractor_id}
              onChange={(e) => setForm({ ...form, contractor_id: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {data.contractors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prj-pmc" className="block text-xs font-medium text-slate-700 mb-1">
              PMC
            </label>
            <select
              id="prj-pmc"
              value={form.pmc_id}
              onChange={(e) => setForm({ ...form, pmc_id: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {data.pmcs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="prj-cost" className="block text-xs font-medium text-slate-700 mb-1">
              Sanctioned Cost (₹ Lakhs)
            </label>
            <input
              id="prj-cost"
              type="number"
              step="0.01"
              min="0"
              value={form.sanctioned_cost_lakhs}
              onChange={(e) => setForm({ ...form, sanctioned_cost_lakhs: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="prj-exp" className="block text-xs font-medium text-slate-700 mb-1">
              Expenditure (₹ Lakhs)
            </label>
            <input
              id="prj-exp"
              type="number"
              step="0.01"
              min="0"
              value={form.expenditure_lakhs}
              onChange={(e) => setForm({ ...form, expenditure_lakhs: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="prj-progress" className="block text-xs font-medium text-slate-700 mb-1">
              Physical Progress (%)
            </label>
            <input
              id="prj-progress"
              type="number"
              min="0"
              max="100"
              value={form.progress_pct}
              onChange={(e) => setForm({ ...form, progress_pct: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prj-start" className="block text-xs font-medium text-slate-700 mb-1">
              Start Date
            </label>
            <input
              id="prj-start"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="prj-end" className="block text-xs font-medium text-slate-700 mb-1">
              Expected Completion Date
            </label>
            <input
              id="prj-end"
              type="date"
              value={form.expected_end_date}
              onChange={(e) => setForm({ ...form, expected_end_date: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prj-lat" className="block text-xs font-medium text-slate-700 mb-1">
              Latitude
            </label>
            <input
              id="prj-lat"
              type="number"
              step="0.0001"
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="prj-lng" className="block text-xs font-medium text-slate-700 mb-1">
              Longitude
            </label>
            <input
              id="prj-lng"
              type="number"
              step="0.0001"
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prj-address" className="block text-xs font-medium text-slate-700 mb-1">
            Site Address
          </label>
          <input
            id="prj-address"
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div>
          <label htmlFor="prj-desc" className="block text-xs font-medium text-slate-700 mb-1">
            Scope Summary
          </label>
          <textarea
            id="prj-desc"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#0F2540] rounded-md transition-colors"
          >
            {isEdit ? 'Save Changes' : 'Create Project'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
