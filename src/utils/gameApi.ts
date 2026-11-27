import store, { type RootState } from '@/store';

export function gamePath(gameExt: string, path = '') {
  return `/game/${encodeURIComponent(gameExt)}${path}`;
}

export function captureGameRequestScope(readState: () => RootState = store.getState) {
  const { player, currentGame } = readState();
  return () => {
    const state = readState();
    return state.player.ext === player.ext && state.player.token === player.token &&
      state.currentGame.selectionGeneration === currentGame.selectionGeneration;
  };
}

function selectionKey(playerExt: string) {
  return `storyshard:selected-game:${playerExt}`;
}

export function readGameSelection(playerExt: string): string | null {
  try {
    return localStorage.getItem(selectionKey(playerExt));
  } catch {
    return null;
  }
}

export function saveGameSelection(playerExt: string, gameExt: string | null) {
  try {
    if (gameExt) localStorage.setItem(selectionKey(playerExt), gameExt);
    else localStorage.removeItem(selectionKey(playerExt));
  } catch {
    // The selection remains available in Redux when browser storage is unavailable.
  }
}
