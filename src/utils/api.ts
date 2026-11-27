import { config } from './config';
import type { ApiResponse, ApiError } from '../types/api';

export const api = {
  get: async <T = unknown>(
    endpoint: string,
    authorization: string
  ): Promise<ApiResponse<T>> => {
    return makeRequest<T>(endpoint, 'GET', authorization);
  },

  post: async <T = unknown>(
    endpoint: string,
    authorization: string,
    body: unknown,
    imageBody?: boolean
  ): Promise<ApiResponse<T>> => {
    return makeRequest<T>(endpoint, 'POST', authorization, body, imageBody);
  },

  put: async <T = unknown>(
    endpoint: string,
    authorization: string,
    body: unknown,
    imageBody?: boolean
  ): Promise<ApiResponse<T>> => {
    return makeRequest<T>(endpoint, 'PUT', authorization, body, imageBody);
  },

  patch: async <T = unknown>(
    endpoint: string,
    authorization: string,
    body: unknown,
    imageBody?: boolean
  ): Promise<ApiResponse<T>> => {
    return makeRequest<T>(endpoint, 'PATCH', authorization, body, imageBody);
  },

  delete: async <T = unknown>(
    endpoint: string,
    authorization: string
  ): Promise<ApiResponse<T>> => {
    return makeRequest<T>(endpoint, 'DELETE', authorization);
  },

  fetch: async <T = unknown>(
    method: string,
    endpoint: string,
    authorization: string,
    body?: unknown,
    imageBody?: boolean,
    signal?: AbortSignal,
  ): Promise<ApiResponse<T>> => {
    return makeRequest<T>(endpoint, method, authorization, body, imageBody, signal);
  },
};

async function makeRequest<T>(
  endpoint: string,
  method: string,
  authorization: string,
  body?: unknown,
  imageBody: boolean = false,
  signal?: AbortSignal,
): Promise<ApiResponse<T>> {
  try {
    const headers: Record<string, string> = {};
    if (authorization) {
      headers.Authorization = authorization;
    }
    const response = await fetch(`${config.apiBaseUrl}${endpoint}`, {
      method,
      headers,
      signal,
      body: !body || method == 'GET' ? null : imageBody && body instanceof FormData ? body : JSON.stringify(body),
    });

    const raw = await response.text();
    if (!response.ok) {
      let data: ApiError['data'];
      try {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') data = parsed as ApiError['data'];
      } catch {
        // Keep the HTTP status for responses outside the JSON API.
      }
      return {
        status: response.status,
        error: { status: response.status, message: data?.error || response.statusText || 'Ошибка запроса', data },
      };
    }

    return { data: raw ? JSON.parse(raw) as T : undefined, status: response.status };
  } catch (err) {
    const error: ApiError = {
      message: err instanceof Error ? err.message : 'Unknown error occurred',
    };
    return { error, status: 500 };
  }
}
