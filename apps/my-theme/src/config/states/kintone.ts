import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';

export const currentAppFieldsAtom = createCurrentAppFieldsAtom({
  guestSpaceId: GUEST_SPACE_ID,
  debug: isDev,
});
