import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AppDispatch, RootState } from '@/store';
import type { GameBrief, GameFull, GameSettings, Session, SessionEdit } from '@/types/game';
import type { GameImageQuota } from '@/types/image';
import type { PlayerBrief } from '@/types/player';
import type { QuestBrief } from '@/types/quest';
import type { NewRecord, Record } from '@/types/record';
import type { SuggestionData } from '@/types/suggestion';
import { api } from '@/utils/api';
import { loadPlayerGames } from './PlayerSlice';
import { captureGameRequestScope, gamePath, readGameSelection, saveGameSelection } from '@/utils/gameApi';

type GameRequest = { auth: string; gameExt: string };
type GameData = {
  records: Record[];
  quests: QuestBrief[];
  suggestions: SuggestionData;
  imageQuota: GameImageQuota | null;
};

export type CurrentGameData = GameData & {
  selectedGameExt: string;
  selectionGeneration: number;
  game: GameBrief | null;
  settings: GameSettings | null;
  loading: boolean;
  error: string | null;
  sessions: Session[];
  players: PlayerBrief[];
  requests: Partial<RecordRequests>;
  detailsRequestId: string | null;
};

type RecordRequests = { [Key in keyof GameData]: string };
type GameDataUpdate = { [Key in keyof GameData]: { key: Key; value: GameData[Key] } }[keyof GameData];
const gameThunk = createAsyncThunk.withTypes<{ state: RootState; dispatch: AppDispatch }>();

const initialState: CurrentGameData = {
  selectedGameExt: '',
  selectionGeneration: 0,
  game: null,
  settings: null,
  loading: false,
  error: null,
  records: [],
  sessions: [],
  players: [],
  quests: [],
  suggestions: { entities: [] },
  imageQuota: null,
  requests: {},
  detailsRequestId: null,
};

function clearUnavailableGame(dispatch: AppDispatch, auth: string, playerExt: string, gameExt: string) {
  if (readGameSelection(playerExt) === gameExt) saveGameSelection(playerExt, null);
  dispatch(resetCurrentGame());
  dispatch(loadPlayerGames({ auth }));
}

export const changeCurrentGame = gameThunk(
  'changeCurrentGame',
  async (params: GameRequest, { dispatch, getState, signal }) => {
    const { auth, gameExt } = params;
    const player = getState().player;
    if (!player.ext || player.token !== auth || !gameExt) return;
    dispatch(beginSelection(gameExt));
    const isCurrent = captureGameRequestScope(getState);
    const { data, error, status } = await api.fetch<GameFull>('GET', gamePath(gameExt), auth, undefined, false, signal);
    if (!isCurrent()) return;

    if (status === 404) {
      clearUnavailableGame(dispatch, auth, player.ext, gameExt);
      return;
    }
    if (error || !data || data.ext !== gameExt) {
      dispatch(setSelectionError(error?.message || 'Не удалось загрузить игру'));
      return;
    }

    saveGameSelection(player.ext, gameExt);
    dispatch(setGameSnapshot(data));
    dispatch(loadCurrentGameQuests(params));
    dispatch(loadCurrentGameSuggestions(params));
    dispatch(loadCurrentGameImageQuota(params));
  },
);

export const refreshCurrentGame = gameThunk(
  'refreshCurrentGame',
  async (params: GameRequest, { dispatch, getState, requestId, signal }) => {
    const { auth, gameExt } = params;
    if (getState().currentGame.game?.ext !== gameExt || getState().player.token !== auth) return;
    dispatch(setDetailsRequestId(requestId));
    const isCurrent = captureGameRequestScope(getState);
    const { data, error, status } = await api.fetch<GameFull>('GET', gamePath(gameExt), auth, undefined, false, signal);
    if (!isCurrent() || getState().currentGame.detailsRequestId !== requestId) return;
    if (status === 404) {
      clearUnavailableGame(dispatch, auth, getState().player.ext, gameExt);
      return;
    }
    dispatch(setDetailsRequestId(null));
    if (error) throw error;
    if (data?.ext === gameExt) dispatch(setGameSnapshot(data));
  },
);

