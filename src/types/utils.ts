export interface SelectKeyValue {
  key: string | number;
  value: string;
}

export type AuthStorage = {
  authorization: string;
}

export interface Dictionary<T> {
  [Key: string]: T;
}
