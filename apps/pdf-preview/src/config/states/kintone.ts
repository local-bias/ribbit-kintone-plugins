import { createCurrentAppFieldsAtom } from '@repo/jotai';
import { GUEST_SPACE_ID } from '@/lib/global';

export const currentAppFieldsAtom = createCurrentAppFieldsAtom({ guestSpaceId: GUEST_SPACE_ID });
