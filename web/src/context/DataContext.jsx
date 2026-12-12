import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import seedData from '@shared/msphc-seed.json';
import { getRoleConfig } from '../config/rolePermissions';
import { allMapUnits, getMapUnitScope, getOwnedMapUnit, listVisibleMapUnits, ownsMapUnit, prepareMapUnit } from '../utils/mapUnits';
import { useAuth } from './AuthContext';

const DATASET_STORAGE_KEY = 'msphc_dataset_v1';
const MAP_UNIT_ACCESS_ERROR = 'Unit Mapping is available to regional users with an assigned region.';
const MAP_UNIT_OWNERSHIP_ERROR = 'You can only change units you created in your region.';
const MAP_UNIT_STORAGE_ERROR = 'The browser could not save your map unit changes. Please try again.';

const DataContext = createContext(null);

function cloneSeed() {
  return JSON.parse(JSON.stringify(seedData));
}

function mergeMissingById(storedList, seedList) {
  const list = Array.isArray(storedList) ? storedList.map((item) => ({ ...item })) : [];
  const ids = new Set(list.map((item) => Number(item.id)));
  (seedList || []).forEach((item) => {
    if (!ids.has(Number(item.id))) list.push(item);
  });
  return list;
}

function withMasterCollections(dataset) {
  const seed = cloneSeed();
  const next = { ...seed, ...dataset };
  for (const [key, value] of Object.entries(seed)) {
    if (Array.isArray(value) && !Array.isArray(dataset[key])) next[key] = value;
  }
  next.building_types = mergeMissingById(next.building_types, seed.building_types);
  next.building_sub_types = mergeMissingById(next.building_sub_types, seed.building_sub_types).map((item) => {
    const seeded = (seed.building_sub_types || []).find((row) => Number(row.id) === Number(item.id));
    return seeded ? { ...item, building_type_id: seeded.building_type_id } : item;
  });
  next.sub_units = mergeMissingById(next.sub_units, seed.sub_units).map((item) => {
    const seeded = (seed.sub_units || []).find((row) => Number(row.id) === Number(item.id));
    return seeded && !item.commander_name ? { ...item, commander_name: seeded.commander_name } : item;
  });
  if (Array.isArray(next.users)) {
    next.users = next.users.map((user, index) => ({
      ...user,
      id: user.id ?? index + 1,
      active: user.active !== false,
    }));
  }
  return next;
}

function loadInitialDataset() {
  try {
    const raw = localStorage.getItem(DATASET_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.projects)) {
        const merged = withMasterCollections(parsed);
        try {
          localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage quota errors
        }
        return merged;
      }
    }
  } catch {
    // Fallback to seed on malformed storage
  }
  const fresh = withMasterCollections(cloneSeed());
  try {
    localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore storage quota errors
  }
  return fresh;
}

function nextId(list) {
  if (!Array.isArray(list) || list.length === 0) return 1;
  return Math.max(...list.map((item) => Number(item?.id) || 0)) + 1;
}

