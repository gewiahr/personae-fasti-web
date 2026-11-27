import { useEffect } from 'react';
import { QuestCard } from './QuestCard';
import { selectCurrentGameQuests, selectQuestsLoading, selectSelectedGameExt, loadCurrentGameQuests } from '@/reducers/CurrentGameSlice';
import { selectAuthorization } from '@/reducers/PlayerSlice';
import { useAppDispatch, useAppSelector } from '@/store';
import LinkButton from '@lib/LinkButton';
import LoadingLabel from '@lib/LoadingLabel';

const QuestList = () => {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(selectAuthorization);
  const quests = useAppSelector(selectCurrentGameQuests);
  const gameExt = useAppSelector(selectSelectedGameExt);
  const questLoading = useAppSelector(selectQuestsLoading);

  useEffect(() => {
    if (gameExt) dispatch(loadCurrentGameQuests({ auth, gameExt }));
  }, [auth, dispatch, gameExt]);

  return (
    <div className="layout-page">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Квесты</h1>
        <LinkButton to="/quests/new" >
          Добавить
        </LinkButton>
      </div>

      {quests.length > 0 ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {quests.map((quest) => (
          <QuestCard
            key={quest.ext}
            quest={quest}
            labelText={quest.finished ? "Завершено" : "В процессе"}
          />
        ))}
      </div> :
      questLoading ? <LoadingLabel /> :
      <div className='mt-8 text-center text-xl italic'>
        <p>Создайте первые квесты и отправьтесь навстречу приключениям!</p>
      </div>}
    </div>
  );
};

export default QuestList
