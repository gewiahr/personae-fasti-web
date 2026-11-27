import GameResourcePrompt from "@/components/GameResourcePrompt";
import { useApiGet } from "@/hooks/useApi";
import useImage from "@/hooks/useImage";
import { RecordFeed } from "@/pages/Records/RecordFeed";
import { selectSelectedGameExt } from "@/reducers/CurrentGameSlice";
import { selectAuthorization } from "@/reducers/PlayerSlice";
import { useAppSelector } from "@/store";
import type { EntityBrief, EntityMetaDataTypeMap, EntityType, Location, LocationBrief } from "@/types/entities";
import type { Record as GameRecord } from "@/types/record";
import { gamePath } from "@/utils/gameApi";
import Hyperlink from "@lib/RichText/Hyperlink";
import RichText from "@lib/RichText/RichText";
import SubmitButton from "@lib/SubmitButton";
import { useParams, useNavigate } from "react-router-dom";
import { ErrorPage } from "../ErrorPage";
import { LoadingPage } from "../LoadingPage";
import { useEntityContext } from "./entityContext";

export const EntityPage = () => {
  const { ext } = useParams();
  const navigate = useNavigate();
  const { metaData } = useEntityContext();
  type EntityModel = EntityMetaDataTypeMap[keyof EntityMetaDataTypeMap]['page'];
  type EntityPageData = Partial<Record<EntityType, EntityModel>> & {
    records: GameRecord[];
    parent?: LocationBrief | null;
    includes?: LocationBrief[] | null;
  };

  const auth = useAppSelector(selectAuthorization);
  const gameExt = useAppSelector(selectSelectedGameExt);
  const resourcePath = `/${metaData.EntityType}/${encodeURIComponent(ext ?? "")}`;
  const { data, loading, error } = useApiGet<EntityPageData>(
    gamePath(gameExt, resourcePath), auth, [gameExt, metaData.EntityType, ext], !ext,
  );
  const entity = data?.[metaData.EntityType];
  const includes = data?.includes ?? [];
  const isLocation = (e: EntityModel): e is Location => 'parentExt' in e;

  const { image, ratio } = useImage({ gameExt, entityType: metaData.EntityType, entityExt: ext ?? "" });
  const errorPage = <ErrorPage error={error ?? null} entityMeta={metaData} />;

  const openEditing = () => {
    navigate(`/${metaData.EntityTypePl}/${ext}/edit`);
  };

  const formIncludesLocation = (location: Location, includes: LocationBrief[]) => {
    return <>
      <p>
        В <span className="font-bold italic">{location.name}</span> наход{includes.length > 1 ? "ятся" : "ится"}:
        {includes.map((el: EntityBrief, i: number) => (<>
          {i !== 0 ? `, ` : ` `}
          <Hyperlink key={metaData.EntityType + el.ext} ext={el.ext} type={metaData.EntityType as EntityType} mentionText={`${el.name}`} />
        </>
        ))}.
      </p>
    </>
  }

  return (
    <div className="layout-page">
      {loading ? (
        <LoadingPage />
      ) : error || !entity || !data ? (
        ext && error?.status === 404 ? (
          <GameResourcePrompt type={metaData.EntityType} ext={ext}>{errorPage}</GameResourcePrompt>
        ) : errorPage
      ) : (<>
        {image && <div className='relative pb-4 rounded-lg'>
          <img className='w-full rounded-lg border border-gray-700 bg-gray-800 object-cover' src={image.url} alt={entity.name}></img>
          {image && ratio <= 1 && <div className="absolute bottom-2 left-0 right-0 bg-slate-900/60 px-4 py-2 pb-4">
            <h1 className="text-xl font-bold">{entity.name}</h1>
            <h3 className="text-sm text-gray-400 italic">{entity?.title}</h3>
          </div>}
        </div>}
        <div className='flex justify-between pb-4'>
          {(image && ratio > 1 || !image) &&
            <div>
              <h1 className="text-2xl font-bold">{entity.name}</h1>
              <h3 className="text-m text-gray-400 mb-4 italic">{entity?.title}</h3>
            </div>}
          <div className={`mb-6 ${(image && ratio > 1 || !image) ? "w-[30%]" : "w-full"}`}>
            <SubmitButton
              onClick={openEditing}
              className={`flex justify-center items-center ${(image && ratio > 1 || !image) ? "w-full" : ""}`}
            >
              {"Изменить"}
            </SubmitButton>
          </div>
        </div>
        <RichText key={`${metaData.EntityType}page_richtext-${ext ?? "newentity"}`} text={entity.description || ""} uid={`${metaData.EntityType}page-${ext ?? "newentity"}`} fullWidth={true} />

        {/* Entity specific fields */}
        {metaData.EntityType == "location" && isLocation(entity) && (entity.parentExt || includes.length > 0) && <>
          <div className='mt-6'>
            {data.parent != null && <>
              <p>
                Находится в <Hyperlink key={metaData.EntityType + data.parent.ext} ext={data.parent.ext} type={metaData.EntityType as EntityType} mentionText={data.parent.name} />.
              </p>
            </>}
            {includes.length > 0 && formIncludesLocation(entity, includes)}
          </div>
        </>}

        {/* TODO: Change to universal feed. */}
        {data.records && data.records.length > 0 && <div className=''>
          <h2 className='text-right text-xl text-bold pt-8 pb-2'>Упоминания</h2>
          <RecordFeed key={`enitypage_recordfeed`} records={data.records} />
        </div>}
      </>)}
    </div>
  );
};

export default EntityPage;