export function DataProvider({ children }) {
  const { isAuthenticated, userRole, userId, currentUser } = useAuth();
  const [data, setData] = useState(() => loadInitialDataset());
  const dataRef = useRef(data);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, tone = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3200);
  }, []);

  const updateData = useCallback((updater, requireStorage = false) => {
    // Check and commit against the latest dataset even before React renders again.
    const next = typeof updater === 'function' ? updater(dataRef.current) : updater;
    try {
      localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify(next));
    } catch {
      if (requireStorage) return false;
    }
    dataRef.current = next;
    setData(next);
    return true;
  }, []);

  const resetToSeed = useCallback(() => {
    const fresh = withMasterCollections(cloneSeed());
    updateData(fresh);
    showToast('Demo dataset restored to initial seed values.', 'info');
  }, [updateData, showToast]);

  const getVisibleProjects = useCallback(
    (userRole, currentUser) => {
      const cfg = getRoleConfig(userRole);
      if (!cfg) return [];
      if (cfg.scope === 'region' && currentUser?.region_id != null) {
        return data.projects.filter(
          (p) => Number(p.region_id) === Number(currentUser.region_id)
        );
      }
      return data.projects;
    },
    [data.projects]
  );

  const getMapUnitAccess = useCallback(
    (dataset) => isAuthenticated && userId === currentUser?.user_id
      ? getMapUnitScope(dataset, userRole, currentUser)
      : null,
    [isAuthenticated, userId, userRole, currentUser]
  );

  const getMapUnitProjects = useCallback(
    () => getMapUnitAccess(data)?.projects ?? [],
    [data, getMapUnitAccess]
  );

  const getVisibleMapUnits = useCallback(
    () => listVisibleMapUnits(data, getMapUnitAccess(data)),
    [data, getMapUnitAccess]
  );

  const getEditableMapUnits = useCallback(() => {
    const scope = getMapUnitAccess(data);
    return listVisibleMapUnits(data, scope).filter((unit) => ownsMapUnit(unit, scope));
  }, [data, getMapUnitAccess]);

  const saveMapUnit = useCallback((values, unitId = null) => {
    const dataset = dataRef.current;
    const scope = getMapUnitAccess(dataset);
    if (!scope) return { ok: false, error: MAP_UNIT_ACCESS_ERROR };

    const existing = unitId == null ? null : getOwnedMapUnit(dataset, scope, unitId);
    if (unitId != null && !existing) return { ok: false, error: MAP_UNIT_OWNERSHIP_ERROR };

    const result = prepareMapUnit(dataset, scope, values, existing);
    if (!result.ok) return result;

    const units = allMapUnits(dataset);
    const unit = existing ? result.unit : { ...result.unit, id: nextId(units) };
    const nextUnits = existing ? units.map((item) => item === existing ? unit : item) : [...units, unit];
    if (!updateData({ ...dataset, map_units: nextUnits }, true)) {
      return { ok: false, error: MAP_UNIT_STORAGE_ERROR };
    }
    return { ok: true, unit };
  }, [getMapUnitAccess, updateData]);

  const deleteMapUnit = useCallback((unitId) => {
    const dataset = dataRef.current;
    const scope = getMapUnitAccess(dataset);
    if (!scope) return { ok: false, error: MAP_UNIT_ACCESS_ERROR };

    const unit = getOwnedMapUnit(dataset, scope, unitId);
    if (!unit) return { ok: false, error: MAP_UNIT_OWNERSHIP_ERROR };

    const units = allMapUnits(dataset).filter((item) => item !== unit);
    if (!updateData({ ...dataset, map_units: units }, true)) {
      return { ok: false, error: MAP_UNIT_STORAGE_ERROR };
    }
    return { ok: true };
  }, [getMapUnitAccess, updateData]);

  // Generic collection CRUD helpers
  const addItem = useCallback(
    (collectionKey, item) => {
      if (collectionKey === 'map_units') return null;
      let created = null;
      updateData((prev) => {
        const list = prev[collectionKey] || [];
        created = { ...item, id: nextId(list) };
        return {
          ...prev,
          [collectionKey]: [...list, created],
        };
      });
      return created;
    },
    [updateData]
  );

  const updateItem = useCallback(
    (collectionKey, id, patch) => {
      if (collectionKey === 'map_units') return;
      updateData((prev) => ({
        ...prev,
        [collectionKey]: (prev[collectionKey] || []).map((item) =>
          Number(item.id) === Number(id) ? { ...item, ...patch } : item
        ),
      }));
    },
    [updateData]
  );

  const deleteItem = useCallback(
    (collectionKey, id) => {
      if (collectionKey === 'map_units') return;
      updateData((prev) => ({
        ...prev,
        [collectionKey]: (prev[collectionKey] || []).filter(
          (item) => Number(item.id) !== Number(id)
        ),
      }));
    },
    [updateData]
  );

  const deleteProject = useCallback(
    (projectId) => {
      const pid = Number(projectId);
      updateData((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => Number(p.id) !== pid),
        map_units: allMapUnits(prev).filter((unit) => Number(unit?.project_id) !== pid),
        site_visits: prev.site_visits.filter((v) => Number(v.project_id) !== pid),
        project_images: prev.project_images.filter((v) => Number(v.project_id) !== pid),
        project_documents: prev.project_documents.filter((v) => Number(v.project_id) !== pid),
        project_extensions: prev.project_extensions.filter((v) => Number(v.project_id) !== pid),
        project_bills: prev.project_bills.filter((v) => Number(v.project_id) !== pid),
        project_progress: prev.project_progress.filter((v) => Number(v.project_id) !== pid),
        building_specs: prev.building_specs.filter((v) => Number(v.project_id) !== pid),
        project_team: prev.project_team.filter((v) => Number(v.project_id) !== pid),
        project_expenditures: prev.project_expenditures.filter((v) => Number(v.project_id) !== pid),
      }));
    },
    [updateData]
  );

  // Lookups
  const getRegionName = useCallback(
    (regionId) =>
      data.regions.find((r) => Number(r.id) === Number(regionId))?.name || '—',
    [data.regions]
  );

  const getDistrictName = useCallback(
    (districtId) =>
      data.districts.find((d) => Number(d.id) === Number(districtId))?.name || '—',
    [data.districts]
  );

  const getBudgetHead = useCallback(
    (budgetHeadId) =>
      data.budget_heads.find((b) => Number(b.id) === Number(budgetHeadId)) || null,
    [data.budget_heads]
  );

  const getContractorName = useCallback(
    (contractorId) =>
      data.contractors.find((c) => Number(c.id) === Number(contractorId))?.name || '—',
    [data.contractors]
  );

  const getPmcName = useCallback(
    (pmcId) => data.pmcs.find((p) => Number(p.id) === Number(pmcId))?.name || '—',
    [data.pmcs]
  );

  const getBuildingTypeName = useCallback(
    (btId) =>
      data.building_types.find((b) => Number(b.id) === Number(btId))?.name || '—',
    [data.building_types]
  );

  return (
    <DataContext.Provider
      value={{
        data,
        toast,
        showToast,
        resetToSeed,
        getVisibleProjects,
        getMapUnitProjects,
        getVisibleMapUnits,
        getEditableMapUnits,
        saveMapUnit,
        deleteMapUnit,
        addItem,
        updateItem,
        deleteItem,
        deleteProject,
        getRegionName,
        getDistrictName,
        getBudgetHead,
        getContractorName,
        getPmcName,
        getBuildingTypeName,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
