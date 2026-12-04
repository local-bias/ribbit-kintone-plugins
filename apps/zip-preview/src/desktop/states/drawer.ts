import type { KintoneFileIntegrationParams } from '@repo/plugin';
import { atom } from 'jotai';
import { RESET } from 'jotai/utils';
import {
  previewZipFileKeyAtom,
  previewZipFileNameAtom,
  selectedFileContentKeyAtom,
} from '../public-state';

export type OpenZipPreviewParams = KintoneFileIntegrationParams;

export const showDrawerAtom = atom(false);

export const handleDrawerOpenAtom = atom(null, (_, set, params: OpenZipPreviewParams) => {
  set(previewZipFileKeyAtom, params.fileKey);
  set(previewZipFileNameAtom, params.fileName);
  set(selectedFileContentKeyAtom, RESET);
  set(showDrawerAtom, true);
});

export const handleDrawerCloseAtom = atom(null, (_, set) => {
  set(showDrawerAtom, false);
  set(previewZipFileKeyAtom, RESET);
  set(previewZipFileNameAtom, RESET);
  set(selectedFileContentKeyAtom, RESET);
});
