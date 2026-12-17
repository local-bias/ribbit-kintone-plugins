import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormLayoutState, createCurrentAppFieldsAtom, currentAppIdAtom } from '@repo/jotai';
import { flatLayout } from '@repo/utils';
import { atom } from 'jotai';
import { derive } from 'jotai-derive';
import { GUEST_SPACE_ID } from '@/lib/global';

export const currentAppFormFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
});

export const currentAppFileFieldsAtom = derive(
  [currentAppFormFieldsAtom],
  (currentAppFormFields) => {
    return currentAppFormFields.filter(
      (field) => field.type === 'FILE'
    ) as kintoneAPI.property.File[];
  }
);

export const currentAppFormLayoutAtom = atom((get) => {
  return get(
    appFormLayoutState({
      app: get(currentAppIdAtom),
      guestSpaceId: GUEST_SPACE_ID,
      preview: true,
    })
  );
});

export const currentAppSpaceFieldsAtom = derive(
  [currentAppFormLayoutAtom],
  (currentAppFormLayout) => {
    const fields = flatLayout(currentAppFormLayout);
    const spaces = fields.filter((field) => field.type === 'SPACER') as kintoneAPI.layout.Spacer[];
    return spaces.filter((space) => space.elementId);
  }
);
