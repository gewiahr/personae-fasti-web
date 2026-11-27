import type { GameBrief, GameInvites, Session } from "./game";
import type { PlayerBrief } from "./player";
import type { Record } from "./record";

export type GameRecords = {
  records: Record[];
  sessions: Session[];
  players: PlayerBrief[];
  currentGame: GameBrief;
};

export type PlayerGamesInfo = {
  playerGames: GameBrief[];
  playerInvites: GameInvites[];
};
