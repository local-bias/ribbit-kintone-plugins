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
  fields: KintoneFieldSummary[];
  primaryFontName: string;
  onApplyDocument: (next: ReportTemplateDocument) => void;
};

const confidenceColor: Record<'high' | 'medium' | 'low', { bg: string; fg: string }> = {
  high: { bg: '#dcfce7', fg: '#166534' },
  medium: { bg: '#fef9c3', fg: '#854d0e' },
  low: { bg: '#fee2e2', fg: '#991b1b' },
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
      return `存在しないサブテーブル: ${item.binding.subtableCode || '(空)'}`;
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
      if (f.type === 'SUBTABLE') {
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
        fields,
        userInstruction: instruction,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      // 実在フィールドに一致する提案のみ初期選択にする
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
    const updated = applyMappingSuggestionsToDocument({
      document: doc,
      suggestions: aiState.response.suggestions,
      selectedIds: new Set(aiState.selectedIds),
      applySubtablePagination: aiState.applySubtablePagination,
      subtablePaginationSuggestion: aiState.response.subtablePaginationSuggestion,
      pageDimensions: aiState.pageDimensions,
      primaryFontName,
    });
    onApplyDocument(updated);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 12, color: '#4b5563', lineHeight: 1.6 }}>
        ベースPDF（寸法・AcroForm欄・ページ画像）とこのアプリのkintoneフィールド定義をAIへ渡し、配置座標とマッピング案を自動生成します。内容を確認・選択してからデザイナーへ反映できます。
      </div>

      <label style={{ display: 'block' }}>
        <span
          style={{
            display: 'block',
            fontSize: 11,
            fontWeight: 600,
            color: '#4b5563',
            marginBottom: 4,
          }}
        >
          AIへの補足指示（任意）
        </span>
        <textarea
          rows={3}
          placeholder='例: 金額はカンマ区切り＆右揃え、発行日は和暦（令和○年○月○日）でマッピングしてください。'
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          style={{
            width: '100%',
            padding: 8,
            border: '1px solid #d1d5db',
            borderRadius: 6,
            fontSize: 12,
            boxSizing: 'border-box',
            resize: 'vertical',
          }}
        />
      </label>

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type='button'
          disabled={aiState.loading}
          onClick={handleAnalyzeAndSuggest}
          style={{
            flex: 1,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '9px 14px',
            borderRadius: 6,
            border: 'none',
            backgroundColor: aiState.loading ? '#9ca3af' : '#7c3aed',
            color: '#fff',
            fontSize: 13,
            fontWeight: 600,
            cursor: aiState.loading ? 'wait' : 'pointer',
          }}
        >
          <Sparkles size={15} />
          {aiState.loading ? 'PDF解析＆AI推論中...' : 'AIでマッピング案を提案'}
        </button>

        {aiState.loading && (
          <button
            type='button'
            onClick={handleCancel}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '9px 12px',
              borderRadius: 6,
              border: '1px solid #fca5a5',
              backgroundColor: '#fff',
              color: '#b91c1c',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <XCircle size={14} /> 中断
          </button>
        )}
      </div>

      {aiState.error && (
        <div
          style={{
            padding: 10,
            borderRadius: 6,
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: 12,
            lineHeight: 1.5,
          }}
        >
          {aiState.error}
        </div>
      )}

      {aiState.response && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {aiState.response.summary && (
            <div
              style={{
                padding: 10,
                borderRadius: 6,
                backgroundColor: '#f5f3ff',
                border: '1px solid #ddd6fe',
                color: '#4c1d95',
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              {aiState.response.summary}
            </div>
          )}

          {aiState.response.subtablePaginationSuggestion?.enabled && (
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 6,
                padding: 8,
                borderRadius: 6,
                border: '1px solid #bfdbfe',
                backgroundColor: '#eff6ff',
                fontSize: 12,
              }}
            >
              <input
                type='checkbox'
                checked={aiState.applySubtablePagination}
                onChange={(e) =>
                  setAiState((prev) => ({ ...prev, applySubtablePagination: e.target.checked }))
                }
              />
              <span>
                固定枠サブテーブル改ページを適用（
                {aiState.response.subtablePaginationSuggestion.subtableCode}: 1頁目
                {aiState.response.subtablePaginationSuggestion.rowsPerFirstPage}行 / 続紙
                {aiState.response.subtablePaginationSuggestion.rowsPerContinuationPage}行）
              </span>
            </label>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {aiState.response.suggestions.map((item) => {
              const checked = aiState.selectedIds.includes(item.id);
              const badge = confidenceColor[item.confidence];
              const warning = getMissingFieldWarning(item, normalFieldCodes, subtableColumnMap);
              return (
                <label
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: 8,
                    borderRadius: 6,
                    border: checked ? '1px solid #7c3aed' : '1px solid #e5e7eb',
                    backgroundColor: checked ? '#faf5ff' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type='checkbox'
                    checked={checked}
                    onChange={() => toggleSelection(item.id)}
                    style={{ marginTop: 2 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>
                        {item.label || item.schemaName}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          padding: '1px 6px',
                          borderRadius: 999,
                          backgroundColor: badge.bg,
                          color: badge.fg,
                        }}
                      >
                        {item.confidence}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: '#374151', marginTop: 2 }}>
                      {item.binding.sourceType === 'field'
                        ? `フィールド: ${item.binding.fieldCode}`
                        : item.binding.sourceType === 'subtable-column'
                          ? `明細: ${item.binding.subtableCode}.${item.binding.subtableColumnCode}`
                          : `システム: ${item.binding.systemKey}`}
                      {` / (${Math.round(item.position.x)}, ${Math.round(item.position.y)}mm)`}
                    </div>
                    {warning && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11,
                          color: '#b45309',
                          marginTop: 3,
                        }}
                      >
                        <AlertTriangle size={12} /> {warning}
                      </div>
                    )}
                    {item.reason && (
                      <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>
                        {item.reason}
                      </div>
                    )}
                  </div>
                </label>
              );
            })}
          </div>

          <button
            type='button'
            disabled={aiState.selectedIds.length === 0 && !aiState.applySubtablePagination}
            onClick={handleApplySelected}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '9px 14px',
              borderRadius: 6,
              border: 'none',
              backgroundColor: '#059669',
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <CheckCircle2 size={15} />
            選択した {aiState.selectedIds.length} 件をデザイナーへ反映
          </button>
        </div>
      )}
    </div>
  );
};
