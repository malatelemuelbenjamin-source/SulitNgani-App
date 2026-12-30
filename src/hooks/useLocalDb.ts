import { useEffect, useState } from 'react';
import { readLocalDb, subscribeLocalDb, type LocalDatabase } from '@/src/services/localDb';

export function useLocalDb(): LocalDatabase {
  const [db, setDb] = useState<LocalDatabase>(() => readLocalDb());

  useEffect(() => {
    const sync = () => setDb(readLocalDb());
    const unsub = subscribeLocalDb(sync);
    return unsub;
  }, []);

  return db;
}
