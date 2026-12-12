import { Alert, Badge, Button, Checkbox, Stack, TextareaField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import { aiSuggestionStateAtom } from '@/config/states/designer';
import { commonConfigAtom } from '@/config/states/plugin';
import { applyMappingSuggestionsToDocument } from '@/lib/ai/mapping-applier';
import { createAiMappingProvider } from '@/lib/ai/mapping-provider';
import type { AiMappingSuggestionItem, KintoneFieldSummary } from '@/lib/ai/mapping-types';
import { analyzePdfForMapping } from '@/lib/ai/pdf-analyzer';
import type { ReportTemplateDocument } from '@/schema/report-template';

type AiPanelProps = {
  document: ReportTemplateDocument;
  basePdfBytes: Uint8Array | null;
  fields: readonly KintoneFieldSummary[];
  primaryFontName: string;
  onApplyDocument: (next: ReportTemplateDocument, appliedNames: string[]) => void;
};

const confidenceTone: Record<'high' | 'medium' | 'low', 'success' | 'warning' | 'destructive'> = {
  high: 'success',
  medium: 'warning',
  low: 'destructive',
};

const getMissingFieldWarning = (
  item: AiMappingSuggestionItem,
  normalFieldCodes: ReadonlySet<string>,
  subtableColumnMap: ReadonlyMap<string, ReadonlySet<string>>
): string | null => {
  if (item.binding.sourceType === 'field') {
    if (!item.binding.fieldCode || !normalFieldCodes.has(item.binding.fieldCode)) {
      return `存在しないフィールドコード: ${item.binding.fieldCode || '(空)'}`;
    }
  } else if (item.binding.sourceType === 'subtable-column') {
    const cols = subtableColumnMap.get(item.binding.subtableCode);
    if (!cols) {
      return `存在しないサブテーブル / 関連レコード: ${item.binding.subtableCode || '(空)'}`;
    }
    if (!cols.has(item.binding.subtableColumnCode)) {
      return `存在しない列コード: ${item.binding.subtableColumnCode || '(空)'}`;
    }
  }
  return null;
};

export const AiPanel: FC<AiPanelProps> = ({
  document: doc,
  basePdfBytes,
  fields,
  primaryFontName,
  onApplyDocument,
}) => {
  const common = useAtomValue(commonConfigAtom);
  const [aiState, setAiState] = useAtom(aiSuggestionStateAtom);
  const [instruction, setInstruction] = useState('');
  const abortControllerRef = useRef<AbortController | null>(null);

  const { normalFieldCodes, subtableColumnMap } = useMemo(() => {
    const normal = new Set<string>();
    const subtables = new Map<string, Set<string>>();
    for (const f of fields) {
      if (f.type === 'SUBTABLE' || f.type === 'REFERENCE_TABLE') {
        subtables.set(f.code, new Set((f.subtableColumns ?? []).map((c) => c.code)));
      } else {
        normal.add(f.code);
      }
    }
    return { normalFieldCodes: normal, subtableColumnMap: subtables };
  }, [fields]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleAnalyzeAndSuggest = async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setAiState({
      loading: true,
      error: null,
      response: null,
      selectedIds: [],
      applySubtablePagination: true,
      pageDimensions: [],
    });

    try {
      const provider = createAiMappingProvider(common.ai);
      const analyzedPdf = basePdfBytes
        ? await analyzePdfForMapping({
            pdfBytes: basePdfBytes,
            includePageImages: provider.supportsVision,
          })
        : null;

      controller.signal.throwIfAborted();

      const pageDimensions = analyzedPdf
        ? analyzedPdf.pages.map((p) => ({ widthMm: p.widthMm, heightMm: p.heightMm }))
        : [];

      const response = await provider.suggestMappings({
        analyzedPdf,
        blankPageSize: { widthMm: doc.blankPage.width, heightMm: doc.blankPage.height },
        fields: [...fields],
        userInstruction: instruction,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      const validIds = response.suggestions
        .filter((s) => getMissingFieldWarning(s, normalFieldCodes, subtableColumnMap) === null)
        .map((s) => s.id);

      setAiState({
        loading: false,
        error: null,
        response,
        selectedIds: validIds,
        applySubtablePagination: Boolean(
          response.subtablePaginationSuggestion?.enabled &&
            subtableColumnMap.has(response.subtablePaginationSuggestion.subtableCode)
        ),
        pageDimensions,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        setAiState((prev) => ({ ...prev, loading: false, error: 'AI推論をキャンセルしました。' }));
        return;
      }
      setAiState({
        loading: false,
        error: error instanceof Error ? error.message : String(error),
        response: null,
        selectedIds: [],
        applySubtablePagination: true,
        pageDimensions: [],
      });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
  };

  const toggleSelection = (id: string) => {
    setAiState((prev) => ({
      ...prev,
      selectedIds: prev.selectedIds.includes(id)
        ? prev.selectedIds.filter((item) => item !== id)
        : [...prev.selectedIds, id],
    }));
  };

  const handleApplySelected = () => {
    if (!aiState.response) return;
    const selectedSet = new Set(aiState.selectedIds);
    const updated = applyMappingSuggestionsToDocument({
      document: doc,
      suggestions: aiState.response.suggestions,
      selectedIds: selectedSet,
      applySubtablePagination: aiState.applySubtablePagination,
      subtablePaginationSuggestion: aiState.response.subtablePaginationSuggestion,
      pageDimensions: aiState.pageDimensions,
      primaryFontName,
    });
    const appliedNames = aiState.response.suggestions
      .filter((item) => selectedSet.has(item.id))
      .map((item) => item.schemaName);
    onApplyDocument(updated, appliedNames);
  };

  return (
    <Stack gap='md'>
      <p className='m-0 text-xs leading-[1.6] text-fg-muted'>
        ベース PDF（寸法・AcroForm 欄・ページ画像）とこのアプリの kintone
        フィールド定義から、配置座標とマッピング案を自動提案します。反映後はキャンバス上でそのまま微調整できます。
      </p>

      <TextareaField
        label='AI への補足指示（任意）'
        width='full'
        rows={3}
        placeholder='例: 金額はカンマ区切り＆右揃え、発行日は和暦（令和○年○月○日）でマッピングしてください。'
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
      />

      <div className='flex items-center gap-2'>
        <Button
          variant='primary'
          size='sm'
          fullWidth
          loading={aiState.loading}
          startIcon={<Sparkles className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={handleAnalyzeAndSuggest}
        >
          {aiState.loading ? 'PDF解析＆AI推論中...' : 'AI でマッピング案を提案'}
        </Button>

        {aiState.loading && (
          <Button
            variant='destructive-outline'
            size='sm'
            startIcon={<XCircle className='h-3.5 w-3.5' strokeWidth={1.75} />}
            onClick={handleCancel}
          >
            中断
          </Button>
        )}
      </div>

      {aiState.error && <Alert tone='destructive'>{aiState.error}</Alert>}

      {aiState.response && (
        <Stack gap='sm'>
          {aiState.response.summary && <Alert tone='info'>{aiState.response.summary}</Alert>}

          {aiState.response.subtablePaginationSuggestion?.enabled && (
            <div className='rounded-control border border-primary-border bg-primary-wash p-2.5'>
              <Checkbox
                checked={aiState.applySubtablePagination}
                onCheckedChange={(checked) =>
                  setAiState((prev) => ({ ...prev, applySubtablePagination: checked }))
                }
                label={`固定枠サブテーブル改ページを適用（${aiState.response.subtablePaginationSuggestion.subtableCode}: 1頁目${aiState.response.subtablePaginationSuggestion.rowsPerFirstPage}行 / 続紙${aiState.response.subtablePaginationSuggestion.rowsPerContinuationPage}行）`}
              />
            </div>
          )}

          <div className='space-y-1.5'>
            {aiState.response.suggestions.map((item) => {
              const checked = aiState.selectedIds.includes(item.id);
              const warning = getMissingFieldWarning(item, normalFieldCodes, subtableColumnMap);
              return (
                <div
                  key={item.id}
                  className={`rounded-control border p-2.5 transition ${
                    checked ? 'border-primary-border bg-primary-wash' : 'border-hairline bg-surface'
                  }`}
                >
                  <div className='flex items-start gap-2'>
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleSelection(item.id)}
                      aria-label={item.label || item.schemaName}
                    />
                    <div className='min-w-0 flex-1 space-y-1'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='truncate text-xs font-semibold text-fg'>
                          {item.label || item.schemaName}
                        </span>
                        <Badge tone={confidenceTone[item.confidence]}>{item.confidence}</Badge>
                      </div>
                      <div className='text-2xs text-fg-body tabular-nums'>
                        {item.binding.sourceType === 'field'
                          ? `フィールド: ${item.binding.fieldCode}`
                          : item.binding.sourceType === 'subtable-column'
                            ? `明細: ${item.binding.subtableCode}.${item.binding.subtableColumnCode}`
                            : `システム: ${item.binding.systemKey}`}
                        {` / (${Math.round(item.position.x)}, ${Math.round(item.position.y)}mm)`}
                      </div>
                      {warning && (
                        <div className='flex items-center gap-1 text-2xs text-warning-fg'>
                          <AlertTriangle className='h-3 w-3 shrink-0' strokeWidth={1.75} />
                          <span>{warning}</span>
                        </div>
                      )}
                      {item.reason && (
                        <div className='text-2xs text-fg-muted leading-[1.45]'>{item.reason}</div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <Button
            variant='primary'
            size='sm'
            fullWidth
            disabled={aiState.selectedIds.length === 0 && !aiState.applySubtablePagination}
            startIcon={<CheckCircle2 className='h-4 w-4' strokeWidth={1.75} />}
            onClick={handleApplySelected}
          >
            選択した {aiState.selectedIds.length} 件をキャンバスへ反映
          </Button>
        </Stack>
      )}
    </Stack>
  );
};
