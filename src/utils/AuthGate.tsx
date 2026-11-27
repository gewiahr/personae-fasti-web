import { Fragment, useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import SubmitButton from '@lib/SubmitButton';
import useTelegram from '../hooks/useTelegram';
import AuthGateNoGame from './AuthGateNoGame';
import { useAppDispatch, useAppSelector } from '../store';
import { loadPlayerGames, loginTG, loginToken, selectAuthorization, selectPlayerExt, selectPlayerGamesStatus, selectPlayerLoading, setPlayerLoading } from '../reducers/PlayerSlice';
import { changeCurrentGame, resetCurrentGame, selectCurrentGame } from '../reducers/CurrentGameSlice';
import LoadingLabel from '../components/lib/LoadingLabel';
import LoginComponent from './LoginComponent';
import useOnlineStatus from '../hooks/useOnlineStatus';

export const AuthGate = ({ children }: { children: ReactNode }) => {
  const { TMA, initDataRaw } = useTelegram();

  const dispatch = useAppDispatch();
  const { pathname } = useLocation();

  const playerExt = useAppSelector(selectPlayerExt);
  const auth = useAppSelector(selectAuthorization);
  const { game, loading: gameIsLoading, error, selectedGameExt, selectionGeneration } = useAppSelector(selectCurrentGame);
  const gamesStatus = useAppSelector(selectPlayerGamesStatus);
  const isAuthenticated = !!playerExt;
  const playerIsLoading = useAppSelector(selectPlayerLoading);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    if (!isOnline || isAuthenticated) return;

    if (TMA) {
      dispatch(loginTG({ rawData: initDataRaw })).unwrap().catch(() => undefined);
    } else if (auth) {
      dispatch(loginToken({ token: auth })).unwrap().catch(() => undefined);
    } else {
      dispatch(setPlayerLoading(false));
    }
  }, [auth, dispatch, initDataRaw, isAuthenticated, isOnline, TMA]);

  useEffect(() => {
    if (playerExt && auth && gamesStatus === 'idle') {
      dispatch(loadPlayerGames({ auth, restoreSelection: true }));
    }
  }, [auth, dispatch, gamesStatus, playerExt]);

  if (!isOnline && !isAuthenticated) return (
    <div className="auth-gate-page gap-4 text-center">
      <img className="size-24" src="/icons/pwa-192.png" alt="StoryShard" />
      <p className="text-2xl">Нет подключения</p>
      <p className="text-white">Для загрузки игровых данных требуется интернет</p>
    </div>
  );

  if (playerIsLoading) return (
    <div className="auth-gate-page">
      <LoadingLabel />
    </div>
  );

  if (!isAuthenticated) return (
    <LoginComponent />
  );

  if (pathname === '/notes' || pathname === '/notes/') return <>{children}</>;

  if (gameIsLoading || gamesStatus === 'idle' || gamesStatus === 'loading') return (
    <div className="auth-gate-page">
      <LoadingLabel />
    </div>
  );

  if (gamesStatus === 'error' || error) return (
    <div className="auth-gate-page gap-4 text-center">
      <p>{error || 'Не удалось загрузить список игр'}</p>
      <SubmitButton onClick={() => {
        if (error) dispatch(changeCurrentGame({ auth, gameExt: selectedGameExt }));
        else dispatch(loadPlayerGames({ auth, restoreSelection: true }));
      }}>Повторить</SubmitButton>
      {error && <SubmitButton onClick={() => dispatch(resetCurrentGame())}>Выбрать другую игру</SubmitButton>}
    </div>
  );

  if (!game) return <AuthGateNoGame />;

  return <Fragment key={selectionGeneration}>{children}</Fragment>;
};
