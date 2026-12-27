import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { toUserMessage } from '@/services/api';
import { listReports, type FeedReport } from '@/services/report';

const PAGE_SIZE = 10;

export type UseAllReports = {
  readonly reports: readonly FeedReport[];
  readonly loading: boolean;
  readonly loadingMore: boolean;
  readonly error: string | null;
  readonly hasMore: boolean;
  readonly refresh: () => void;
  readonly loadMore: () => void;
};

export function useAllReports(): UseAllReports {
  const [reports, setReports] = useState<readonly FeedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const requestId = useRef(0);
  const loadingMoreRef = useRef(false);

  const loadFirstPage = useCallback(async () => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setLoadingMore(false);
    loadingMoreRef.current = false;
    setError(null);
    try {
      const result = await listReports({ page: 1, limit: PAGE_SIZE });
      if (activeRequest !== requestId.current) return;
      
      setReports(result.items);
      setPage(result.page);
      setTotalPages(result.totalPages);
    } catch (err) {
      if (activeRequest === requestId.current) {
        setError(toUserMessage(err));
        setReports([]);
        setPage(1);
        setTotalPages(0);
      }
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadFirstPage().catch(() => {});
      return () => {
        requestId.current += 1;
      };
    }, [loadFirstPage]),
  );

  const loadMore = useCallback(() => {
    if (loading || loadingMoreRef.current || page >= totalPages) return;
    const nextPage = page + 1;
    const activeRequest = requestId.current;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setError(null);

    listReports({ page: nextPage, limit: PAGE_SIZE })
      .then(result => {
        if (activeRequest !== requestId.current) return;

        setReports(current => [...current, ...result.items]);
        setPage(result.page);
        setTotalPages(result.totalPages);
      })
      .catch(err => {
        if (activeRequest === requestId.current) setError(toUserMessage(err));
      })
      .finally(() => {
        if (activeRequest === requestId.current) {
          loadingMoreRef.current = false;
          setLoadingMore(false);
        }
      });
  }, [loading, page, totalPages]);

  return {
    reports,
    loading,
    loadingMore,
    error,
    hasMore: page < totalPages,
    refresh: loadFirstPage,
    loadMore,
  };
}
