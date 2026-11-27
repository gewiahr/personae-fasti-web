import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import GameResourcePrompt from '@/components/GameResourcePrompt';
import { useApiGet } from '@/hooks/useApi';
import { selectCurrentGameSuggestions, selectCurrentGameInfo, selectSelectedGameExt } from '@/reducers/CurrentGameSlice';
import { selectAuthorization, selectPlayerExt } from '@/reducers/PlayerSlice';
import { useAppSelector } from '@/store';
import { convertSuggestionDataToRender } from '@/types/suggestion';
import { api } from '@/utils/api';
import { captureGameRequestScope, gamePath } from '@/utils/gameApi';
import FoldableCategory from '@lib/FoldableCategory';
import ImageUpload from '@lib/ImageUpload';
import { InputField } from '@lib/Inputs/InputField';
import { MarkdownInput } from '@lib/Inputs/MarkdownInput';
import { SelectInput } from '@lib/Inputs/SelectInput';
import LoadingLabel from '@lib/LoadingLabel';
import SubmitButton from '@lib/SubmitButton';
import { ToggleSwitch } from '@lib/ToggleSwitch';
import { useEntityContext } from './entityContext';
import type { EntityMetaDataTypeMap } from '@/types/entities';
import { useNotifications } from '@/context/useNotifications';
import { ENTITY_FIELD_LIMITS, validateEntityFields, type ValidationErrors } from '@/utils/validation';

const EntityEditPage = () => {
  const { ext } = useParams();
  const gameExt = useAppSelector(selectSelectedGameExt);
  const { entityType } = useEntityContext();
  return <EntityEditor key={`${gameExt}:${entityType}:${ext ?? 'new'}`} />;
};

