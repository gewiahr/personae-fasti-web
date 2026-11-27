import type { EntityEdit } from "../../../types/entities";

export type InputProps<T> = {
  entityEdit?: EntityEdit<T>;
  label?: string;
  labelBGColor?: string;
  error?: string;
  className?: string;
};

export type TextInputProps = InputProps<string> & {
  value?: string;
  min?: string;
  max?: string;
  maxLength?: number;
}

export type NumericInputProps = InputProps<number> & {
  value?: number;
}
