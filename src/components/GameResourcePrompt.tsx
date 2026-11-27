import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { GameSwitchPage } from '@/pages/GameSwitchPage';
import { changeCurrentGame, selectSelectedGameExt } from '@/reducers/CurrentGameSlice';
import { selectAuthorization } from '@/reducers/PlayerSlice';
import { useAppDispatch, useAppSelector } from '@/store';
import { useApiGet } from '@/hooks/useApi';
import LoadingLabel from '@lib/LoadingLabel';

type ResourceGame = { gameExt: string; title: string };

export function ChangeGamePrompt({ gameExt, title, onCancel }: ResourceGame & { onCancel: () => void }) {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuthorization);

  return (
    <GameSwitchPage
      title={title}
      onSwitch={() => dispatch(changeCurrentGame({ auth, gameExt }))}
      onCancel={onCancel}
    />
  );
}

export default function GameResourcePrompt({ type, ext, children }: {
  type: 'char' | 'npc' | 'location' | 'quest';
  ext: string;
  children: ReactNode;
}) {
  const auth = useAppSelector(selectAuthorization);
  const navigate = useNavigate();
  const selectedGameExt = useAppSelector(selectSelectedGameExt);
  const query = new URLSearchParams({ type, ext }).toString();
  const { data, loading } = useApiGet<ResourceGame>(`/player/resource-game?${query}`, auth);

  if (loading) return <LoadingLabel />;
  if (!data || data.gameExt === selectedGameExt) return <>{children}</>;

  const listPath = { char: '/chars', npc: '/npcs', location: '/locations', quest: '/quests' }[type];
  return <ChangeGamePrompt {...data} onCancel={() => navigate(listPath)} />;
}
