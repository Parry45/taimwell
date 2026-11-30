import { createContext, ReactNode, useContext } from 'react';
import type { Profile } from './profile';

export interface Account {
  userId: string;
  email: string;
  metaName: string | null;
  admin: boolean;
  profile: Profile | null;
  refreshProfile: () => void;
}

const Ctx = createContext<Account>({ userId: '', email: '', metaName: null, admin: false, profile: null, refreshProfile: () => {} });

export function AccountProvider({ value, children }: { value: Account; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAccount = () => useContext(Ctx);
