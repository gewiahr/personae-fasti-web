import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { PlayerGamesInfo } from '@/types/request';
import type { GameBrief, GameInvites } from '@/types/game'; 
import type { LoginInfo, PlayerFull, PlayerSettings } from '@/types/player';
import type { AppDispatch, RootState } from '@/store';
import { api } from '@/utils/api';
import { changeCurrentGame, resetCurrentGame } from './CurrentGameSlice';
import { readGameSelection, saveGameSelection } from '@/utils/gameApi';
import { currentSessionMatches, initialAuthorization, saveNewSession, withSessionLock } from '@/utils/sessionAuth';

type UITheme = {
  color: 'blue' | 'mint' | 'olive' | 'tomato' | 'purple';
  pattern: 'none' | 'space' | 'fantasy';
};

export type PlayerData = {
  ext: string;
  username: string;
  settings: PlayerSettings | null;
  loading: boolean;
  token: string;
  games: GameBrief[];
  gamesStatus: 'idle' | 'loading' | 'ready' | 'error';
  gamesRequestId: string | null;
  invites: GameInvites[];
  theme: UITheme;
};

const initialState: PlayerData = {
  ext: '',
  username: '',
  settings: null,
  loading: true,
  token: initialAuthorization(),
  games: [],
  gamesStatus: 'idle',
  gamesRequestId: null,
  invites: [],
  theme: {
    color: 'blue',
    pattern: 'none',
  }
};

export const loginToken = createAsyncThunk(
  'loginToken',
  async (params: { token: string }, appThunk) => {
    try {
      const { data, error } = await api.get<LoginInfo>(`/login`, params.token);
      if (error) {
        if (error.status === 401 && (appThunk.getState() as RootState).player.token === params.token) {
          appThunk.dispatch(setAuthorizationToken(''));
        }
        throw error;
      }
      if (data && currentSessionMatches() && (appThunk.getState() as RootState).player.token === params.token) {
        appThunk.dispatch(resetCurrentGame());
        appThunk.dispatch(setPlayerInfo(data.player));
        appThunk.dispatch(setAuthorizationToken(data.authorization));
        window.localStorage.setItem('auth', data.authorization);
      }
    } finally {
      appThunk.dispatch(setPlayerLoading(false));
    }
  }
);

export const loginWeb = createAsyncThunk(
  'loginWeb',
  async (params: { username: string, password: string }, appThunk) => {
    try {
      await withSessionLock(async () => {
        const { data, error } = await api.post<LoginInfo>(`/login`, "", { username: params.username, loginData: params.password, loginSource: "Web" });
        if (error) throw error;
        if (!data?.sessionExt) throw new Error('Не удалось создать сеанс');
        if (data?.sessionExt) {
          saveNewSession(data.authorization, data.sessionExt);
          appThunk.dispatch(resetCurrentGame());
          appThunk.dispatch(setPlayerInfo(data.player));
          appThunk.dispatch(setAuthorizationToken(data.authorization));
        }
      });
    } finally {
      appThunk.dispatch(setPlayerLoading(false));
    }
  }
);

export const loginTG = createAsyncThunk(
  'loginTG',
  async (params: { rawData: string }, appThunk) => {
    try {
      const { data, error } = await api.post<LoginInfo>(`/login/tg`, "", { initDataRaw: params.rawData });
      if (error) throw error;
      if (data) {
        appThunk.dispatch(resetCurrentGame());
        appThunk.dispatch(setPlayerInfo(data.player));
        appThunk.dispatch(setAuthorizationToken(data.authorization));
        window.localStorage.setItem('auth', data.authorization);
      }
    } finally {
      appThunk.dispatch(setPlayerLoading(false));
    }
  }
);

export const signup = createAsyncThunk(
  'signup',
  async (params: { username: string, password: string, email: string }, appThunk) => {
    try {
      await withSessionLock(async () => {
        const { data, error } = await api.post<LoginInfo>("/signup", "", params);
        if (error) throw error;
        if (!data?.sessionExt) throw new Error('Не удалось создать сеанс');
        if (data?.sessionExt) {
          saveNewSession(data.authorization, data.sessionExt);
          appThunk.dispatch(resetCurrentGame());
          appThunk.dispatch(setPlayerInfo(data.player));
          appThunk.dispatch(setAuthorizationToken(data.authorization));
        }
      });
    } finally {
      appThunk.dispatch(setPlayerLoading(false));
    }
  }
);

