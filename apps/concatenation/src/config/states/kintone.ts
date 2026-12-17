import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { derive } from 'jotai-derive';
import { GUEST_SPACE_ID } from '@/lib/global';

export const currentAppFormFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
});

export const stringFieldsAtom = derive([currentAppFormFieldsAtom], (fields) => {
  return fields.filter(
    (field) =>
      field.type === 'SINGLE_LINE_TEXT' ||
      field.type === 'MULTI_LINE_TEXT' ||
      field.type === 'RICH_TEXT'
  );
});

export const subtableFieldsAtom = derive([currentAppFormFieldsAtom], (fields) => {
  return fields.filter((field) => field.type === 'SUBTABLE');
});

export const flatFieldsState = derive([currentAppFormFieldsAtom], (fields) => {
  return fields.flatMap((field) => {
    if (field.type === 'SUBTABLE') {
      return Object.values(field.fields);
    }
    return field;
  });
});
