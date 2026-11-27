
  /* Request */

export type LoginInfo = {
  authorization: string;
  sessionExt?: string;
  player: PlayerFull;
};

export type PlayerFull = {
  ext: string;
  username: string;
  settings: PlayerSettings;
};

export type PlayerSettings = {
  couldChangeUsername: boolean;
};

export type PlayerBrief = {
  ext: string;
  username: string;
};
