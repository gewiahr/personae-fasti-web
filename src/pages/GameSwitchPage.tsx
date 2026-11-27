import SubmitButton from '@lib/SubmitButton';

type GameSwitchPageProps = {
  title: string;
  onSwitch: () => void;
  onCancel: () => void;
};

export function GameSwitchPage({ title, onSwitch, onCancel }: GameSwitchPageProps) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
      <p>Эта страница относится к другой игре</p>
      <p className="mt-2 text-xl text-(--color-text-accent)">{title}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <SubmitButton onClick={onSwitch}>Переключиться</SubmitButton>
        <SubmitButton onClick={onCancel}>Отмена</SubmitButton>
      </div>
    </div>
  );
}
