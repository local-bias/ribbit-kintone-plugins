import { atom } from 'jotai';
import type { AiMappingResponse } from '@/lib/ai/mapping-types';
import type { LoadedTemplateAsset } from '@/lib/template-repository';
import type { ReportTemplateDocument } from '@/schema/report-template';

export type DesignerModalState =
  | { open: false }
  | {
      open: true;
      asset: LoadedTemplateAsset;
      draftDocument: ReportTemplateDocument;
      pendingBasePdf: { name: string; bytes: Uint8Array } | null;
      pendingContinuationPdf: { name: string; bytes: Uint8Array } | null;
      /** デザイナーインスタンスの再描画を促す世代カウンタ */
      templateRevision: number;
      /** 未保存の変更があるか */
      dirty: boolean;
    };

export const designerModalAtom = atom<DesignerModalState>({ open: false });

export const aiSuggestionStateAtom = atom<{
  loading: boolean;
  error: string | null;
  response: AiMappingResponse | null;
  selectedIds: string[];
  applySubtablePagination: boolean;
  pageDimensions: Array<{ widthMm: number; heightMm: number }>;
}>({
  loading: false,
  error: null,
  response: null,
  selectedIds: [],
  applySubtablePagination: true,
  pageDimensions: [],
});
