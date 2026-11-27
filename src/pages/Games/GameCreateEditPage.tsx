import { useEffect, useRef, useState } from 'react';
import { LuCheck, LuUndo2 } from 'react-icons/lu';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { ChangeGamePrompt } from '@/components/GameResourcePrompt';
import { captureGameRequestScope, gamePath } from '@/utils/gameApi';
import Icon from '@/components/icons/Icon';
import { useNotifications } from '@/context/NotificationContext';
import { useApi } from '@/hooks/useApi';
import { changeCurrentGame, refreshCurrentGame, selectSelectedGameExt, updateGameSettings, startNewSession, removeLastSession, editSession, revokeInvite } from '@/reducers/CurrentGameSlice';
import { loadPlayerGames, selectAuthorization, selectPlayerExt } from '@/reducers/PlayerSlice';
import { useAppDispatch, useAppSelector } from '@/store';
import type { GameFull, SessionEdit } from '@/types/game';
import type { PlayerBrief } from '@/types/player';
import { api } from '@/utils/api';
import ConfirmButton from '@lib/ConfirmButton';
import FoldableCategory from '@lib/FoldableCategory';
import { InputField } from '@lib/Inputs/InputField';
import { ListInput, type ListInputItem } from '@lib/Inputs/ListInput';
import SubmitButton from '@lib/SubmitButton';
import { ToggleSwitch } from '@lib/ToggleSwitch';
import { LoadingPage } from '../LoadingPage';

const GameCreateEditPage = ({ keepLocation = false }: { keepLocation?: boolean }) => {
  const { ext } = useParams();
  return <GameEditor key={keepLocation ? 'new' : ext} ext={keepLocation ? undefined : ext} keepLocation={keepLocation} />;
};

