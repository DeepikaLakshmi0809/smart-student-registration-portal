import { createContext, useContext, useMemo, useState } from 'react';

const SESSION_KEY = 'portal-demo-admin-session';
const DemoAdminContext = createContext(null);

function readDemoSession() {
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    return parsed?.mode === 'demo' && parsed?.role === 'admin' ? parsed : null;
  } catch {
    return null;
  }
}

export function DemoAdminProvider({ children }) {
  const [demoAdmin, setDemoAdmin] = useState(readDemoSession);
  const isDemoAdmin = import.meta.env.DEV
    && demoAdmin?.mode === 'demo'
    && demoAdmin?.role === 'admin';

  const startDemoSession = (email) => {
    if (!import.meta.env.DEV) {
      throw new Error('Admin demo login is available only in the local development build.');
    }
    const session = {
      mode: 'demo',
      role: 'admin',
      email,
      name: 'Administrator'
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    setDemoAdmin(session);
  };

  const endDemoSession = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setDemoAdmin(null);
  };

  const value = useMemo(
    () => ({ demoAdmin, isDemoAdmin, startDemoSession, endDemoSession }),
    [demoAdmin, isDemoAdmin]
  );

  return <DemoAdminContext.Provider value={value}>{children}</DemoAdminContext.Provider>;
}

export function useDemoAdmin() {
  const value = useContext(DemoAdminContext);
  if (!value) throw new Error('useDemoAdmin must be used within DemoAdminProvider');
  return value;
}
