import { createContext, useContext } from 'react';
import { entityConfig, type EntityMetaDataType } from '@/types/entities';

interface EntityContextValue {
  entityType: EntityMetaDataType;
  metaData: (typeof entityConfig)[EntityMetaDataType];
}

export const EntityContext = createContext<EntityContextValue | null>(null);

export function useEntityContext() {
  const context = useContext(EntityContext);
  if (!context) throw new Error('useEntityContext must be used inside EntityLayout');
  return context;
}
