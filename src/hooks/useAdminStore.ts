import { useEffect, useState } from 'react';
import { readAdminStore, type AdminExtStore } from '@/src/services/adminStore';
import { subscribeLocalDb } from '@/src/services/localDb';

export function useAdminStore(): AdminExtStore {
  const [store, setStore] = useState<AdminExtStore>(() => readAdminStore());

  useEffect(() => {
    const sync = () => setStore(readAdminStore());
    return subscribeLocalDb(sync);
  }, []);

  return store;
}
