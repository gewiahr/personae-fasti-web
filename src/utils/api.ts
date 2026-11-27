import { config } from './config';
import type { ApiResponse, ApiError } from '../types/api';
import { clearCurrentSession, currentAuthorization, currentSessionMatches, sessionMatches, withSessionLock } from './sessionAuth';

export const AUTHORIZATION_ERROR = 'Авторизация не удалась. Обновите страницу.';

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
    const request = (token: string) => fetch(`${config.apiBaseUrl}${endpoint}`, {
      method,
      headers: token ? { Authorization: token } : {},
      credentials: 'include',
      signal,
      body: !body || method == 'GET' ? null : imageBody && body instanceof FormData ? body : JSON.stringify(body),
    });

    let token = authorization ? currentAuthorization(authorization) : '';
    if (authorization && !token) return { status: 401, error: { status: 401, message: AUTHORIZATION_ERROR } };
    let response = await request(token);
    if (response.status === 401 && authorization && endpoint !== '/logout') {
      const refreshed = await withSessionLock(async () => {
        if (signal?.aborted || !currentSessionMatches()) return '';
        const latest = currentAuthorization('');
        if (!latest) return '';
        if (latest !== token) return latest;
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 10000);
        let result: Response;
        try {
          result = await fetch(`${config.apiBaseUrl}/refresh`, { method: 'POST', credentials: 'include', signal: controller.signal });
        } finally {
          window.clearTimeout(timeout);
        }
        if (result.status === 401) {
          clearCurrentSession();
          return '';
        }
        if (!result.ok) throw new Error('Не удалось обновить авторизацию');
        const payload: unknown = await result.json();
        if (!payload || typeof payload !== 'object' || !('authorization' in payload) || typeof payload.authorization !== 'string' || !payload.authorization || !('sessionExt' in payload) || typeof payload.sessionExt !== 'string' || !sessionMatches(payload.sessionExt)) {
          throw new Error('Не удалось обновить авторизацию');
        }
        if (!currentSessionMatches()) return '';
        localStorage.setItem('auth', payload.authorization);
        return payload.authorization;
      });
      if (!refreshed) return { status: 401, error: { status: 401, message: AUTHORIZATION_ERROR } };
      token = refreshed;
      response = await request(token);
    }

    const raw = await response.text();
    if (!response.ok) {
      let data: ApiError['data'];
      try {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') data = parsed as ApiError['data'];
      } catch {
        // Keep the HTTP status for responses outside the JSON API.
      }
      if (response.status === 401 && authorization) {
        try {
          if (currentSessionMatches() && localStorage.getItem('auth') === token) clearCurrentSession();
        } catch {
          // Storage may be unavailable; keep the original HTTP error.
        }
        return {
          status: response.status,
          error: { status: response.status, message: AUTHORIZATION_ERROR, data },
        };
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
