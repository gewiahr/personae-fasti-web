import GameResourcePrompt from "@/components/GameResourcePrompt";
import Icon from "@/components/icons/Icon";
import { useNotifications } from "@/context/useNotifications";
import { useApiGet } from "@/hooks/useApi";
import { loadCurrentGameQuests, selectCurrentGameSuggestions, selectSelectedGameExt } from "@/reducers/CurrentGameSlice";
import { selectAuthorization } from "@/reducers/PlayerSlice";
import { useAppDispatch, useAppSelector } from "@/store";
import { type Quest, type QuestTask, type QuestPageData, NewQuestTask } from "@/types/quest";
import { convertSuggestionDataToRender } from "@/types/suggestion";
import { api } from "@/utils/api";
import { captureGameRequestScope, gamePath } from "@/utils/gameApi";
import ConfirmButton from "@lib/ConfirmButton";
import Divider from "@lib/Divider";
import { InputField } from "@lib/Inputs/InputField";
import { NumericInputInline } from "@lib/Inputs/NumericInputInline";
import { MarkdownInput } from "@lib/Inputs/MarkdownInput";
import { SelectInput } from "@lib/Inputs/SelectInput";
import LoadingLabel from "@lib/LoadingLabel";
import SubmitButton from "@lib/SubmitButton";
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

const QuestEditPage = () => {
  const { ext } = useParams();
  const gameExt = useAppSelector(selectSelectedGameExt);
  return <QuestEditor key={`${gameExt}:${ext ?? 'new'}`} />;
};

const QuestEditor = () => {
  const { ext } = useParams();
  const newQuest = !ext;
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const auth = useAppSelector(selectAuthorization);
  const gameExt = useAppSelector(selectSelectedGameExt);
  const suggestions = useAppSelector(selectCurrentGameSuggestions);

  const [questDraft, setQuest] = useState<Quest | null>(null);
  const [tasksDraft, setTasks] = useState<QuestTask[] | null>(null);

  const endpoint = gamePath(gameExt, ext ? `/quest/${encodeURIComponent(ext)}` : '/quest');
  const { data: questData, loading, error, refetch } = useApiGet<QuestPageData>(endpoint, auth, [gameExt, ext], newQuest);
  const quest = questDraft ?? questData?.quest ?? (newQuest ? {} as Quest : null);
  const tasks = tasksDraft ?? (questData ? [...questData.tasks].sort((a, b) => a.id - b.id) : []);
  const errorPage = <p>Данные недоступны</p>;

  const { addNotification } = useNotifications();

  const handleFieldChange = (value: unknown, field?: string) => {
    if (!field) return;
    if (quest) setQuest({ ...quest, [field]: value } as Quest);
  };

  const addTask = () => {
    if (!quest) return;
    setTasks([...tasks, NewQuestTask()]);
  };

  const deleteTask = (removeIndex: number) => {
    if (!quest) return;
    setTasks(tasks.filter((_, i) => i !== removeIndex));
  };

  const handleTasksChange = (value: unknown, field?: string, index?: number) => {
    if (!field || !tasks) return;
    setTasks(
      tasks.map((task, i) =>
        i === index
          ? { ...task, [field]: value } as QuestTask
          : task
      )
    );
  };

  const saveEdited = async (editedQuest: Quest | null, editedTasks: QuestTask[]) => {
    if (!quest || !suggestions) return;

    const method = newQuest ? api.post : api.put;
    const isCurrentGameRequest = captureGameRequestScope();
    const { data, error } = await method<QuestPageData>(endpoint, auth, { quest: editedQuest, tasks: editedTasks });
    if (!isCurrentGameRequest()) return;

    if (error) {
      addNotification(`Ошибка: ${error.message}`, 'error');
    } else {
      void dispatch(loadCurrentGameQuests({ auth, gameExt }));
      navigate(data?.quest.ext ? `/quests/${data.quest.ext}` : '/quests');
    };
  };

  const handleResetQuest = async () => {
    if (!quest || !ext) return;

    const isCurrentGameRequest = captureGameRequestScope();
    const { error, status } = await api.patch(`${endpoint}/reset`, auth, null);
    if (!isCurrentGameRequest()) return;
    if (status === 200) {
      addNotification("Выполнение квеста отменено", 'success');
      setQuest(null);
      setTasks(null);
      refetch();
      void dispatch(loadCurrentGameQuests({ auth, gameExt }));
    } else {
      const errorMessage = error ? `Ошибка: ${error.message}` : `Неизвестная ошибка (код ${status})`
      addNotification(errorMessage, 'error');
    }
  };

  return (
    <div className='layout-page'>
      {loading ? (
        <LoadingLabel />
      ) : !newQuest && (error || !quest) ? (
        ext && error?.status === 404 ? (
          <GameResourcePrompt type='quest' ext={ext}>{errorPage}</GameResourcePrompt>
        ) : errorPage
      ) : (<div className='flex flex-col gap-4'>
        <InputField
          label='Название'
          value={quest?.name}
          entityEdit={{ fieldName: 'name', handleFieldChange }}
        />
        <InputField
          label='Действие'
          value={quest?.title}
          entityEdit={{ fieldName: 'title', handleFieldChange }}
        />
        <MarkdownInput
          label='Описание'
          value={quest?.description}
          entityEdit={{ fieldName: 'description', handleFieldChange }}
          suggestionData={convertSuggestionDataToRender(suggestions)}
        />

        {quest!.finished && <ConfirmButton 
          className='w-full' 
          children={'Отменить завершение квеста'} 
          onClickConfirm={handleResetQuest}  
        />}

        <Divider />

        {tasks && <div className='flex flex-col gap-4'>
          <h2 className='text-2xl mb-2'>
            Задачи
          </h2>
          {tasks.map((task, i) => {
            return (
              <div key={`questpage_task-${task.id ?? 0}-${i}_edit`} className='flex flex-col items-left gap-2 mb-4'>
                <InputField label='Название задачи' className='text-md my-2 w-full' value={task.name} entityEdit={{ fieldName: 'name', arrayIndex: i, handleFieldChange: handleTasksChange }} />
                <MarkdownInput label='Доп. информация' value={task.description} entityEdit={{ fieldName: 'description', arrayIndex: i, handleFieldChange: handleTasksChange }} suggestionData={convertSuggestionDataToRender(suggestions)} />
                <div className='flex justify-between gap-8'>
                  <SelectInput className='w-[40%]' options={[{ key: 0, value: "Выполнение" }, { key: 1, value: "Количество" }]} setKey={task.type} entityEdit={{ fieldName: 'type', arrayIndex: i, handleFieldChange: handleTasksChange }} />
                  <div className='flex gap-8'>
                    {task.type > 0 && <NumericInputInline 
                      value={task.capacity} 
                      entityEdit={{ fieldName: 'capacity', arrayIndex: i, handleFieldChange: handleTasksChange }} 
                    />}
                    <button className='pr-2' onClick={() => deleteTask(i)}>
                      <Icon
                        key={`icon_edit_${task.id}`}
                        name='trash'
                        className='icon-button-danger' />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          <SubmitButton
            onClick={() => addTask()}
          >
            {"Добавить задачу"}
          </SubmitButton>
        </div>}

        <Divider className='my-2' />

        <SubmitButton onClick={() => saveEdited(quest, tasks)}>
          {"Сохранить"}
        </SubmitButton>
      </div>)}
    </div>
  );
};

export default QuestEditPage;
