import { atom } from 'jotai';
import { RESET } from 'jotai/utils';
import {
  previewContentTypeAtom,
  previewFileKeyAtom,
  previewFileNameAtom,
  previewRequestIdAtom,
  showDrawerAtom,
} from '../public-state';

export type OpenPreviewParams = {
  fileKey: string;
  fileName: string;
  contentType?: string;
};

export const handleDrawerOpenAtom = atom(null, (get, set, params: OpenPreviewParams) => {
  set(previewFileKeyAtom, params.fileKey);
  set(previewFileNameAtom, params.fileName);
  set(previewContentTypeAtom, params.contentType ?? null);
  set(previewRequestIdAtom, get(previewRequestIdAtom) + 1);
  set(showDrawerAtom, true);
});

export const handleDrawerCloseAtom = atom(null, (_, set) => {
  set(showDrawerAtom, false);
  set(previewFileKeyAtom, RESET);
  set(previewFileNameAtom, RESET);
  set(previewContentTypeAtom, RESET);
});
