import type { Atom, WritableAtom } from 'jotai';
import type { FC } from 'react';
import type { TableRow } from '@/desktop/static';
import type { PluginCondition } from '@/schema/plugin-config';

export type SmartViewAuthResult =
  | { authorized: true }
  | { authorized: false; errorMessage: string };

export type SmartViewEdition = {
  readonly id: 'oss' | 'plus';
  readonly key: 'smart-view' | 'smart-view-plus';
  readonly localStorageKey: string;
  readonly bannerUrl: string;
  readonly defaultPaginationChunk: number;
  readonly limits: {
    /** null は無制限 */
    readonly maxExtractedInputs: number | null;
    readonly maxFormatRules: number | null;
    readonly maxMinigraphFields: number | null;
  };
  readonly features: {
    readonly join: boolean;
    readonly edit: boolean;
    readonly delete: boolean;
    readonly bulkUpdate: boolean;
    readonly csvExport: boolean;
    readonly sortable: boolean;
    readonly paginationChunkEditable: boolean;
  };
};

export type SmartViewConfigEdition = {
  readonly JoinConditionForm: FC;
  readonly OperationsTabContent: FC;
};

export type SmartViewDesktopEdition = {
  readonly authAtom: Atom<Promise<SmartViewAuthResult>>;
  readonly useInitializeJoinedData: () => void;
  readonly preCacheOnIndexShow: (condition: PluginCondition) => void;
  readonly AppOverlays: FC;
  readonly AppIconSymbols: FC;
  readonly BulkUpdateButton: FC;
  readonly CsvDownloadButton: FC;
  readonly PaginationChunkControl: FC;
  readonly TableCellActions: FC<{ tableRow: TableRow }>;
  readonly TableActionPlaceholderIcon: FC;
  readonly InlineCellEditor: FC;
  readonly ViewCardCellActions: FC<{ recordId: string; tableRow: TableRow }>;
  readonly isRecordUpdatedAtom: (recordId: string) => Atom<boolean>;
  readonly handleCellDoubleClickAtom: WritableAtom<
    null,
    [{ recordId: string; columnIndex: number; joinedIndex?: number; anchorEl: HTMLElement }],
    Promise<boolean>
  >;
};