const playerThunk = createAsyncThunk.withTypes<{ state: RootState; dispatch: AppDispatch }>();

export const loadPlayerGames = playerThunk<
  { games: GameBrief[]; invites: GameInvites[] } | undefined,
  { auth: string; restoreSelection?: boolean }
>(
  'loadPlayerGames',
  async ({ auth, restoreSelection }, { dispatch, getState, requestId, signal }) => {
    const { ext } = getState().player;
    const { data, error } = await api.fetch<PlayerGamesInfo>('GET', '/player/settings', auth, undefined, false, signal);
    const player = getState().player;
    if (player.ext !== ext || player.token !== auth || player.gamesRequestId !== requestId) return;
    if (error || !data) throw new Error(error?.message || 'Не удалось загрузить список игр');

    const games = data.playerGames ?? [];
    if (restoreSelection) {
      const savedGame = readGameSelection(ext);
      if (savedGame && games.some((game) => game.ext === savedGame)) {
        dispatch(changeCurrentGame({ auth, gameExt: savedGame }));
      } else if (savedGame) {
        saveGameSelection(ext, null);
      }
    }
    return { games, invites: data.playerInvites ?? [] };
  },
  {
    condition: ({ auth, restoreSelection }, { getState }) => {
      const player = getState().player;
      return Boolean(player.ext) && player.token === auth && (!restoreSelection || !player.gamesRequestId);
    },
  },
);

const PlayerSlice = createSlice({
  name: 'player',
  initialState,
  reducers: {
    setPlayerInfo: (state, action: PayloadAction<PlayerFull | null>) => {
      if (action.payload) {
        if (state.ext !== action.payload.ext) {
          state.games = [];
          state.invites = [];
          state.gamesStatus = 'idle';
          state.gamesRequestId = null;
        }
        state.ext = action.payload.ext;
        state.username = action.payload.username;
        state.settings = action.payload.settings;
      } else {
        state.ext = '';
        state.username = '';
        state.settings = null;
      }
    },
    setAuthorizationToken: (state, action: PayloadAction<string>) => {
      state.token = action.payload;
    },
    setPlayerLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    resetPlayer: () => ({ ...initialState, token: '', loading: false }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadPlayerGames.pending, (state, action) => {
        state.gamesRequestId = action.meta.requestId;
        if (state.gamesStatus !== 'ready') state.gamesStatus = 'loading';
      })
      .addCase(loadPlayerGames.fulfilled, (state, action) => {
        if (state.gamesRequestId !== action.meta.requestId || !action.payload) return;
        state.gamesRequestId = null;
        state.games = action.payload.games;
        state.invites = action.payload.invites;
        state.gamesStatus = 'ready';
      })
      .addCase(loadPlayerGames.rejected, (state, action) => {
        if (state.gamesRequestId !== action.meta.requestId) return;
        state.gamesRequestId = null;
        if (state.gamesStatus !== 'ready') state.gamesStatus = 'error';
      });
  },
});

export const {
  setPlayerInfo,
  setAuthorizationToken,
  setPlayerLoading,
  resetPlayer
} = PlayerSlice.actions;

export const selectPlayer = (state: RootState): PlayerData | null => state.player;
export const selectPlayerLoading = (state: RootState) => state.player.loading;
export const selectPlayerExt = (state: RootState): string => state.player.ext;
export const selectPlayerUsername = (state: RootState): string => state.player.username;
export const selectPlayerSettings = (state: RootState): PlayerSettings | null => state.player.settings;
export const selectPlayerGamesStatus = (state: RootState) => state.player.gamesStatus;
export const selectPlayerGames = (state: RootState): GameBrief[] => state.player.games;
export const selectPlayerInvites = (state: RootState): GameInvites[] => state.player.invites;
export const selectAuthorization = (state: RootState): string => state.player.token;
export const selectPlayerTheme = (state: RootState): UITheme => state.player.theme;

export default PlayerSlice;
