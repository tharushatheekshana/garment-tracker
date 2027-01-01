import { usePathname } from 'expo-router';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

export type AppRole = 'dispatch' | 'gate' | 'receiving' | 'manager';

const ROLE_LABELS: Record<AppRole, string> = {
  dispatch: 'Dispatch Officer',
  gate: 'Gate Security',
  receiving: 'Receiving Officer',
  manager: 'Logistics Manager',
};

function roleForHomePathname(pathname: string): AppRole | null {
  if (pathname === '/' || pathname === '/index') return 'dispatch';
  if (pathname === '/gate') return 'gate';
  if (
    pathname === '/receiving' ||
    pathname === '/receiving/incoming' ||
    pathname === '/receiving/shipments'
  ) {
    return 'receiving';
  }
  if (pathname === '/manager' || pathname === '/manager/shipments') return 'manager';
  return null;
}

function initialRoleForPathname(pathname: string): AppRole {
  if (pathname.startsWith('/gate')) return 'gate';
  if (pathname.startsWith('/receiving')) return 'receiving';
  if (pathname.startsWith('/manager')) return 'manager';
  return 'dispatch';
}

type RoleContextValue = {
  role: AppRole;
  roleLabel: string;
  setRole: (role: AppRole) => void;
};

const RoleContext = createContext<RoleContextValue | null>(null);

export function RoleProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [role, setRole] = useState<AppRole>(() => initialRoleForPathname(pathname));
  const [syncedPath, setSyncedPath] = useState(pathname);

  if (pathname !== syncedPath) {
    setSyncedPath(pathname);
    const homeRole = roleForHomePathname(pathname);
    if (homeRole && homeRole !== role) {
      setRole(homeRole);
    }
  }

  const value = useMemo<RoleContextValue>(
    () => ({
      role,
      roleLabel: ROLE_LABELS[role],
      setRole,
    }),
    [role],
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return ctx;
}
