import { useState } from 'react';
import { useNotifications } from '@/context/useNotifications';
import { captureGameRequestScope } from '@/utils/gameApi';
import { LuChevronDown } from 'react-icons/lu';
import { selectCurrentGame, postNewRecord } from '@/reducers/CurrentGameSlice';
import { selectAuthorization, selectPlayerExt } from '@/reducers/PlayerSlice';
import { useAppDispatch, useAppSelector } from '@/store';
import { convertSuggestionDataToRender } from '@/types/suggestion';
import { SelectInput } from '@lib/Inputs/SelectInput';
import SubmitButton from '@lib/SubmitButton';
import { ToggleSwitch } from '@lib/ToggleSwitch';
import { MarkdownInput } from '@lib/Inputs/MarkdownInput';

export const RecordInput = () => {
  const [input, setInput] = useState<string>('');
  const [questExt, setQuestExt] = useState<string>('');
  
  const [postHidden, setPostHidden] = useState<boolean>(false);
  const [inputKey, setInputKey] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [postSettingsOpen, setPostSettingsOpen] = useState<boolean>(false);

  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuthorization);
  const { game, quests, suggestions } = useAppSelector(selectCurrentGame);
  const playerExt = useAppSelector(selectPlayerExt);

  const { addNotification } = useNotifications();
  const showPostSettings = quests.length > 0 || playerExt === game?.gmExt;

  const handleSubmit = async () => {
    if (input.trim() === '' || !game || !playerExt || isSubmitting) return;
    const isCurrent = captureGameRequestScope();
    setIsSubmitting(true);

    try {
      await dispatch(postNewRecord({
        auth, gameExt: game.ext, content: input, hidden: postHidden, questExt,
      })).unwrap();
      if (!isCurrent()) return;
      setInput('');
      setQuestExt('');
      setPostHidden(false);
      setInputKey((previous) => previous + 1);
    } catch (error) {
      if (!isCurrent()) return;
      const message = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Не удалось опубликовать запись';
      addNotification(message, 'error');
    } finally {
      if (isCurrent()) setIsSubmitting(false);
    }
  };

  const handleFieldChange = (value: string) => {
    setInput(value);
  };

  return (
    <div className="mb-6">
      <div className="flex flex-col space-y-2">
        <MarkdownInput
          key={`recordinput_richinput_${inputKey}`} 
          label='Что нового?'
          value={input} 
          entityEdit={{ handleFieldChange }} 
          suggestionData={suggestions && convertSuggestionDataToRender(suggestions)}
        />
      </div>
      {showPostSettings && (<div
        className={`overflow-hidden transition-all duration-200 ease-in-out ${
          postSettingsOpen ? 'max-h-96 opacity-100 overflow-visible' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="flex justify-between gap-6 items-center my-2">
          {quests && quests.length > 0 && (
            <SelectInput
              key={`recordinput_questselect_${inputKey}`}
              className="w-full"
              options={quests.map((quest) => ({ key: quest.ext, value: quest.name }))}
              label="Связанный квест"
              setKey={questExt}
              entityEdit={{ handleFieldChange: (value) => setQuestExt(String(value)) }}
              nullable={true}
            />
          )}
          {playerExt == game?.gmExt && (
            <div className={`${quests && quests.length > 0 ? 'w-62.5 justify-items-end' : 'w-full'}`}>
              <ToggleSwitch
                key={`recordinput_hiddenswitch_${inputKey}`}
                label="Скрыть пост"
                labelPosition={quests && quests.length > 0 ? 'left' : 'right'}
                className=""
                entityEdit={{ handleFieldChange: (value) => setPostHidden(value) }}
                setValue={postHidden}
              />
            </div>
          )}
        </div>
      </div>)}
      <div className="flex justify-between items-center mt-2">    
        {showPostSettings && (<LuChevronDown
          className={`icon-button-accented size-10 transition-transform duration-200 ${
            postSettingsOpen ? 'rotate-180' : ''
          }`}
          onClick={() => setPostSettingsOpen(!postSettingsOpen)}
        />)}

        <SubmitButton
          onClick={handleSubmit}
          className={`${ showPostSettings ? '' : 'w-full' }`}
          disabled={isSubmitting || input.trim() === ''}
        >
          {isSubmitting ? 'Публикуется...' : 'Опубликовать'}
        </SubmitButton>
      </div>
    </div>
  );
};
