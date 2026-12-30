import { useEffect, useState } from 'react';
import { readBillingLocalStore } from '@/src/services/billing/billingStorage';
import type { BillingLocalStore } from '@/src/types/billing';

const DB_EVENT = 'sulitngani-local-db-updated';

export function useBillingStore(): BillingLocalStore {
  const [store, setStore] = useState<BillingLocalStore>(() => readBillingLocalStore());

  useEffect(() => {
    const sync = () => setStore(readBillingLocalStore());
    window.addEventListener(DB_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(DB_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return store;
}