const EntityEditor = () => {
  const { ext } = useParams();
  const navigate = useNavigate();
  const { entityType, metaData } = useEntityContext();
  const newEntity = !ext;

  type EntityModel = EntityMetaDataTypeMap[typeof entityType]['edit'];

  const auth = useAppSelector(selectAuthorization);
  const gameExt = useAppSelector(selectSelectedGameExt);
  const suggestionData = useAppSelector(selectCurrentGameSuggestions);
  const playerExt = useAppSelector(selectPlayerExt);
  const game = useAppSelector(selectCurrentGameInfo);
  const { addNotification } = useNotifications();
  
  const [entityDraft, setEntity] = useState<EntityModel | null>(null);
  const resourcePath = ext ? `/${metaData.EntityType}/${encodeURIComponent(ext)}` : `/${metaData.EntityType}`;
  const endpoint = gamePath(gameExt, resourcePath);
  const { data: pageData, loading, error } = useApiGet<Partial<Record<typeof metaData.EntityType, EntityModel>>>(
    endpoint, auth, [gameExt, metaData.EntityType, ext], newEntity,
  );
  const entity = entityDraft ?? pageData?.[metaData.EntityType] ?? (newEntity ? {} as EntityModel : null);
  const [hiddenDraft, setHidden] = useState<boolean | null>(null);
  const hidden = hiddenDraft ?? entity?.hidden ?? false;
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const errorPage = <p>Данные недоступны</p>;

  const parentLocationOptions = suggestionData.entities
    .filter((suggestion) => suggestion.type === 'location' && !suggestion.secret)
    .filter((suggestion) => suggestion.ext !== entity?.ext)
    .map((suggestion) => ({ key: suggestion.ext, value: suggestion.name }))
    .sort((a, b) => a.value.localeCompare(b.value));

  const handleFieldChange = (value: string, field?: string) => {
    if (!field) return
    const nextEntity = entity ? { ...entity, [field]: value } : null;
    setEntity(nextEntity);

    if (validationErrors[field] && nextEntity) {
      const nextError = validateEntityFields(nextEntity)[field];
      setValidationErrors((previous) => {
        const next = { ...previous };
        if (nextError) next[field] = nextError;
        else delete next[field];
        return next;
      });
    }
  };

  const saveEdited = async (editedEntity: EntityModel | null) => {
    if (!editedEntity || !suggestionData) return;

    const normalizedEntity = {
      ...editedEntity,
      name: editedEntity.name?.trim() ?? '',
      title: editedEntity.title?.trim() ?? '',
    };
    const errors = validateEntityFields(normalizedEntity);
    if (Object.keys(errors).length > 0) {
      setEntity(normalizedEntity);
      setValidationErrors(errors);
      addNotification(errors.description ?? 'Исправьте ошибки в форме', 'error');
      return;
    }

    normalizedEntity.hidden = hidden

    const method = newEntity ? api.post : api.put;
    const isCurrentGameRequest = captureGameRequestScope();
    const { data, error: saveError } = await method<Record<string, EntityModel>>(endpoint, auth, normalizedEntity);
    if (!isCurrentGameRequest()) return;
    if (saveError?.data?.fields) {
      setValidationErrors(saveError.data.fields);
      addNotification(saveError.data.fields.description ?? 'Исправьте ошибки в форме', 'error');
    } else if (saveError) {
      addNotification(saveError.message, 'error');
    } else {
      setValidationErrors({});
      const savedEntity = data?.[metaData.EntityType];
      navigate(savedEntity?.ext ? `/${metaData.EntityTypePl}/${savedEntity.ext}` : `/${metaData.EntityTypePl}`);
    }
  };

  return (
    <div className='layout-page'>
      {loading ? (
        <LoadingLabel />
      ) : !newEntity && (error || !entity) ? (
        ext && error?.status === 404 ? (
          <GameResourcePrompt type={metaData.EntityType} ext={ext}>{errorPage}</GameResourcePrompt>
        ) : errorPage
      ) : (<div className='flex flex-col'>
        { entity && metaData.Fields.map((field) => {
          if (field.EditType == 'input') {
              return (<InputField 
                        key={`entityedit-${field.FieldName}`}
                        className="mb-4" 
                        label={field.FieldLabel} 
                        value={entity[field.FieldName as keyof typeof entity] as string} 
                        entityEdit={{ fieldName: field.FieldName, handleFieldChange }}
                        maxLength={field.FieldName === 'name' ? ENTITY_FIELD_LIMITS.name : ENTITY_FIELD_LIMITS.title}
                        error={validationErrors[field.FieldName]}
                      />);
          } else if (field.EditType == 'markdownInput') {
              return (<MarkdownInput
                        key={`entityedit-${field.FieldName}`}
                        label='Описание' 
                        value={entity[field.FieldName as keyof typeof entity] as string} 
                        entityEdit={{ fieldName: field.FieldName, handleFieldChange }} 
                        suggestionData={convertSuggestionDataToRender(suggestionData)}
                        error={validationErrors[field.FieldName]}
                      />);
          }
        })}

        {/* Entity specific fields */}
        {entityType == 'locations' && parentLocationOptions.length > 0 && <>
          <div className='my-4'>
            <SelectInput  
              key={"locationedit_parentselect"}
              options={parentLocationOptions}
              label='Находится в' 
              setKey={entity && 'parentExt' in entity && typeof entity.parentExt === 'string' ? entity.parentExt : ''}
              entityEdit={{ fieldName: 'parentExt', handleFieldChange: (value, field) => handleFieldChange(String(value), field) }}
              error={validationErrors.parentExt}
              nullable={true}/>
          </div>
        </>}

        {/* Image */}
        {ext && (
          <FoldableCategory title='Изображение'>
            <ImageUpload key={endpoint} gameExt={gameExt} entityType={metaData.EntityType} entityExt={ext} />
          </FoldableCategory>
        )}
        
        {/* TODO: Verify game ownership from request data instead of local storage. */}
        {playerExt === game?.gmExt && <div className='py-2'>
          <ToggleSwitch 
            key={`toggle_sectert_post_${playerExt}`}
            label='Скрыть'
            labelPosition='right'
            setValue={hidden}
            entityEdit={{ handleFieldChange : (value) => setHidden(value) }}
          />
        </div>}

        <SubmitButton
          onClick={() => saveEdited(entity)}
          className='mt-6'  
        >
          {entity?.ext ? "Применить" : "Создать"}
        </SubmitButton>
      </div>)}
    </div>
  );
};

export default EntityEditPage;
