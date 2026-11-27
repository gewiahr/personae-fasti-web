const SESSION_KEY = 'storyshard:auth-session';
const LOCK_NAME = 'storyshard:auth-session';

export async function withSessionLock<T>(action: () => Promise<T>): Promise<T> {
  if (!navigator.locks) throw new Error('Браузер не поддерживает безопасное обновление сессии');
  return navigator.locks.request(LOCK_NAME, action);
}

export function initialAuthorization(): string {
  const session = localStorage.getItem(SESSION_KEY);
  const tabSession = sessionStorage.getItem(SESSION_KEY);
  if (tabSession && session !== tabSession) return '';
  if (session && !tabSession) sessionStorage.setItem(SESSION_KEY, session);
  return localStorage.getItem('auth') || '';
}

export function saveNewSession(authorization: string, session: string): void {
  sessionStorage.setItem(SESSION_KEY, session);
  localStorage.setItem(SESSION_KEY, session);
  localStorage.setItem('auth', authorization);
}

export function sessionMatches(session: string): boolean {
  return currentSessionMatches() && sessionStorage.getItem(SESSION_KEY) === session;
}

export function currentSessionMatches(): boolean {
  const tabSession = sessionStorage.getItem(SESSION_KEY);
  const session = localStorage.getItem(SESSION_KEY);
  if (!tabSession && !session) return Boolean(localStorage.getItem('auth'));
  return tabSession === session;
}

export function isSessionChange(event: StorageEvent): boolean {
  return event.key === SESSION_KEY && !currentSessionMatches();
}

export function currentAuthorization(fallback: string): string {
  if (!currentSessionMatches()) return '';
  return localStorage.getItem('auth') || fallback;
}

export function clearCurrentSession(): void {
  if (currentSessionMatches()) {
    localStorage.removeItem('auth');
    localStorage.removeItem(SESSION_KEY);
  }
  sessionStorage.removeItem(SESSION_KEY);
}
