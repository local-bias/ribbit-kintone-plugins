import { useCallback } from 'react';
import { retainFileUrl } from '../states/kintone';

/**
 * 画像の<img>に渡す ref。表示している間、その URL が上限の超過で解放されないようにする
 */
export const useRetainedFileUrlRef = (fileKey: string) =>
  useCallback(
    (image: HTMLImageElement | null) => (image ? retainFileUrl(fileKey) : undefined),
    [fileKey]
  );
