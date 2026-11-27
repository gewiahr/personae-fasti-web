import { useState } from 'react';
import { resetCurrentGame } from '@/reducers/CurrentGameSlice';
import { resetPlayer, selectAuthorization, selectPlayerExt } from '@/reducers/PlayerSlice';
import { useAppDispatch, useAppSelector } from '@/store';
import { api } from '@/utils/api';
import { saveGameSelection } from '@/utils/gameApi';
import { clearCurrentSession, withSessionLock } from '@/utils/sessionAuth';

export function useLogout() {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuthorization);
  const playerExt = useAppSelector(selectPlayerExt);
  const [loggingOut, setLoggingOut] = useState(false);

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await withSessionLock(async () => {
        if (auth) {
          const controller = new AbortController();
          const timeout = window.setTimeout(() => controller.abort(), 8000);
          try {
            await api.fetch('POST', '/logout', auth, undefined, false, controller.signal);
          } finally {
            window.clearTimeout(timeout);
          }
        }
        clearCurrentSession();
      });
    } catch {
      // Local logout still works if the server or browser lock is unavailable.
    } finally {
      if (playerExt) saveGameSelection(playerExt, null);
      clearCurrentSession();
      dispatch(resetPlayer());
      dispatch(resetCurrentGame());
      window.location.href = '/';
    }
  };

  return { logout, loggingOut };
}
