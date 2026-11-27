import { useState, useEffect } from 'react';
import { useApiGet } from './useApi';
import { useAppSelector } from '../store';
import { selectAuthorization } from '../reducers/PlayerSlice';
import type { EntityImage, EntityImageList } from '@/types/image';
import { captureGameRequestScope, gamePath } from '@/utils/gameApi';

interface Image {
  url: string;
  altText?: string;
};

interface UseImageProps {
  gameExt: string;
  entityType: string;
  entityExt: string;
};

interface ImageResult {
  source: EntityImage;
  image: Image | null;
  dimensions: { width: number; height: number } | null;
  ratio: number;
}

const useImage = ({ gameExt, entityType, entityExt }: UseImageProps) => {
  const [imageResult, setImageResult] = useState<ImageResult | null>(null);
  const auth = useAppSelector(selectAuthorization);

  const { data, error, loading } = useApiGet<EntityImageList>(
    gamePath(gameExt, `/entity/${entityType}/${encodeURIComponent(entityExt)}/images`),
    auth,
    [gameExt, entityType, entityExt],
    !entityExt,
  );
  const images = !loading && !error ? data?.images : undefined;
  const mainImage = images?.find((candidate) => candidate.isMain) ?? images?.[0];
  const currentImage = imageResult?.source === mainImage ? imageResult : null;

  useEffect(() => {
    if (!mainImage?.url) return;

    const isCurrentGameRequest = captureGameRequestScope();
    const img = new Image();
    img.onload = () => {
      if (!isCurrentGameRequest()) return;
      setImageResult({
        source: mainImage,
        image: { url: mainImage.url, altText: `${entityType} image` },
        dimensions: { width: img.naturalWidth, height: img.naturalHeight },
        ratio: img.naturalWidth / img.naturalHeight,
      });
    };
    img.onerror = () => {
      if (!isCurrentGameRequest()) return;
      setImageResult({ source: mainImage, image: null, dimensions: null, ratio: 0 });
    };
    img.src = mainImage.url;

    return () => {
      img.onload = null;
      img.onerror = null;
      img.removeAttribute('src');
    };
  }, [mainImage, entityType]);

  return {
    image: currentImage?.image ?? null,
    ratio: currentImage?.ratio ?? 0,
    dimensions: currentImage?.dimensions ?? null,
    loading: loading || Boolean(mainImage?.url && !currentImage),
    error: error ?? null,
    status: null
  };
};

export default useImage;