function loadGameData<Key extends keyof GameData, Response>(
  name: string, key: Key, path: string, responseValue: (data: Response | undefined) => GameData[Key],
) {
  return gameThunk(name, async ({ auth, gameExt }: GameRequest, { dispatch, getState, requestId, signal }) => {
    if (getState().currentGame.selectedGameExt !== gameExt || getState().player.token !== auth) return;
    dispatch(startGameDataRequest({ key, requestId }));
    const isCurrent = captureGameRequestScope(getState);
    const isLatest = () => isCurrent() && getState().currentGame.requests[key] === requestId;
    try {
      const { data, error, status } = await api.fetch<Response>('GET', gamePath(gameExt, path), auth, undefined, false, signal);
      if (!isLatest()) return;
      if (status === 404) dispatch(refreshCurrentGame({ auth, gameExt }));
      if (error) throw error;
      dispatch(setGameData({ key, value: responseValue(data) } as GameDataUpdate));
    } finally {
      if (isLatest()) dispatch(finishGameDataRequest(key));
    }
  });
}

export const loadCurrentGameRecords = loadGameData(
  'loadCurrentGameRecords', 'records', '/records', (data: { records: Record[] } | undefined) => data?.records ?? [],
);
export const loadCurrentGameQuests = loadGameData(
  'loadCurrentGameQuests', 'quests', '/quests', (data: { quests: QuestBrief[] } | undefined) => data?.quests ?? [],
);
export const loadCurrentGameSuggestions = loadGameData(
  'loadCurrentGameSuggestions', 'suggestions', '/suggestions', (data: SuggestionData | undefined) => data ?? { entities: [] },
);
export const loadCurrentGameImageQuota = loadGameData(
  'loadCurrentGameImageQuota', 'imageQuota', '/storage/quota', (data: GameImageQuota | undefined) => data ?? null,
);

function refreshRecordData(dispatch: AppDispatch, params: GameRequest) {
  dispatch(loadCurrentGameQuests(params));
  dispatch(loadCurrentGameSuggestions(params));
  return dispatch(loadCurrentGameRecords(params));
}

export const postNewRecord = gameThunk(
  'postNewRecord',
  async ({ auth, gameExt, content, hidden, questExt }: GameRequest & { content: string; hidden: boolean; questExt: string }, { dispatch, getState }) => {
    const isCurrent = captureGameRequestScope(getState);
    const record: NewRecord = { text: content, hidden, questExt };
    const { data, error } = await api.post<Record>(gamePath(gameExt, '/record'), auth, record);
    if (error) throw error;
    if (!data || data.gameExt !== gameExt) throw new Error('Сервер вернул некорректную запись');
    if (isCurrent()) {
      dispatch(addCreatedRecord(data));
      void refreshRecordData(dispatch, { auth, gameExt });
    }
  },
);

export const editRecord = gameThunk(
  'editRecord',
  async ({ auth, gameExt, record }: GameRequest & { record: Record }, { dispatch, getState }) => {
    const isCurrent = captureGameRequestScope(getState);
    const { text, hidden, questExt } = record;
    const { error } = await api.put(gamePath(gameExt, `/record/${encodeURIComponent(record.ext)}`), auth, { text, hidden, questExt });
    if (error) throw error;
    if (isCurrent()) await refreshRecordData(dispatch, { auth, gameExt });
  },
);

export const deleteRecord = gameThunk(
  'deleteRecord',
  async ({ auth, gameExt, recordExt }: GameRequest & { recordExt: string }, { dispatch, getState }) => {
    const isCurrent = captureGameRequestScope(getState);
    const { error } = await api.delete(gamePath(gameExt, `/record/${encodeURIComponent(recordExt)}`), auth);
    if (error) throw error;
    if (isCurrent()) await refreshRecordData(dispatch, { auth, gameExt });
  },
);

export const startNewSession = gameThunk(
  'startNewSession',
  async ({ auth, gameExt }: GameRequest, { dispatch, getState }) => {
    const isCurrent = captureGameRequestScope(getState);
    const { error } = await api.post(gamePath(gameExt, '/session'), auth, null);
    if (error) throw error;
    if (isCurrent()) dispatch(refreshCurrentGame({ auth, gameExt }));
  },
);

export const removeLastSession = gameThunk(
  'removeLastSession',
  async ({ auth, gameExt }: GameRequest, { dispatch, getState }) => {
    const isCurrent = captureGameRequestScope(getState);
    const { error } = await api.delete(gamePath(gameExt, '/session/last'), auth);
    if (error) throw error;
    if (isCurrent()) dispatch(refreshCurrentGame({ auth, gameExt }));
  },
);

