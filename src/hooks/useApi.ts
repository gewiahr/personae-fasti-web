import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../utils/api';
import type { ApiError } from '../types/api';

type ApiRequest = {
  method?: string;
  endpoint?: string;
  body?: string | null;
  authorization: string;
};

type ApiResult<T> = {
  data: T | null;
  loading: boolean;
  error?: ApiError;
  status: number;
};

function useApiCore<T>(
  { method = 'GET', endpoint = '/', body, authorization }: ApiRequest,
  skip = false,
  dependencies: unknown[] = [],
) {
  const [result, setResult] = useState<{ key: string; value: ApiResult<T> }>();
  const controller = useRef<AbortController | null>(null);
  const key = JSON.stringify([method, endpoint, body, authorization, skip, dependencies]);

  const refetch = useCallback((override: Partial<ApiRequest> = {}) => {
    if (skip) return;

    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setResult((previous) => ({
      key,
      value: { data: previous?.key === key ? previous.value.data : null, loading: true, status: 0 },
    }));

    void api.fetch<T>(
      override.method ?? method,
      override.endpoint ?? endpoint,
      override.authorization ?? authorization,
      override.body !== undefined ? override.body : body,
      false,
      request.signal,
    ).then(({ data, error, status }) => {
      if (request.signal.aborted) return;
      setResult({ key, value: { data: data ?? null, loading: false, error, status } });
    });
  }, [authorization, body, endpoint, key, method, skip]);

  useEffect(() => {
    if (skip) return;

    const activeRequests = controller;
    const request = new AbortController();
    controller.current = request;
    void api.fetch<T>(method, endpoint, authorization, body, false, request.signal)
      .then(({ data, error, status }) => {
        if (request.signal.aborted) return;
        setResult({ key, value: { data: data ?? null, loading: false, error, status } });
      });
    return () => activeRequests.current?.abort();
  }, [authorization, body, endpoint, key, method, skip]);

  const value: ApiResult<T> = result?.key === key ? result.value : { data: null, loading: !skip, status: 0 };
  return { ...value, refetch };
}

export function useApiGet<T>(
  endpoint: string,
  authorization: string,
  dependencies: unknown[] = [],
  skip = false,
) {
  return useApiCore<T>({ method: 'GET', endpoint, body: null, authorization }, skip, dependencies);
}
