import { atom } from 'jotai';
import type { RestoreDiffItem } from '@/lib/record-serializer';
import type { DraftEnvelope } from '@/schema/draft-envelope';
import type { AutosaveStatus } from './autosave-controller';

export type PendingDraftContext = {
  envelope: DraftEnvelope;
  currentRevision: string | null;
  isRevisionConflict: boolean;
  diffs: RestoreDiffItem[];
  hasFileFields: boolean;
  presentation: 'banner' | 'dialog';
};

export type DesktopActions = {
  onRestore: () => Promise<void>;
  onDiscard: () => Promise<void>;
  onSaveNow: () => Promise<void>;
  onDeleteCurrent: () => Promise<void>;
  onOpenDraft: (draft: DraftEnvelope) => void;
  onDeleteDraft: (draft: DraftEnvelope) => Promise<void>;
  onClearAllDrafts: () => Promise<void>;
  onRefreshList: () => Promise<void>;
};

const noopAsync = async () => undefined;
const noop = () => undefined;

export const defaultDesktopActions: DesktopActions = {
  onRestore: noopAsync,
  onDiscard: noopAsync,
  onSaveNow: noopAsync,
  onDeleteCurrent: noopAsync,
  onOpenDraft: noop,
  onDeleteDraft: noopAsync,
  onClearAllDrafts: noopAsync,
  onRefreshList: noopAsync,
};

export const autosaveStatusAtom = atom<AutosaveStatus>({ state: 'idle' });
export const pendingDraftAtom = atom<PendingDraftContext | null>(null);
export const isDiffExpandedAtom = atom<boolean>(false);
export const draftListAtom = atom<DraftEnvelope[]>([]);
export const isDraftListOpenAtom = atom<boolean>(false);
export const showStatusBarAtom = atom<boolean>(true);
export const showIndexBadgeAtom = atom<boolean>(true);
export const hasCurrentDraftAtom = atom<boolean>(false);
export const currentDraftKeyAtom = atom<string | null>(null);
export const desktopActionsAtom = atom<DesktopActions>(defaultDesktopActions);
