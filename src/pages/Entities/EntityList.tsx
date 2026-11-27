import { useApiGet } from "@/hooks/useApi";
import { selectCurrentGamePlayers, selectSelectedGameExt } from "@/reducers/CurrentGameSlice";
import { selectAuthorization, selectPlayerExt } from "@/reducers/PlayerSlice";
import { useAppSelector } from "@/store";
import type { EntityMetaDataTypeMap } from "@/types/entities";
import { gamePath } from "@/utils/gameApi";
import LinkButton from "@lib/LinkButton";
import { ErrorPage } from "../ErrorPage";
import { LoadingPage } from "../LoadingPage";
import EntityCard from "./EntityCard";
import { useEntityContext } from "./entityContext";

const EntityList = () => {
  const { entityType, metaData } = useEntityContext();

  type EntityBriefModel = EntityMetaDataTypeMap[typeof entityType]['brief'];

  const auth = useAppSelector(selectAuthorization);
  const gameExt = useAppSelector(selectSelectedGameExt);
  const playerExt = useAppSelector(selectPlayerExt);
  const players = useAppSelector(selectCurrentGamePlayers);

  const { data, loading, error } = useApiGet<Record<string, EntityBriefModel[]>>(
    gamePath(gameExt, `/${metaData.EntityTypePl}`),
    auth,
    [gameExt, entityType],
  );
  const entities = data?.[metaData.EntityTypePl] ?? [];

  if (loading) return <LoadingPage />

  if (error) return <ErrorPage error={error} entityMeta={metaData} />

  return (
    <div className="layout-page">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">{metaData.EntityNamePl}</h1>
        <LinkButton to={`/${metaData.EntityTypePl}/new`} >
          Добавить
        </LinkButton>
      </div>

      {entities.length > 0 ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {entities.map((entity) => {
          const ownerExt = entityType === 'chars' && 'playerExt' in entity ? entity.playerExt : undefined;

          return (
            <EntityCard
              key={entity.ext}
              entity={entity}
              metaData={metaData}
              labelText={ownerExt ? players.find(player => player.ext === ownerExt)?.username : undefined}
              accented={Boolean(ownerExt) && ownerExt === playerExt}
            />
          );
        })}
      </div> :
      <div className='mt-8 text-center text-xl italic'>
        <p>{`Пока что в этой кампании нет ни одного ${metaData.EntityNameAcc.toLowerCase()}. Пора создать парочку!`}</p>
      </div>}
    </div>
  );
};

export default EntityList;
