import React, { createContext, useContext, useState, useCallback } from 'react';
import seedData from '@shared/msphc-seed.json';
import { normalizeUserRole } from '../config/rolePermissions';

const AuthContext = createContext(null);
const DATASET_STORAGE_KEY = 'msphc_dataset_v2';

function readLoginUsers() {
  const seedById = new Map((seedData.users || []).map((user) => [user.user_id, user]));
  try {
    const raw = localStorage.getItem(DATASET_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed?.users) && parsed.users.length) {
      return parsed.users.map((user) => {
        const seeded = seedById.get(user.user_id);
        if (!seeded) return user;
        return {
          ...user,
          region_id: seeded.region_id ?? user.region_id,
          designation: seeded.designation || user.designation,
          password: user.password || seeded.password,
          role: seeded.role || user.role,
          user_type: seeded.user_type ?? user.user_type ?? null,
        };
      });
    }
  } catch {
    // Fall back to the seed accounts
  }
  return seedData.users;
}

function readSession() {
  try {
    const userRole = localStorage.getItem('user_role');
    const userId = localStorage.getItem('user_id');
    const rawUser = localStorage.getItem('currentUser');
    if (userRole && userId && rawUser) {
      const currentUser = JSON.parse(rawUser);
      const live = readLoginUsers().find((u) => u.user_id === userId);
      if (live) {
        const refreshed = {
          ...currentUser,
          region_id: live.region_id ?? currentUser.region_id,
          designation: live.designation || currentUser.designation,
          user_type: live.user_type ?? currentUser.user_type,
          full_name: live.full_name || currentUser.full_name,
          role: live.role || currentUser.role,
        };
        const normalizedRole = normalizeUserRole(refreshed);
        refreshed.normalized_role = normalizedRole;
        localStorage.setItem('currentUser', JSON.stringify(refreshed));
        localStorage.setItem('user_role', normalizedRole);
        return { userRole: normalizedRole, userId, currentUser: refreshed };
      }
      // Remap legacy session roles (IT Admin, Accounts Clerk, etc.) to HQ/Regional.
      const normalizedRole = normalizeUserRole(currentUser) || userRole;
      if (normalizedRole !== userRole) {
        localStorage.setItem('user_role', normalizedRole);
      }
      return { userRole: normalizedRole, userId, currentUser };
    }
  } catch {
    // Ignore malformed session
  }
  return { userRole: null, userId: null, currentUser: null };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readSession());

  const login = useCallback((userIdInput, passwordInput) => {
    const trimmedId = (userIdInput || '').trim();
    const password = passwordInput || '';

    if (!trimmedId) {
      return { ok: false, error: 'User ID is required.' };
    }
    if (!password) {
      return { ok: false, error: 'Password is required.' };
    }

    const matchedUser = readLoginUsers().find(
      (u) => u.user_id.toLowerCase() === trimmedId.toLowerCase()
    );

    if (!matchedUser) {
      return { ok: false, error: 'Invalid User ID. User not found.' };
    }

    if (matchedUser.active === false) {
      return { ok: false, error: 'This account is inactive.' };
    }

    if (password !== matchedUser.password) {
      return { ok: false, error: 'Invalid password. Please try again.' };
    }

    const normalizedRole = normalizeUserRole(matchedUser);
    const safeUser = {
      user_id: matchedUser.user_id,
      full_name: matchedUser.full_name,
      role: matchedUser.role,
      user_type: matchedUser.user_type,
      region_id: matchedUser.region_id,
      designation: matchedUser.designation,
      email: matchedUser.email,
      normalized_role: normalizedRole,
    };

    localStorage.setItem('user_role', normalizedRole);
    localStorage.setItem('user_id', matchedUser.user_id);
    localStorage.setItem('currentUser', JSON.stringify(safeUser));

    setSession({
      userRole: normalizedRole,
      userId: matchedUser.user_id,
      currentUser: safeUser,
    });

    return { ok: true, user: safeUser, userRole: normalizedRole };
  }, []);

  // Logout clears ONLY session keys, never the edited dataset in localStorage
  const logout = useCallback(() => {
    localStorage.removeItem('user_role');
    localStorage.removeItem('user_id');
    localStorage.removeItem('currentUser');
    setSession({ userRole: null, userId: null, currentUser: null });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...session,
        isAuthenticated: Boolean(session.userRole && session.userId && session.currentUser),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
