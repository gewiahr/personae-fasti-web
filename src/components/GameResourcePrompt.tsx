import { useState, type ReactNode } from 'react';
import { changeCurrentGame, selectSelectedGameExt } from '@/reducers/CurrentGameSlice';
import { selectAuthorization } from '@/reducers/PlayerSlice';
import { useAppDispatch, useAppSelector } from '@/store';
import { useApi } from '@/hooks/useApi';
import LoadingLabel from '@lib/LoadingLabel';
import SubmitButton from '@lib/SubmitButton';

type ResourceGame = { gameExt: string; title: string };

export function ChangeGamePrompt({ gameExt, title, onCancel }: ResourceGame & { onCancel: () => void }) {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuthorization);

  return (
    <div className="layout-page flex flex-col gap-4">
      <p>Переключиться на игру «{title}»?</p>
      <div className="flex gap-2">
        <SubmitButton onClick={() => dispatch(changeCurrentGame({ auth, gameExt }))}>Переключиться</SubmitButton>
        <SubmitButton onClick={onCancel}>Отмена</SubmitButton>
      </div>
    </div>
  );
}

export default function GameResourcePrompt({ type, ext, children }: {
  type: 'char' | 'npc' | 'location' | 'quest';
  ext: string;
  children: ReactNode;
}) {
  const auth = useAppSelector(selectAuthorization);
  const selectedGameExt = useAppSelector(selectSelectedGameExt);
  const query = new URLSearchParams({ type, ext }).toString();
  const [dismissedQuery, dismiss] = useState('');
  const { data, loading } = useApi.get<ResourceGame>(`/player/resource-game?${query}`, auth);

  if (loading) return <LoadingLabel />;
  if (!data || data.gameExt === selectedGameExt || dismissedQuery === query) return <>{children}</>;

  return <ChangeGamePrompt {...data} onCancel={() => dismiss(query)} />;
}
