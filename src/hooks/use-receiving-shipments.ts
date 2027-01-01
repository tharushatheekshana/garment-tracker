import { useCallback, useEffect, useState } from 'react';

import { loadAuthToken } from '@/services/api-client';
import { receivingApi } from '@/services/receiving-api';
import type {
  ReceivingFilter,
  ReceivingShipmentDto,
  ReceivingShipmentsResponse,
} from '@/types/receiving';

let cachedResponse: ReceivingShipmentsResponse | null = null;
let cacheVersion = 0;
const listeners = new Set<() => void>();

export function getCachedReceivingShipment(id?: string | string[]): ReceivingShipmentDto | null {
  const normalized = (Array.isArray(id) ? id[0] : id)?.trim().toUpperCase();
  if (!normalized || !cachedResponse) return null;
  if (cachedResponse.featured?.id === normalized) return cachedResponse.featured;
  return cachedResponse.shipments.find((item) => item.id === normalized) ?? null;
}

export function invalidateReceivingCache(): void {
  cachedResponse = null;
  cacheVersion += 1;
  listeners.forEach((listener) => listener());
}

export function useReceivingShipments(options?: {
  filter?: ReceivingFilter;
  query?: string;
}) {
  const filter = options?.filter ?? 'all';
  const query = options?.query ?? '';
  const [version, setVersion] = useState(cacheVersion);
  const [data, setData] = useState<ReceivingShipmentsResponse | null>(() =>
    filter === 'all' && !query.trim() ? cachedResponse : null,
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onInvalidate = () => setVersion(cacheVersion);
    listeners.add(onInvalidate);
    return () => {
      listeners.delete(onInvalidate);
    };
  }, []);

  const refresh = useCallback(async () => {
    const token = await loadAuthToken();
    if (!token) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await receivingApi.listShipments({ filter, query });
      if (filter === 'all' && !query.trim()) {
        cachedResponse = response;
      }
      setData(response);
    } catch {
      // Keep cached data or allow UI to fall back to local mock records when offline.
    } finally {
      setLoading(false);
    }
  }, [filter, query]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      () => {
        if (active) {
          void refresh();
        }
      },
      query.trim() ? 150 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [refresh, query, version]);

  return { data, loading, refresh };
}