export const editSession = gameThunk(
  'editSession',
  async ({ auth, gameExt, sessionUpdate }: GameRequest & { sessionUpdate: SessionEdit }, { dispatch, getState }) => {
    const isCurrent = captureGameRequestScope(getState);
    const { name, number, startTime } = sessionUpdate;
    const { error } = await api.patch(gamePath(gameExt, `/session/${number}`), auth, { name, startTime: startTime || null });
    if (error) throw error;
    if (isCurrent()) dispatch(refreshCurrentGame({ auth, gameExt }));
  },
);

export const updateGameSettings = gameThunk(
  'updateGameSettings',
  async ({ auth, gameExt, settings }: GameRequest & { settings: GameSettings }) => {
    const { error } = await api.put(gamePath(gameExt, '/settings'), auth, settings);
    if (error) throw error;
  },
);

export const revokeInvite = gameThunk(
  'revokeInvite',
  async ({ auth, gameExt, username }: GameRequest & { username: string }) => {
    const { error } = await api.delete(gamePath(gameExt, `/invite/${encodeURIComponent(username)}`), auth);
    if (error) throw error;
  },
);

const currentGameSlice = createSlice({
  name: 'currentGame',
  initialState,
  reducers: {
    beginSelection: (state, { payload }: PayloadAction<string>) => ({
      ...initialState, selectedGameExt: payload, selectionGeneration: state.selectionGeneration + 1, loading: true,
    }),
    setSelectionError: (state, { payload }: PayloadAction<string>) => {
      state.error = payload;
      state.loading = false;
    },
    setDetailsRequestId: (state, { payload }: PayloadAction<string | null>) => {
      state.detailsRequestId = payload;
    },
    setGameSnapshot: (state, { payload }: PayloadAction<GameFull>) => {
      const { ext, title, gmExt, settings, sessions, players } = payload;
      state.game = { ext, title, gmExt };
      state.settings = settings;
      state.loading = false;
      state.error = null;
      state.sessions = sessions ?? [];
      state.players = players ?? [];
    },
    startGameDataRequest: (state, { payload }: PayloadAction<{ key: keyof GameData; requestId: string }>) => {
      state.requests[payload.key] = payload.requestId;
    },
    finishGameDataRequest: (state, { payload }: PayloadAction<keyof GameData>) => {
      delete state.requests[payload];
    },
    addCreatedRecord: (state, { payload }: PayloadAction<Record>) => {
      state.records = state.records.filter((record) => record.ext !== payload.ext);
      state.records.push(payload);
      delete state.requests.records;
    },
    setGameData: (state, { payload }: PayloadAction<GameDataUpdate>) => {
      switch (payload.key) {
        case 'records': state.records = payload.value; break;
        case 'quests': state.quests = payload.value; break;
        case 'suggestions': state.suggestions = payload.value; break;
        case 'imageQuota': state.imageQuota = payload.value; break;
      }
    },
    resetCurrentGame: (state) => ({ ...initialState, selectionGeneration: state.selectionGeneration + 1 }),
  },
});

const {
  beginSelection, setSelectionError, setDetailsRequestId, setGameSnapshot, startGameDataRequest, finishGameDataRequest, addCreatedRecord, setGameData,
} = currentGameSlice.actions;
export const { resetCurrentGame } = currentGameSlice.actions;

export const selectCurrentGame = (state: RootState) => state.currentGame;
export const selectSelectedGameExt = (state: RootState) => state.currentGame.selectedGameExt;
export const selectCurrentGameInfo = (state: RootState) => state.currentGame.game;
export const selectGame = selectCurrentGameInfo;
export const selectCurrentGameGM = (state: RootState) => state.currentGame.players.find((player) => player.ext === state.currentGame.game?.gmExt);
export const selectCurrentGamePlayers = (state: RootState) => state.currentGame.players;
export const selectCurrentGameRecords = (state: RootState) => state.currentGame.records;
export const selectCurrentGameSessions = (state: RootState) => state.currentGame.sessions;
export const selectCurrentGameQuests = (state: RootState) => state.currentGame.quests;
export const selectCurrentGameSuggestions = (state: RootState) => state.currentGame.suggestions;
export const selectCurrentGameImageQuota = (state: RootState) => state.currentGame.imageQuota;
export const selectRecordsLoading = (state: RootState) => Boolean(state.currentGame.requests.records);
export const selectQuestsLoading = (state: RootState) => Boolean(state.currentGame.requests.quests);

export default currentGameSlice;
