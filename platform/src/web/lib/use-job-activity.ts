import { useApi, type Page } from './api';
import type { Job } from './tasks';

const ACTIVE = 'queued,running,reconciliation_required';

/** Active work in one request. Live job events refresh it; polling is only a fallback. */
export function useJobActivity(enabled = true) {
  const active = useApi<Page<Job>>(
    `/jobs?status=${ACTIVE}&archived=false&pageSize=12`,
    enabled,
    15000,
  );
  return {
    items: active.data?.items ?? [],
    total: active.data ? active.data.total : null,
    isLoading: active.isLoading,
    error: active.error,
    refetch: () => active.refetch(),
  };
}
