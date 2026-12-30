import { useCallback, useEffect, useState } from 'react';
import { subscribeLocalDb } from '@/src/services/localDb';
import { getCustomerDataMode } from '@/src/services/customer/customerStorage';
import {
  fetchCustomerProfile,
  getCustomerPreferencesSync,
  getCustomerProfileSync,
} from '@/src/services/customer/customerProfileService';
import {
  fetchCustomerWalletCards,
  listCustomerWalletCardsSync,
} from '@/src/services/customer/customerWalletService';
import {
  fetchCustomerNotifications,
  listCustomerNotificationsSync,
} from '@/src/services/customer/customerNotificationService';
import type {
  CustomerNotification,
  CustomerPreferences,
  CustomerProfile,
  CustomerWalletCardView,
} from '@/src/types/customer';

export function useCustomerData(userId: string | undefined) {
  const dataMode = getCustomerDataMode();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [preferences, setPreferences] = useState<CustomerPreferences | null>(null);
  const [walletCards, setWalletCards] = useState<CustomerWalletCardView[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      setPreferences(null);
      setWalletCards([]);
      setNotifications([]);
      setLoading(false);
      return;
    }

    setError(null);
    if (dataMode === 'local') {
      try {
        setProfile(getCustomerProfileSync(userId));
        setPreferences(getCustomerPreferencesSync(userId));
        setWalletCards(listCustomerWalletCardsSync(userId));
        setNotifications(listCustomerNotificationsSync(userId));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load your customer data.');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const [p, w, n] = await Promise.all([
        fetchCustomerProfile(userId),
        fetchCustomerWalletCards(userId),
        fetchCustomerNotifications(userId),
      ]);
      setProfile(p);
      setWalletCards(w);
      setNotifications(n);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your customer data.');
    } finally {
      setLoading(false);
    }
  }, [userId, dataMode]);

  useEffect(() => {
    void reload();
    if (dataMode === 'local') {
      return subscribeLocalDb(() => {
        void reload();
      });
    }
    return undefined;
  }, [reload, dataMode]);

  const unreadCount = notifications.filter((n) => n.read_at === null).length;

  return {
    dataMode,
    profile,
    preferences,
    walletCards,
    notifications,
    unreadCount,
    loading,
    error,
    reload,
  };
}
