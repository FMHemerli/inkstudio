import { useEffect, useRef, useState } from 'react';
import { useDocumentStore, useUiStore } from '../stores';
import type { LayerThumbSize } from '../types/appearance';
import {
  isNativeCanvasActive,
  setNativeThumbnailSize,
  subscribeNativeCanvasActive,
} from '../utils/nativeEngineBridge';

const DEFAULT_DIM = 64;
const LARGE_DIMS: Partial<Record<LayerThumbSize, number>> = { xlarge: 160, huge: 320 };

/** Has the engine render sharper layer thumbnails while the Layers panel shows very large ones. */
export function useLayerThumbResolution(): void {
  const dim = useUiStore(
    (s) => LARGE_DIMS[s.appSettings.appearance.layerThumbSize ?? 'standard'] ?? DEFAULT_DIM
  );
  const docId = useDocumentStore((s) => s.activeDocumentId);
  const [isNative, setIsNative] = useState(isNativeCanvasActive);
  const sentDimRef = useRef(DEFAULT_DIM);

  useEffect(() => subscribeNativeCanvasActive(() => setIsNative(isNativeCanvasActive())), []);

  useEffect(() => {
    if (!isNative || !docId) return;
    if (dim === DEFAULT_DIM && sentDimRef.current === DEFAULT_DIM) return;
    sentDimRef.current = dim;
    void setNativeThumbnailSize(docId, dim);
  }, [dim, docId, isNative]);
}