const GameEditor = ({ ext, keepLocation }: { ext?: string; keepLocation: boolean }) => {
  const navigate = useNavigate();
  const newGame = !ext;

  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuthorization);
  const playerExt = useAppSelector(selectPlayerExt);
  const selectedGameExt = useAppSelector(selectSelectedGameExt);
  const [dismissed, setDismissed] = useState(false);

  const { addNotification } = useNotifications();

  const [game, setGame] = useState<GameFull>({title: ''} as GameFull);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>("");
  const { data: pageData, refetch: refetchPageData, error: pageError, loading } = useApi.get<GameFull>(gamePath(ext ?? ''), auth, [], newGame);

  const sessions = [...(game.sessions ?? [])].sort((first, second) => second.number - first.number);
  const [sessionEditItem, setSessionEditItem] = useState<SessionEdit | null>(null);

  const sessionEditNameRef = useRef<HTMLInputElement>(null);
  const sessionEditDateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pageData) {
      setGame(pageData);
    };
  }, [pageData]);

  useEffect(() => {
    if (!newGame && !sessionEditDateRef.current) sessionEditNameRef.current?.focus();
    if (newGame) sessionEditNameRef.current?.focus();
  }, [sessionEditItem]);

  const handleFieldChange = (value: string, field?: string) => {
    if (!field) return
    setGame(prev => prev ? { ...prev, [field]: value } : { title: "" } as GameFull);
    setError("");
  };

  const saveEdited = async (editedGame: GameFull) => {
    if (!editedGame.title.trim() || saving) return;
    const isCurrent = captureGameRequestScope();
    setSaving(true);
    setError('');
    try {
      const { data, error } = newGame
        ? await api.post<GameFull>('/game', auth, { title: editedGame.title })
        : await api.put<GameFull>(gamePath(editedGame.ext), auth, { title: editedGame.title });
      if (error || !data) throw new Error(error?.message || 'Не удалось сохранить игру');

      if (!newGame) {
        if (isCurrent()) {
          await dispatch(updateGameSettings({ auth, gameExt: editedGame.ext, settings: editedGame.settings })).unwrap();
          await dispatch(refreshCurrentGame({ auth, gameExt: editedGame.ext })).unwrap();
          if (isCurrent()) navigate('/settings');
        }
        return;
      }

      dispatch(loadPlayerGames({ auth }));
      if (isCurrent()) {
        if (!keepLocation) navigate(`/games/${encodeURIComponent(data.ext)}/edit`);
        dispatch(changeCurrentGame({ auth, gameExt: data.ext }));
      }
    } catch (error) {
      if (isCurrent()) {
        const message = error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : 'Не удалось сохранить игру';
        setError(message);
      }
    } finally {
      if (isCurrent()) setSaving(false);
    }
  };

  const handleInvite = async (username: string) => {
    const isCurrent = captureGameRequestScope();
    const { error } = await api.post(gamePath(game.ext, `/invite/${encodeURIComponent(username)}`), auth, null);
    if (!isCurrent()) return '';
    if (error) {
      addNotification(error.message, 'error');      
      return "ошибка";
    };

    refetchPageData();
    return "приглашен(a)"; 
  };

  const handleNewSession = () => {
    const isCurrent = captureGameRequestScope();
    dispatch(startNewSession({ auth, gameExt: game.ext }))
      .unwrap()
      .then(() => {
        if (!isCurrent()) return;
        addNotification('Началась новая сессия', 'success');
        refetchPageData();
      }).catch((e: any) => {
        if (!isCurrent()) return;
        addNotification(e.message, 'error');
      });
  };

  const handleDeleteSession = () => {
    const isCurrent = captureGameRequestScope();
    dispatch(removeLastSession({ auth, gameExt: game.ext }))
      .unwrap()
      .then(() => {
        if (!isCurrent()) return;
        addNotification('Последняя сессия удалена', 'info');
        refetchPageData();
      }).catch((e: any) => {
        if (!isCurrent()) return;
        addNotification(e.message, 'error');
      }); 
  };

  const handleEditSession = async (sessionIndex: number) => {
    if (sessionEditItem === null) return false;
    const isCurrent = captureGameRequestScope();

    const sessionStartTime = new Date(sessionEditItem.startTime).valueOf();
    const sessionEndTime = new Date(sessions[sessionIndex]?.endTime).valueOf();

    if (sessionStartTime < new Date(sessions[sessionIndex+2]?.endTime).valueOf()) {
      addNotification(`Сессия не может начинаться раньше предыдущей (не раньше ${new Date(sessions[sessionIndex+2]?.endTime).toLocaleString()})`, 'warning');
      return false;
    } else if (sessionEndTime != 0 && sessionStartTime > sessionEndTime) {
      addNotification(`Сессия не может начинаться позже следующей (не позже ${new Date(sessions[sessionIndex]?.endTime).toLocaleString()}})`, 'warning');
      return false;
    }

    var sessionStartTimeString = "";
    // TODO: make prehistory sessions with meaningful time
    if (sessionEditItem.number > 0) {
      try {
        sessionStartTimeString = dayjs(sessionEditItem.startTime).utc().toISOString()
      } catch (e: any) {
        addNotification('Неверная дата', 'error');
        return false; 
      }
    } 

    try {
      await dispatch(editSession({ auth, gameExt: game.ext, sessionUpdate: { ...sessionEditItem, startTime: sessionStartTimeString } })).unwrap()
    } catch (e: any) {
      if (isCurrent()) addNotification(e.message, 'error');
      return false;
    }

    if (!isCurrent()) return false;
    addNotification('Сессия изменена', 'success');
    refetchPageData();
    return true;
  };

  const handleOnDeleteFromPlayersList = async (player: PlayerBrief, invite: boolean = false) => {
    if (invite) {
      const isCurrent = captureGameRequestScope();
      try {
        await dispatch(revokeInvite({ auth, gameExt: game.ext, username: player.username })).unwrap()
        if (!isCurrent()) return false;
        addNotification('Приглашение отозвано', 'success');
        refetchPageData();
        return true
      } catch (e: any) {
        if (isCurrent()) addNotification(e.message, 'error');
        return false
      }
    }

    return false
  };

  const toDateTimeLocal = (isoString?: string) => {
    if (!isoString) return '';
    return dayjs.utc(isoString).local().format('YYYY-MM-DDTHH:mm');
  };

  if (ext && ext !== selectedGameExt && pageData?.ext === ext) {
    if (dismissed) return <p className="layout-page">Данные игры не открыты</p>;
    return <ChangeGamePrompt gameExt={ext} title={pageData.title} onCancel={() => setDismissed(true)} />;
  }

  return (
    <div className='layout-page'>
      {!newGame && (loading && !pageData || pageData && game.ext !== ext) ? (
        <LoadingPage />
      ) : !newGame && (pageError || !pageData) ? (
        <p>Данные недоступны</p>
      ) : !newGame && game.gmExt !== playerExt ? (
        <p>Редактирование доступно мастеру игры</p>
      ) : (
        <>
          <div className='flex flex-col'>
            <InputField
              className="mb-4"
              label={`Название игры`}
              value={game?.title}
              entityEdit={({ fieldName: 'title', handleFieldChange })}
              error={error || ""}
            />

            {!newGame && <ListInput
              label='Игроки'
              addButtonLabel='Добавить игрока'
              setOptions={game.players.map((p) => { return { key: p.ext, value: p.username, onDelete: p.ext === playerExt ? undefined : async () => await handleOnDeleteFromPlayersList(p) } as ListInputItem })
                                           .concat(game.invites.map((i) => { return { key: i.ext, value: i.username, status: "приглашен(-а)", onDelete: async () => await handleOnDeleteFromPlayersList(i, true) } as ListInputItem }))
                                           .sort((a, b) => a.value.localeCompare(b.value))}
              onAdd={(username) => handleInvite(username)}
              onAddLabel='Пригласить'
              onAddStatus='отправка...'
            />}

            {game && !newGame && <>
              <FoldableCategory key="sessions_settings" title={`Сессии: ${sessions.filter((s) => s.number > 0).length}`}>
                <div className='flex gap-2'>
                  <ConfirmButton className='w-full mb-6' children={"Новая сессия"} onClickConfirm={() => handleNewSession()} />
                  {(sessions.filter((s) => s.number > 0).length > 0) ? <ConfirmButton className='w-full mb-6' children={"Удалить"} onClickConfirm={() => handleDeleteSession()} /> : undefined}
                </div>
                {sessions.length <= 0 ? <div className='flex flex-col gap-4 justify-center items-center text-center'>
                  <p className='italic'>В игре пока нет ни одной сессии</p>
                </div> : <div className='flex flex-col gap-4'>
                  {sessions.map((session, i) => <div key={`gamecreateeditpage_sessionslist_session${session.number}`}>
                    {session.number == Number(sessionEditItem?.number) ? <div className='flex flex-col gap-2'>
                        <InputField 
                          key={`gamecreateeditpage_sessionedit_inputfield_name`}
                          inputRef={sessionEditNameRef}
                          value={sessionEditItem?.name} 
                          entityEdit={{ handleFieldChange: (value) => setSessionEditItem({...sessionEditItem!, name: value}) }} 
                          label={session.number > 0 ? `Сессия ${session.number}` : `Предыстория`} 
                        />
                        <div className='flex gap-2 justify-between items-center'>
                          {i !== sessions.length - 1 ? <InputField
                            key={`gamecreateeditpage_sessionedit_inputfield_startdate`}
                            htmlType='datetime-local'
                            inputRef={sessionEditDateRef}
                            label='Начало сессии'
                            error={sessionEditItem?.error}
                            value={sessionEditItem?.startTime} 
                            entityEdit={{ handleFieldChange: (value) => setSessionEditItem({...sessionEditItem!, startTime: value, error: undefined }) }} // dayjs(value).utc().toISOString()
                          /> : <></>}
                          <div className='flex gap-4'>
                            <LuCheck className='icon-button-accented' size={24} onClick={async () => { if (await handleEditSession(i)) { setSessionEditItem(null) } else setSessionEditItem({...sessionEditItem!, error: 'Неверная дата' }) }} />
                            <LuUndo2 className='icon-button-accented' size={24} onClick={() => setSessionEditItem(null)} />                   
                          </div>                       
                        </div>
                      </div> : <div className='flex flex-1 gap-6 justify-between items-center'>
                      <div className='flex gap-2 items-center'>
                        <p className={`w-4 ${session.number <= 0 ? '' : ''}`}>{session.number > 0 ? session.number : ''}</p>
                        <p className={`${session.name == "" ? 'italic text-(--color-text-gray)' : '' }`}>{session.name == "" ? session.number > 0 ? `Сессия #${session.number}` : `Предыстория` : session.name}</p>
                      </div> 
                      <div className='flex gap-6'>
                        <p>{sessions[i+1]?.endTime != null ? dayjs.utc(sessions[i+1].endTime).local().format('DD.MM.YY') : ''}</p>
                        <Icon name='edit' className='icon-button-accented' onClick={() => { setSessionEditItem({...session, startTime: toDateTimeLocal(sessions[i+1]?.endTime) }) }} />
                      </div>
                    </div>}
                  </div>)}  
                </div>}
                <div>

                </div>
              </FoldableCategory>

              <ToggleSwitch
                key={"gamesettings_alloweditrecord"}
                label='Разрешить редактировать записи других игроков'
                labelPosition='right'
                setValue={game.settings.allowAllEditRecords}
                entityEdit={{ handleFieldChange: (value) => setGame({ ...game, settings: { ...game.settings, allowAllEditRecords: value as boolean } }) }}
              />
            </>}

            <SubmitButton 
              className='mt-6'
              disabled={saving || !game.title.trim()}
              onClick={() => { if (!game || game?.title == "") return; saveEdited(game) }}              
            >
              {game.title == "" ? "Введите название игры" : game.ext ? "Применить" : "Создать"}
            </SubmitButton>
          </div>
        </>
      )}
    </div>
  );
};

export default GameCreateEditPage;
