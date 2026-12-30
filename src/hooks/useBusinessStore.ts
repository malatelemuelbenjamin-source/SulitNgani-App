import { useEffect, useState } from 'react';
import { readBusinessStore, type BusinessExtStore } from '@/src/services/businessStore';
import { subscribeLocalDb } from '@/src/services/localDb';

export function useBusinessStore(): BusinessExtStore {
  const [store, setStore] = useState<BusinessExtStore>(() => readBusinessStore());

  useEffect(() => {
    const sync = () => setStore(readBusinessStore());
    sync();
    return subscribeLocalDb(sync);
  }, []);

  return store;
}
