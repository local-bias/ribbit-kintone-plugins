import { lookupEdition } from '#edition';
import { atom } from '@repo/jotai';
import { atomWithReset } from '@repo/jotai/utils';
import { atomFamily } from 'jotai-family';
import { srcAppAtom } from './kintone';
import { type AttachmentAtomParams, areAttachmentsEqual, pluginConditionAtom } from './plugin';

export const dialogPageChunkAtom = atomFamily((conditionId: string) =>
  atom((get) =>
    lookupEdition.features.paginationChunkEditable
      ? get(pluginConditionAtom(conditionId)).paginationChunk
      : lookupEdition.defaultPaginationChunk
  )
);
export const dialogPageIndexAtom = atomFamily(
  (_params: AttachmentAtomParams) => atom(1),
  areAttachmentsEqual
);
export const isDialogShownAtom = atomFamily(
  (_params: AttachmentAtomParams) => atom(false),
  areAttachmentsEqual
);

export const dialogTitleAtom = atomFamily((conditionId: string) => {
  return atom(async (get) => {
    const app = await get(srcAppAtom(conditionId));
    return app.name;
  });
});

export const dialogLoadingAtom = atomFamily(
  (_params: AttachmentAtomParams) => atom(false),
  areAttachmentsEqual
);

export const focusedRowIndexAtom = atomFamily(
  (_params: AttachmentAtomParams) => atomWithReset(-1),
  areAttachmentsEqual
);
