import { atom } from 'jotai';
import type { SmartViewAuthResult, SmartViewDesktopEdition } from './contract';
import { CsvDownloadButtonOss } from './desktop-oss-components';

const ossAuthAtom = atom<Promise<SmartViewAuthResult>>(async () => ({
  authorized: true,
}));

const falseAtom = atom(false);

const noopCellDoubleClickAtom = atom(
  null,
  async (
    _get,
    _set,
    _params: { recordId: string; columnIndex: number; joinedIndex?: number; anchorEl: HTMLElement }
  ) => false
);

const NoopComponent = () => null;

export const smartViewDesktopEdition: SmartViewDesktopEdition = {
  authAtom: ossAuthAtom,
  useInitializeJoinedData: () => undefined,
  preCacheOnIndexShow: () => undefined,
  AppOverlays: NoopComponent,
  AppIconSymbols: NoopComponent,
  BulkUpdateButton: NoopComponent,
  CsvDownloadButton: CsvDownloadButtonOss,
  PaginationChunkControl: NoopComponent,
  TableCellActions: NoopComponent,
  TableActionPlaceholderIcon: NoopComponent,
  InlineCellEditor: NoopComponent,
  ViewCardCellActions: NoopComponent,
  isRecordUpdatedAtom: () => falseAtom,
  handleCellDoubleClickAtom: noopCellDoubleClickAtom,
};
