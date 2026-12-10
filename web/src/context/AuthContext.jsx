import React, { createContext, useContext, useState, useCallback } from 'react';
import seedData from '@shared/msphc-seed.json';
import { normalizeUserRole } from '../config/rolePermissions';

const AuthContext = createContext(null);

function readSession() {
  try {
    const userRole = localStorage.getItem('user_role');
    const userId = localStorage.getItem('user_id');
    const rawUser = localStorage.getItem('currentUser');
    if (userRole && userId && rawUser) {
      return {
        userRole,
        userId,
        currentUser: JSON.parse(rawUser),
      };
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

    const matchedUser = seedData.users.find(
      (u) => u.user_id.toLowerCase() === trimmedId.toLowerCase()
    );

    if (!matchedUser) {
      return { ok: false, error: 'Invalid User ID. User not found.' };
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
