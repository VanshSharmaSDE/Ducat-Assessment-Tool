import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import devApi from '../api/devApi';

const DeveloperAuthContext = createContext(null);

export function DeveloperAuthProvider({ children }) {
  const [developer, setDeveloper] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async () => {
    try {
      const res = await devApi.get('/auth/session');
      setDeveloper(res.data?.data?.developer || null);
    } catch {
      setDeveloper(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = async (email, password) => {
    const res = await devApi.post('/auth/login', { email, password });
    const data = res.data?.data;
    if (data?.csrfToken) {
      sessionStorage.setItem('dev_csrf', data.csrfToken);
    }
    if (!data?.mfaRequired && data?.developer) {
      setDeveloper(data.developer);
    }
    return data;
  };

  const verifyMfa = async (challengeToken, code) => {
    const res = await devApi.post('/auth/mfa/verify', { challengeToken, code });
    const data = res.data?.data;
    if (data?.csrfToken) {
      sessionStorage.setItem('dev_csrf', data.csrfToken);
    }
    if (data?.developer) {
      setDeveloper(data.developer);
    }
    return data;
  };

  const logout = async () => {
    try {
      await devApi.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      sessionStorage.removeItem('dev_csrf');
      setDeveloper(null);
    }
  };

  return (
    <DeveloperAuthContext.Provider
      value={{
        developer,
        loading,
        isAuthenticated: Boolean(developer),
        login,
        verifyMfa,
        logout,
        refreshSession: checkSession,
      }}
    >
      {children}
    </DeveloperAuthContext.Provider>
  );
}

export function useDeveloperAuth() {
  const ctx = useContext(DeveloperAuthContext);
  if (!ctx) {
    throw new Error('useDeveloperAuth must be used within DeveloperAuthProvider');
  }
  return ctx;
}
