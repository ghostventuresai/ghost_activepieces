import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { healthQueries } from '../hooks/health-hooks';

export const useSecurityAdvisoryStore = create<StoreState>()(
  persist(
    (set) => ({
      seenIds: [],
      dismissedIds: [],
      markSeen: (ids) =>
        set((state) => ({
          seenIds: Array.from(new Set([...state.seenIds, ...ids])),
          dismissedIds: Array.from(new Set([...state.dismissedIds, ...ids])),
        })),
      markDismissed: (ids) =>
        set((state) => ({
          dismissedIds: Array.from(new Set([...state.dismissedIds, ...ids])),
        })),
      pruneToLive: (liveIds) =>
        set((state) => {
          const live = new Set(liveIds);
          return {
            seenIds: state.seenIds.filter((id) => live.has(id)),
            dismissedIds: state.dismissedIds.filter((id) => live.has(id)),
          };
        }),
    }),
    { name: 'ap_security_advisory_state' },
  ),
);

export const useUnseenSecurityAdvisories = () => {
  const { data } = healthQueries.useSecurityAdvisories();
  const seenIds = useSecurityAdvisoryStore((s) => s.seenIds);
  const pruneToLive = useSecurityAdvisoryStore((s) => s.pruneToLive);

  useEffect(() => {
    if (!data) return;
    pruneToLive(data.advisories.map((a) => a.id));
  }, [data, pruneToLive]);

  return useMemo(
    () =>
      (data?.advisories ?? []).filter(
        (a) =>
          (a.severity === 'high' || a.severity === 'critical') &&
          !seenIds.includes(a.id),
      ),
    [data, seenIds],
  );
};

type StoreState = {
  seenIds: string[];
  dismissedIds: string[];
  markSeen: (ids: string[]) => void;
  markDismissed: (ids: string[]) => void;
  pruneToLive: (liveIds: string[]) => void;
};
