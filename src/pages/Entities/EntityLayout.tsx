import { Outlet, useParams, Navigate } from 'react-router-dom';
import { entityConfig, type EntityMetaDataType } from '@/types/entities';
import { EntityContext } from './entityContext';

function isEntityType(value: string | undefined): value is EntityMetaDataType {
  return value !== undefined && value in entityConfig;
}

const EntityLayout = () => {
  const { entityType } = useParams();

  if (!isEntityType(entityType)) {
    return <Navigate to="/" replace />;
  }

  const metaData = entityConfig[entityType];

  if (!metaData) return <Navigate to="/" replace />;

  const value = { entityType, metaData };

  return (
    <EntityContext.Provider value={value}>
      <Outlet />
    </EntityContext.Provider>
  );
};

export default EntityLayout;
