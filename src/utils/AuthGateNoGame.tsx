import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/store';
import { resetPlayer, selectAuthorization, selectPlayerGames } from '@/reducers/PlayerSlice';
import { changeCurrentGame, resetCurrentGame } from '@/reducers/CurrentGameSlice';
import { LoadingPage } from '@/pages/LoadingPage';
import GameInvitesBlock from '@/components/GameInvitesBlock';
import { SelectInput } from '@lib/Inputs/SelectInput';
import SubmitButton from '@lib/SubmitButton';

const GameCreateEditPage = lazy(() => import('@/pages/Games/GameCreateEditPage'));

const AuthGateNoGame = () => {
  const dispatch = useAppDispatch();
  const games = useAppSelector(selectPlayerGames);
  const auth = useAppSelector(selectAuthorization);
  const [creating, setCreating] = useState(false);
  const [selectedGameExt, setSelectedGameExt] = useState('');
  const selectedGame = games.find((game) => game.ext === selectedGameExt);

  const enterGame = () => {
    if (!selectedGame) return;
    dispatch(changeCurrentGame({ auth, gameExt: selectedGame.ext }));
  };

  const logout = () => {
    localStorage.removeItem('auth');
    dispatch(resetPlayer());
    dispatch(resetCurrentGame());
    window.location.href = '/';
  };

  if (creating) {
    return (
      <div className="layout-main w-full">
        <main className="grow p-2">
          <Suspense fallback={<LoadingPage />}>
            <GameCreateEditPage keepLocation />
          </Suspense>
          <SubmitButton onClick={() => setCreating(false)}>Назад</SubmitButton>
        </main>
      </div>
    );
  }

  return (
    <div className="auth-gate-page">
      <div className="flex w-full max-w-md flex-col gap-4 p-4 text-center">
        <h1 className="text-2xl">Выбрать игру</h1>
        {games.length > 0 ? (
          <>
            <SelectInput
              className="text-left"
              label="Игра"
              options={games.map((game) => ({ key: game.ext, value: game.title }))}
              setKey={selectedGame?.ext}
              entityEdit={{ handleFieldChange: (value) => setSelectedGameExt(String(value)) }}
            />
            <SubmitButton disabled={!selectedGame} onClick={enterGame}>Войти</SubmitButton>
          </>
        ) : (
          <p>Вы ещё не участвуете ни в одной игре</p>
        )}
        <GameInvitesBlock />
        <SubmitButton onClick={() => setCreating(true)}>Создать игру</SubmitButton>
        <Link to="/notes">Личные заметки</Link>
        <SubmitButton danger onClick={logout}>Сменить аккаунт</SubmitButton>
      </div>
    </div>
  );
};

export default AuthGateNoGame;
