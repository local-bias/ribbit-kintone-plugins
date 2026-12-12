import {
  Badge,
  Button,
  Checkbox,
  Combobox,
  type ComboboxOption,
  getKintoneFieldTypeIcon,
  getKintoneFieldTypeLabel,
  IconButton,
  rbToast,
  SelectField,
  Stack,
  TextareaField,
  TextField,
} from '@repo/design-system';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalJustifyCenter,
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Layers,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, type FC, useEffect, useMemo, useRef, useState } from 'react';
import type { KintoneFieldSummary } from '@/lib/ai/mapping-types';
import {
  ensureSubtableMultiRowConfig,
  inferFormatKind,
  SYSTEM_BINDING_OPTIONS,
  updateSubtablePagination,
  upsertSubtableRepeater,
} from '@/lib/editor/document-ops';
import { getMinDimensionsMm, roundMm } from '@/lib/editor/geometry';
import {
  type AlignmentAction,
  type EditorSchemaItem,
  PAPER_PRESETS,
  type PageMetrics,
  type PaperPresetId,
} from '@/lib/editor/types';
import { detectSupportedPdfImageMime } from '@/lib/pdf/generator';
import {
  createDefaultFieldFormat,
  type DateFormatPattern,
  type FieldBinding,
  type FieldFormatKind,
  type ReportTemplateDocument,
  type RoundingMode,
  SUBTABLE_ROW_NUMBER_COLUMN,
  type SystemBindingKey,
} from '@/schema/report-template';
import { AiPanel } from './ai-panel';
import { NumericTextField } from './numeric-text-field';
import { PaginationPanel } from './pagination-panel';

export type RightInspectorTab = 'inspector' | 'pagination' | 'ai';

type InspectorPanelProps = {
  activeTab: RightInspectorTab;
  onChangeTab: (tab: RightInspectorTab) => void;
  document: ReportTemplateDocument;
  pageMetrics: PageMetrics;
  basePdfBytes: Uint8Array | null;
  hasBasePdf: boolean;
  hasContinuationPdfField: boolean;
  continuationPdfName: string;
  fields: readonly KintoneFieldSummary[];
  primaryFontName: string;
  currentItems: readonly EditorSchemaItem[];
  selectedNames: ReadonlySet<string>;
  isContinuation: boolean;
  allowAutoPagination: boolean;
  continuationInheritsFirstPage: boolean;
  onUpdateItem: (schemaName: string, patch: Record<string, unknown>) => void;
  onLiveUpdateItem: (schemaName: string, patch: Record<string, unknown>) => void;
  onBeginBatchEdit: () => void;
  onCommitBatchEdit: () => void;
  onRenameItem: (oldName: string, newName: string) => { ok: boolean; error?: string };
  onUpsertBinding: (binding: FieldBinding) => void;
  onRemoveBinding: (schemaName: string) => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onAlignSelected: (action: AlignmentAction) => void;
  onReorderItem: (schemaName: string, direction: 'front' | 'back') => void;
  onUpdateDocument: (next: ReportTemplateDocument) => void;
  onApplyAiDocument: (next: ReportTemplateDocument, appliedNames: string[]) => void;
  onSelectContinuationPdf: (file: { name: string; bytes: Uint8Array }) => void;
  onOpenContinuationPage: () => void;
  onResetContinuationToInherit: () => void;
};

const detectPaperPreset = (width: number, height: number): PaperPresetId => {
  const matched = PAPER_PRESETS.find(
    (p) => Math.abs(p.widthMm - width) < 0.5 && Math.abs(p.heightMm - height) < 0.5
  );
  return matched ? matched.id : 'custom';
};

const uint8ArrayToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

export const InspectorPanel: FC<InspectorPanelProps> = ({
  activeTab,
  onChangeTab,
  document: doc,
  pageMetrics,
  basePdfBytes,
  hasBasePdf,
  hasContinuationPdfField,
  continuationPdfName,
  fields,
  primaryFontName,
  currentItems,
  selectedNames,
  isContinuation,
  allowAutoPagination,
  continuationInheritsFirstPage,
  onUpdateItem,
  onLiveUpdateItem,
  onBeginBatchEdit,
  onCommitBatchEdit,
  onRenameItem,
  onUpsertBinding,
  onRemoveBinding,
  onDeleteSelected,
  onDuplicateSelected,
  onAlignSelected,
  onReorderItem,
  onUpdateDocument,
  onApplyAiDocument,
  onSelectContinuationPdf,
  onOpenContinuationPage,
  onResetContinuationToInherit,
}) => {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const selectedItems = useMemo(
    () => currentItems.filter((item) => selectedNames.has(item.name)),
    [currentItems, selectedNames]
  );
  const singleItem = selectedItems.length === 1 ? (selectedItems[0] ?? null) : null;

  const [nameDraft, setNameDraft] = useState(singleItem?.name ?? '');
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(singleItem?.name ?? '');
    setNameError(null);
  }, [singleItem?.name]);

  const normalFields = useMemo(
    () => fields.filter((f) => f.type !== 'SUBTABLE' && f.type !== 'REFERENCE_TABLE'),
    [fields]
  );
  const subtables = useMemo(
    () => fields.filter((f) => f.type === 'SUBTABLE' || f.type === 'REFERENCE_TABLE'),
    [fields]
  );

  const normalFieldOptions = useMemo<ComboboxOption[]>(
    () =>
      normalFields.map((f) => ({
        value: f.code,
        label: f.label,
        meta: `${f.code} · ${getKintoneFieldTypeLabel(f.type)}`,
        icon: getKintoneFieldTypeIcon(f.type, 15),
        keywords: [f.code, f.type],
      })),
    [normalFields]
  );

  const subtableOptions = useMemo<ComboboxOption[]>(
    () =>
      subtables.map((st) => ({
        value: st.code,
        label: st.label,
        meta:
          st.type === 'REFERENCE_TABLE'
            ? `${st.code} · 関連レコード (アプリ#${st.relatedAppId ?? '?'}) · 列 ${st.subtableColumns?.length ?? 0} 件`
            : `${st.code} · サブテーブル · 列 ${st.subtableColumns?.length ?? 0} 件`,
        icon: getKintoneFieldTypeIcon(st.type, 15),
      })),
    [subtables]
  );

  const singleBinding: FieldBinding | null = useMemo(() => {
    if (!singleItem) return null;
    const found = doc.bindings.find((b) => b.schemaName === singleItem.name);
    if (found) return found;
    return {
      schemaName: singleItem.name,
      sourceType: 'static',
      fieldCode: '',
      subtableCode: '',
      subtableColumnCode: '',
      systemKey: 'pageOfTotal',
      format: createDefaultFieldFormat(singleItem.type === 'image' ? 'image' : 'text'),
    };
  }, [singleItem, doc.bindings]);

  const selectedSubtable = useMemo(
    () => subtables.find((st) => st.code === singleBinding?.subtableCode),
    [subtables, singleBinding?.subtableCode]
  );

  const subtableColumnOptions = useMemo<ComboboxOption[]>(() => {
    const baseCols = (selectedSubtable?.subtableColumns ?? []).map((col) => ({
      value: col.code,
      label: col.label,
      meta: `${col.code} · ${getKintoneFieldTypeLabel(col.type)}`,
      icon: getKintoneFieldTypeIcon(col.type, 15),
    }));
    if (!selectedSubtable) return baseCols;
    return [
      {
        value: SUBTABLE_ROW_NUMBER_COLUMN,
        label: '行番号 (No.)',
        meta: '通し連番 (1, 2, 3...)',
        icon: getKintoneFieldTypeIcon('NUMBER', 15),
      },
      ...baseCols,
    ];
  }, [selectedSubtable]);

  const handleCommitRename = () => {
    if (!singleItem) return;
    if (nameDraft.trim() === singleItem.name) {
      setNameError(null);
      return;
    }
    const result = onRenameItem(singleItem.name, nameDraft);
    if (!result.ok) {
      setNameError(result.error ?? '要素名を変更できませんでした');
    } else {
      setNameError(null);
    }
  };

  const handleStaticImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!singleItem || continuationInheritsFirstPage) return;
    const targetName = singleItem.name;
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = detectSupportedPdfImageMime(bytes);
      if (!mime) {
        rbToast.error('PDF に埋め込み可能な PNG または JPEG 画像を選択してください');
        return;
      }
      const dataUrl = `data:${mime};base64,${uint8ArrayToBase64(bytes)}`;
      onUpdateItem(targetName, { content: dataUrl });
    } catch (error) {
      rbToast.error(
        `画像の読み込みに失敗しました: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  };

  const singleRec = (singleItem ?? {}) as Record<string, unknown>;
  const isTextLike =
    singleItem !== null &&
    (singleItem.type === 'text' ||
      singleItem.type === 'multiVariableText' ||
      singleItem.type === 'date' ||
      singleItem.type === 'dateTime' ||
      singleItem.type === 'time');
  const isShapeWithBorder =
    singleItem !== null && (singleItem.type === 'rectangle' || singleItem.type === 'ellipse');
  const isLine = singleItem !== null && singleItem.type === 'line';
  const isImage = singleItem !== null && singleItem.type === 'image';
  const supportsBinding = singleItem !== null && !isShapeWithBorder && !isLine;

  const { minWidth: minItemW, minHeight: minItemH } = singleItem
    ? getMinDimensionsMm(singleItem.type)
    : { minWidth: 3, minHeight: 2.5 };

  return (
    <aside className='flex w-84 shrink-0 flex-col border-l border-hairline bg-surface min-h-0'>
      {/* タブバー */}
      <div className='flex shrink-0 border-b border-hairline bg-bg-subtle p-1 gap-1'>
        <Button
          variant={activeTab === 'inspector' ? 'primary' : 'ghost'}
          size='sm'
          fullWidth
          startIcon={<Sliders className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={() => onChangeTab('inspector')}
        >
          要素設定
        </Button>
        <Button
          variant={activeTab === 'pagination' ? 'primary' : 'ghost'}
          size='sm'
          fullWidth
          startIcon={<Layers className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={() => onChangeTab('pagination')}
        >
          改ページ
        </Button>
        <Button
          variant={activeTab === 'ai' ? 'primary' : 'ghost'}
          size='sm'
          fullWidth
          startIcon={<Sparkles className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={() => onChangeTab('ai')}
        >
          AI補助
        </Button>
      </div>

      {/* パネル本体 */}
      <div className='flex-1 overflow-y-auto p-3.5'>
        {activeTab === 'inspector' && (
          <>
            {/* 未選択時: ページ全体設定 */}
            {selectedItems.length === 0 && (
              <Stack gap='md'>
                <div>
                  <div className='text-xs font-semibold text-fg'>テンプレート・用紙設定</div>
                  <p className='mt-1 mb-0 text-2xs text-fg-muted leading-[1.5]'>
                    キャンバス上の要素をクリックすると、位置・スタイル・kintone
                    フィールド紐付けをここで編集できます。
                  </p>
                </div>

                {!hasBasePdf && (
                  <Stack gap='sm'>
                    <SelectField
                      label='白紙用紙プリセット'
                      width='full'
                      value={detectPaperPreset(doc.blankPage.width, doc.blankPage.height)}
                      onChange={(e) => {
                        const preset = PAPER_PRESETS.find((p) => p.id === e.target.value);
                        if (!preset) return;
                        onUpdateDocument({
                          ...doc,
                          blankPage: {
                            ...doc.blankPage,
                            width: preset.widthMm,
                            height: preset.heightMm,
                          },
                        });
                      }}
                      options={[
                        ...PAPER_PRESETS.map((p) => ({ value: p.id, label: p.label })),
                        { value: 'custom', label: 'カスタムサイズ' },
                      ]}
                    />
                    <div className='grid grid-cols-2 gap-2'>
                      <NumericTextField
                        label='幅 (mm)'
                        min={50}
                        max={1000}
                        step={1}
                        value={doc.blankPage.width}
                        onCommit={(v) =>
                          onUpdateDocument({
                            ...doc,
                            blankPage: { ...doc.blankPage, width: v },
                          })
                        }
                      />
                      <NumericTextField
                        label='高さ (mm)'
                        min={50}
                        max={1000}
                        step={1}
                        value={doc.blankPage.height}
                        onCommit={(v) =>
                          onUpdateDocument({
                            ...doc,
                            blankPage: { ...doc.blankPage, height: v },
                          })
                        }
                      />
                    </div>
                  </Stack>
                )}

                {isContinuation && !continuationInheritsFirstPage && (
                  <div className='rounded-control border border-hairline bg-bg-subtle p-3 space-y-2'>
                    <div className='text-xs font-semibold text-fg'>続紙専用レイアウト編集中</div>
                    <p className='m-0 text-2xs text-fg-muted leading-[1.5]'>
                      1ページ目と同じレイアウトに戻したい場合は、続紙専用定義をクリアできます。
                    </p>
                    <Button
                      variant='destructive-outline'
                      size='sm'
                      fullWidth
                      onClick={onResetContinuationToInherit}
                    >
                      続紙専用レイアウトを解除（1頁目を再利用）
                    </Button>
                  </div>
                )}

                <div className='rounded-control border border-hairline bg-bg-subtle p-3 space-y-1.5 text-2xs text-fg-muted'>
                  <div className='font-semibold text-fg'>操作ガイド</div>
                  <div>• 左パレットからフィールドをドラッグ＆ドロップで即配置</div>
                  <div>• 要素クリックで選択、Shift+クリックや範囲ドラッグで複数選択</div>
                  <div>• 矢印キーで 0.5mm、Shift+矢印で 5mm 微調整</div>
                  <div>• Ctrl+Z / Ctrl+Y で Undo / Redo、Ctrl+D で複製</div>
                </div>
              </Stack>
            )}

            {/* 複数選択時: 一括整列＆操作 */}
            {selectedItems.length > 1 && (
              <Stack gap='md'>
                <div className='flex items-center justify-between'>
                  <span className='text-xs font-semibold text-fg'>
                    {selectedItems.length} 件の要素を選択中
                  </span>
                  <div className='flex items-center gap-1'>
                    <IconButton
                      aria-label='選択要素を複製'
                      title='複製 (Ctrl+D)'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      onClick={onDuplicateSelected}
                    >
                      <Copy className='h-3.5 w-3.5' strokeWidth={1.75} />
                    </IconButton>
                    <IconButton
                      aria-label='選択要素を削除'
                      title='削除 (Delete)'
                      size='sm'
                      tone='destructive'
                      disabled={continuationInheritsFirstPage}
                      onClick={onDeleteSelected}
                    >
                      <Trash2 className='h-3.5 w-3.5' strokeWidth={1.75} />
                    </IconButton>
                  </div>
                </div>

                <div>
                  <div className='mb-1.5 text-2xs font-semibold text-fg-muted'>整列</div>
                  <div className='grid grid-cols-3 gap-1.5'>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      startIcon={<AlignStartVertical className='h-3.5 w-3.5' />}
                      onClick={() => onAlignSelected('left')}
                    >
                      左揃え
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      startIcon={<AlignCenterVertical className='h-3.5 w-3.5' />}
                      onClick={() => onAlignSelected('centerX')}
                    >
                      左右中央
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      startIcon={<AlignEndVertical className='h-3.5 w-3.5' />}
                      onClick={() => onAlignSelected('right')}
                    >
                      右揃え
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      startIcon={<AlignStartHorizontal className='h-3.5 w-3.5' />}
                      onClick={() => onAlignSelected('top')}
                    >
                      上揃え
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      startIcon={<AlignCenterHorizontal className='h-3.5 w-3.5' />}
                      onClick={() => onAlignSelected('centerY')}
                    >
                      上下中央
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      startIcon={<AlignEndHorizontal className='h-3.5 w-3.5' />}
                      onClick={() => onAlignSelected('bottom')}
                    >
                      下揃え
                    </Button>
                  </div>
                </div>

                <div>
                  <div className='mb-1.5 text-2xs font-semibold text-fg-muted'>
                    均等配置・サイズ統一
                  </div>
                  <div className='grid grid-cols-2 gap-1.5'>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage || selectedItems.length < 3}
                      startIcon={<AlignHorizontalJustifyCenter className='h-3.5 w-3.5' />}
                      onClick={() => onAlignSelected('distributeH')}
                    >
                      水平に均等
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage || selectedItems.length < 3}
                      startIcon={<AlignVerticalJustifyCenter className='h-3.5 w-3.5' />}
                      onClick={() => onAlignSelected('distributeV')}
                    >
                      垂直に均等
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      onClick={() => onAlignSelected('sameWidth')}
                    >
                      幅を揃える
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      onClick={() => onAlignSelected('sameHeight')}
                    >
                      高さを揃える
                    </Button>
                  </div>
                </div>
              </Stack>
            )}

            {/* 単一要素選択時: 座標・スタイル・kintone紐付け統合編集 */}
            {singleItem && singleBinding && (
              <Stack key={singleItem.name} gap='md'>
                {/* ヘッダー＋操作 */}
                <div className='flex items-center justify-between gap-2'>
                  <Badge tone='primary'>{singleItem.type}</Badge>
                  <div className='flex items-center gap-0.5'>
                    <IconButton
                      aria-label='最前面へ'
                      title='最前面へ移動'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      onClick={() => onReorderItem(singleItem.name, 'front')}
                    >
                      <ArrowUpToLine className='h-3.5 w-3.5' strokeWidth={1.75} />
                    </IconButton>
                    <IconButton
                      aria-label='最背面へ'
                      title='最背面へ移動'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      onClick={() => onReorderItem(singleItem.name, 'back')}
                    >
                      <ArrowDownToLine className='h-3.5 w-3.5' strokeWidth={1.75} />
                    </IconButton>
                    <IconButton
                      aria-label='複製'
                      title='複製 (Ctrl+D)'
                      size='sm'
                      disabled={continuationInheritsFirstPage}
                      onClick={onDuplicateSelected}
                    >
                      <Copy className='h-3.5 w-3.5' strokeWidth={1.75} />
                    </IconButton>
                    <IconButton
                      aria-label='削除'
                      title='削除 (Delete)'
                      size='sm'
                      tone='destructive'
                      disabled={continuationInheritsFirstPage}
                      onClick={onDeleteSelected}
                    >
                      <Trash2 className='h-3.5 w-3.5' strokeWidth={1.75} />
                    </IconButton>
                  </div>
                </div>

                {/* 要素名 */}
                <TextField
                  label='要素名（一意キー）'
                  size='sm'
                  width='full'
                  disabled={continuationInheritsFirstPage}
                  value={nameDraft}
                  error={nameError ?? undefined}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onBlur={handleCommitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCommitRename();
                  }}
                />

                {/* 位置・サイズ (mm) */}
                <div>
                  <div className='mb-1.5 text-2xs font-semibold text-fg-muted'>
                    位置・サイズ (mm)
                  </div>
                  <div className='grid grid-cols-2 gap-2'>
                    <NumericTextField
                      label='X'
                      min={0}
                      max={Math.max(0, roundMm(pageMetrics.widthMm - singleItem.width))}
                      step={0.5}
                      disabled={continuationInheritsFirstPage}
                      value={singleItem.position.x}
                      onCommit={(v) =>
                        onUpdateItem(singleItem.name, {
                          position: { ...singleItem.position, x: v },
                        })
                      }
                    />
                    <NumericTextField
                      label='Y'
                      min={0}
                      max={Math.max(0, roundMm(pageMetrics.heightMm - singleItem.height))}
                      step={0.5}
                      disabled={continuationInheritsFirstPage}
                      value={singleItem.position.y}
                      onCommit={(v) =>
                        onUpdateItem(singleItem.name, {
                          position: { ...singleItem.position, y: v },
                        })
                      }
                    />
                    <NumericTextField
                      label='幅'
                      min={minItemW}
                      max={Math.max(minItemW, roundMm(pageMetrics.widthMm - singleItem.position.x))}
                      step={0.5}
                      disabled={continuationInheritsFirstPage}
                      value={singleItem.width}
                      onCommit={(v) => onUpdateItem(singleItem.name, { width: v })}
                    />
                    <NumericTextField
                      label='高さ'
                      min={minItemH}
                      max={Math.max(
                        minItemH,
                        roundMm(pageMetrics.heightMm - singleItem.position.y)
                      )}
                      step={0.5}
                      disabled={continuationInheritsFirstPage}
                      value={singleItem.height}
                      onCommit={(v) => onUpdateItem(singleItem.name, { height: v })}
                    />
                  </div>
                </div>

                {/* テキスト系スタイル */}
                {isTextLike && (
                  <Stack gap='sm'>
                    <div className='border-t border-hairline pt-3 text-2xs font-semibold text-fg-muted'>
                      文字スタイル
                    </div>

                    <div className='grid grid-cols-2 gap-2'>
                      <NumericTextField
                        label='フォントサイズ (pt)'
                        min={4}
                        max={72}
                        step={0.5}
                        disabled={continuationInheritsFirstPage}
                        value={typeof singleRec.fontSize === 'number' ? singleRec.fontSize : 10}
                        onCommit={(v) => onUpdateItem(singleItem.name, { fontSize: v })}
                      />
                      <NumericTextField
                        label='行間'
                        min={0.8}
                        max={3}
                        step={0.1}
                        disabled={continuationInheritsFirstPage}
                        value={
                          typeof singleRec.lineHeight === 'number' ? singleRec.lineHeight : 1.2
                        }
                        onCommit={(v) => onUpdateItem(singleItem.name, { lineHeight: v })}
                      />
                    </div>

                    <div className='grid grid-cols-2 gap-2'>
                      <div>
                        <div className='mb-1 text-2xs text-fg-muted'>水平揃え</div>
                        <div className='grid grid-cols-3 gap-1'>
                          {(
                            [
                              {
                                value: 'left',
                                label: '左揃え',
                                icon: <AlignLeft className='h-3.5 w-3.5' />,
                              },
                              {
                                value: 'center',
                                label: '中央揃え',
                                icon: <AlignCenterVertical className='h-3.5 w-3.5' />,
                              },
                              {
                                value: 'right',
                                label: '右揃え',
                                icon: <AlignRight className='h-3.5 w-3.5' />,
                              },
                            ] as const
                          ).map((opt) => {
                            const active = (singleRec.alignment ?? 'left') === opt.value;
                            return (
                              <Button
                                key={opt.value}
                                variant={active ? 'primary' : 'outline'}
                                size='sm'
                                aria-label={opt.label}
                                title={opt.label}
                                disabled={continuationInheritsFirstPage}
                                onClick={() =>
                                  onUpdateItem(singleItem.name, { alignment: opt.value })
                                }
                              >
                                {opt.icon}
                              </Button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className='mb-1 text-2xs text-fg-muted'>垂直揃え</div>
                        <div className='grid grid-cols-3 gap-1'>
                          {(
                            [
                              { value: 'top', label: '上' },
                              { value: 'middle', label: '中' },
                              { value: 'bottom', label: '下' },
                            ] as const
                          ).map((opt) => {
                            const active = (singleRec.verticalAlignment ?? 'top') === opt.value;
                            return (
                              <Button
                                key={opt.value}
                                variant={active ? 'primary' : 'outline'}
                                size='sm'
                                disabled={continuationInheritsFirstPage}
                                onClick={() =>
                                  onUpdateItem(singleItem.name, { verticalAlignment: opt.value })
                                }
                              >
                                {opt.label}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className='grid grid-cols-2 gap-2'>
                      <label className='flex items-center justify-between gap-2 rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs text-fg'>
                        <span>文字色</span>
                        <input
                          type='color'
                          disabled={continuationInheritsFirstPage}
                          value={
                            typeof singleRec.fontColor === 'string' && singleRec.fontColor
                              ? singleRec.fontColor
                              : '#000000'
                          }
                          onFocus={onBeginBatchEdit}
                          onChange={(e) =>
                            onLiveUpdateItem(singleItem.name, { fontColor: e.target.value })
                          }
                          onBlur={onCommitBatchEdit}
                          className='h-5 w-7 cursor-pointer border-0 bg-transparent p-0'
                        />
                      </label>

                      <div className='flex items-center justify-between gap-1 rounded-control border border-border bg-surface px-2 py-1.5 text-xs text-fg'>
                        <Checkbox
                          checked={Boolean(singleRec.backgroundColor)}
                          disabled={continuationInheritsFirstPage}
                          onCheckedChange={(checked) =>
                            onUpdateItem(singleItem.name, {
                              backgroundColor: checked ? '#f3f4f6' : '',
                            })
                          }
                          label='背景'
                        />
                        {typeof singleRec.backgroundColor === 'string' &&
                          singleRec.backgroundColor && (
                            <input
                              type='color'
                              disabled={continuationInheritsFirstPage}
                              value={singleRec.backgroundColor}
                              onFocus={onBeginBatchEdit}
                              onChange={(e) =>
                                onLiveUpdateItem(singleItem.name, {
                                  backgroundColor: e.target.value,
                                })
                              }
                              onBlur={onCommitBatchEdit}
                              className='h-5 w-6 cursor-pointer border-0 bg-transparent p-0'
                            />
                          )}
                      </div>
                    </div>

                    <TextareaField
                      label={
                        singleBinding.sourceType === 'static'
                          ? '表示テキスト（固定出力）'
                          : 'キャンバス上のプレビュー文字'
                      }
                      width='full'
                      rows={2}
                      disabled={continuationInheritsFirstPage}
                      value={typeof singleRec.content === 'string' ? singleRec.content : ''}
                      onFocus={onBeginBatchEdit}
                      onChange={(e) =>
                        onLiveUpdateItem(singleItem.name, { content: e.target.value })
                      }
                      onBlur={onCommitBatchEdit}
                    />
                  </Stack>
                )}

                {/* 図形スタイル（矩形・楕円） */}
                {isShapeWithBorder && (
                  <Stack gap='sm'>
                    <div className='border-t border-hairline pt-3 text-2xs font-semibold text-fg-muted'>
                      図形スタイル
                    </div>
                    <NumericTextField
                      label='枠線幅 (mm)'
                      min={0}
                      max={10}
                      step={0.1}
                      disabled={continuationInheritsFirstPage}
                      value={
                        typeof singleRec.borderWidth === 'number' ? singleRec.borderWidth : 0.5
                      }
                      onCommit={(v) => onUpdateItem(singleItem.name, { borderWidth: v })}
                    />
                    <div className='grid grid-cols-2 gap-2'>
                      <label className='flex items-center justify-between gap-2 rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs text-fg'>
                        <span>枠線色</span>
                        <input
                          type='color'
                          disabled={continuationInheritsFirstPage}
                          value={
                            typeof singleRec.borderColor === 'string' && singleRec.borderColor
                              ? singleRec.borderColor
                              : '#000000'
                          }
                          onFocus={onBeginBatchEdit}
                          onChange={(e) =>
                            onLiveUpdateItem(singleItem.name, { borderColor: e.target.value })
                          }
                          onBlur={onCommitBatchEdit}
                          className='h-5 w-7 cursor-pointer border-0 bg-transparent p-0'
                        />
                      </label>
                      <div className='flex items-center justify-between gap-1 rounded-control border border-border bg-surface px-2 py-1.5 text-xs text-fg'>
                        <Checkbox
                          checked={Boolean(singleRec.color)}
                          disabled={continuationInheritsFirstPage}
                          onCheckedChange={(checked) =>
                            onUpdateItem(singleItem.name, { color: checked ? '#f3f4f6' : '' })
                          }
                          label='塗り'
                        />
                        {typeof singleRec.color === 'string' && singleRec.color && (
                          <input
                            type='color'
                            disabled={continuationInheritsFirstPage}
                            value={singleRec.color}
                            onFocus={onBeginBatchEdit}
                            onChange={(e) =>
                              onLiveUpdateItem(singleItem.name, { color: e.target.value })
                            }
                            onBlur={onCommitBatchEdit}
                            className='h-5 w-6 cursor-pointer border-0 bg-transparent p-0'
                          />
                        )}
                      </div>
                    </div>
                  </Stack>
                )}

                {/* 罫線スタイル */}
                {isLine && (
                  <Stack gap='sm'>
                    <div className='border-t border-hairline pt-3 text-2xs font-semibold text-fg-muted'>
                      罫線スタイル
                    </div>
                    <label className='flex items-center justify-between gap-2 rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs text-fg'>
                      <span>線の色</span>
                      <input
                        type='color'
                        disabled={continuationInheritsFirstPage}
                        value={
                          typeof singleRec.color === 'string' && singleRec.color
                            ? singleRec.color
                            : '#000000'
                        }
                        onFocus={onBeginBatchEdit}
                        onChange={(e) =>
                          onLiveUpdateItem(singleItem.name, { color: e.target.value })
                        }
                        onBlur={onCommitBatchEdit}
                        className='h-5 w-7 cursor-pointer border-0 bg-transparent p-0'
                      />
                    </label>
                  </Stack>
                )}

                {/* 固定画像アップロード */}
                {isImage && singleBinding.sourceType === 'static' && (
                  <Stack gap='sm'>
                    <div className='border-t border-hairline pt-3 text-2xs font-semibold text-fg-muted'>
                      固定画像（社印・ロゴ等）
                    </div>
                    <input
                      ref={imageInputRef}
                      type='file'
                      accept='image/png,image/jpeg'
                      className='hidden'
                      onChange={handleStaticImageUpload}
                    />
                    <div className='flex items-center gap-2'>
                      <Button
                        variant='outline'
                        size='sm'
                        fullWidth
                        disabled={continuationInheritsFirstPage}
                        startIcon={<Upload className='h-3.5 w-3.5' strokeWidth={1.75} />}
                        onClick={() => imageInputRef.current?.click()}
                      >
                        PNG / JPEG を選択
                      </Button>
                      {typeof singleRec.content === 'string' && singleRec.content && (
                        <Button
                          variant='destructive-outline'
                          size='sm'
                          disabled={continuationInheritsFirstPage}
                          onClick={() => onUpdateItem(singleItem.name, { content: '' })}
                        >
                          クリア
                        </Button>
                      )}
                    </div>
                  </Stack>
                )}

                {/* kintone データ紐付け＆書式設定 */}
                {supportsBinding && (
                  <Stack gap='sm'>
                    <div className='flex items-center justify-between border-t border-hairline pt-3'>
                      <span className='text-2xs font-semibold text-fg-muted'>
                        kintone データ紐付け・書式
                      </span>
                      {singleBinding.sourceType !== 'static' && (
                        <Button
                          variant='ghost'
                          size='sm'
                          disabled={continuationInheritsFirstPage}
                          onClick={() => onRemoveBinding(singleItem.name)}
                        >
                          紐付け解除
                        </Button>
                      )}
                    </div>

                    <SelectField
                      label='データ取得元'
                      width='full'
                      disabled={continuationInheritsFirstPage}
                      value={singleBinding.sourceType}
                      onChange={(e) => {
                        const nextSourceType = e.target.value as FieldBinding['sourceType'];
                        const sysMeta =
                          nextSourceType === 'system'
                            ? SYSTEM_BINDING_OPTIONS.find((o) => o.key === singleBinding.systemKey)
                            : undefined;
                        onUpsertBinding({
                          ...singleBinding,
                          sourceType: nextSourceType,
                          format: sysMeta
                            ? { ...singleBinding.format, kind: sysMeta.defaultKind }
                            : singleBinding.format,
                        });
                      }}
                      options={[
                        { value: 'static', label: '固定値（そのまま出力）' },
                        { value: 'field', label: 'kintone 通常フィールド' },
                        {
                          value: 'subtable-column',
                          label: 'サブテーブル / 関連レコード列（明細行）',
                        },
                        { value: 'system', label: 'システム値（ページ番号・出力日等）' },
                      ]}
                    />

                    {singleBinding.sourceType === 'field' && (
                      <Combobox
                        label='フィールド'
                        size='sm'
                        width='full'
                        disabled={continuationInheritsFirstPage}
                        options={normalFieldOptions}
                        value={singleBinding.fieldCode}
                        placeholder='フィールドを検索...'
                        onChange={(code) => {
                          const matched = normalFields.find((f) => f.code === code);
                          onUpsertBinding({
                            ...singleBinding,
                            fieldCode: code,
                            format: matched
                              ? { ...singleBinding.format, kind: inferFormatKind(matched.type) }
                              : singleBinding.format,
                          });
                        }}
                      />
                    )}

                    {singleBinding.sourceType === 'subtable-column' && (
                      <Stack gap='sm'>
                        <Combobox
                          label='サブテーブル / 関連レコード'
                          size='sm'
                          width='full'
                          disabled={continuationInheritsFirstPage}
                          options={subtableOptions}
                          value={singleBinding.subtableCode}
                          placeholder='サブテーブル・関連レコードを検索...'
                          onChange={(code) =>
                            onUpsertBinding({
                              ...singleBinding,
                              subtableCode: code,
                              subtableColumnCode: '',
                            })
                          }
                        />
                        {singleItem.type === 'table' ? (
                          <TextField
                            label='列コード（カンマ区切り）'
                            size='sm'
                            width='full'
                            disabled={continuationInheritsFirstPage}
                            placeholder='例: 品名,数量,単価,金額'
                            value={singleBinding.subtableColumnCode}
                            onChange={(e) =>
                              onUpsertBinding({
                                ...singleBinding,
                                subtableColumnCode: e.target.value,
                              })
                            }
                          />
                        ) : (
                          <Combobox
                            label='列フィールド'
                            size='sm'
                            width='full'
                            disabled={continuationInheritsFirstPage}
                            options={subtableColumnOptions}
                            value={singleBinding.subtableColumnCode}
                            placeholder='列フィールドを検索...'
                            onChange={(colCode) => {
                              if (colCode === SUBTABLE_ROW_NUMBER_COLUMN) {
                                onUpsertBinding({
                                  ...singleBinding,
                                  subtableColumnCode: colCode,
                                  format: { ...singleBinding.format, kind: 'text' },
                                });
                                return;
                              }
                              const col = selectedSubtable?.subtableColumns?.find(
                                (c) => c.code === colCode
                              );
                              onUpsertBinding({
                                ...singleBinding,
                                subtableColumnCode: colCode,
                                format: col
                                  ? { ...singleBinding.format, kind: inferFormatKind(col.type) }
                                  : singleBinding.format,
                              });
                            }}
                          />
                        )}

                        {/* 選択中サブテーブルの複数行展開クイック設定 */}
                        {singleBinding.subtableCode &&
                          singleItem.type !== 'table' &&
                          (() => {
                            const code = singleBinding.subtableCode;
                            const isPaginatedMain =
                              doc.subtablePagination.enabled &&
                              doc.subtablePagination.subtableCode === code;
                            const repeater = (doc.subtableRepeaters ?? []).find(
                              (r) => r.subtableCode === code
                            );
                            return (
                              <div className='rounded-control border border-highlight-border bg-highlight-wash/60 p-2.5 space-y-2'>
                                <div className='flex items-center justify-between gap-2'>
                                  <span className='text-2xs font-semibold text-highlight-fg'>
                                    {isPaginatedMain
                                      ? '明細行設定（自動改ページ対象）'
                                      : repeater
                                        ? '明細行設定（固定枠・複数行展開）'
                                        : '明細行設定（現在 1 行目のみ出力）'}
                                  </span>
                                </div>
                                {isPaginatedMain ? (
                                  <div className='grid grid-cols-2 gap-2'>
                                    <NumericTextField
                                      label={isContinuation ? '続紙行数' : '1頁目行数'}
                                      integer
                                      min={1}
                                      max={100}
                                      step={1}
                                      disabled={continuationInheritsFirstPage}
                                      value={
                                        isContinuation
                                          ? doc.subtablePagination.rowsPerContinuationPage
                                          : doc.subtablePagination.rowsPerFirstPage
                                      }
                                      onCommit={(v) =>
                                        onUpdateDocument(
                                          updateSubtablePagination(
                                            doc,
                                            isContinuation
                                              ? { rowsPerContinuationPage: v }
                                              : { rowsPerFirstPage: v }
                                          )
                                        )
                                      }
                                    />
                                    <NumericTextField
                                      label='行間隔 (mm)'
                                      min={0.5}
                                      max={100}
                                      step={0.5}
                                      disabled={continuationInheritsFirstPage}
                                      value={doc.subtablePagination.rowHeightMm}
                                      onCommit={(v) =>
                                        onUpdateDocument(
                                          updateSubtablePagination(doc, { rowHeightMm: v })
                                        )
                                      }
                                    />
                                  </div>
                                ) : repeater ? (
                                  <div className='grid grid-cols-2 gap-2'>
                                    <NumericTextField
                                      label='最大行数'
                                      integer
                                      min={1}
                                      max={100}
                                      step={1}
                                      disabled={continuationInheritsFirstPage}
                                      value={repeater.maxRows}
                                      onCommit={(v) =>
                                        onUpdateDocument(
                                          upsertSubtableRepeater(doc, { ...repeater, maxRows: v })
                                        )
                                      }
                                    />
                                    <NumericTextField
                                      label='行間隔 (mm)'
                                      min={0.5}
                                      max={100}
                                      step={0.5}
                                      disabled={continuationInheritsFirstPage}
                                      value={repeater.rowHeightMm}
                                      onCommit={(v) =>
                                        onUpdateDocument(
                                          upsertSubtableRepeater(doc, {
                                            ...repeater,
                                            rowHeightMm: v,
                                          })
                                        )
                                      }
                                    />
                                  </div>
                                ) : (
                                  <Button
                                    variant='outline'
                                    size='sm'
                                    fullWidth
                                    disabled={continuationInheritsFirstPage}
                                    onClick={() => {
                                      const ensured = ensureSubtableMultiRowConfig(doc, code, {
                                        allowPagination: allowAutoPagination,
                                      });
                                      onUpdateDocument(ensured.document);
                                    }}
                                  >
                                    このサブテーブルを複数行展開する
                                  </Button>
                                )}
                              </div>
                            );
                          })()}
                      </Stack>
                    )}

                    {singleBinding.sourceType === 'system' && (
                      <SelectField
                        label='システム項目'
                        width='full'
                        disabled={continuationInheritsFirstPage}
                        value={singleBinding.systemKey}
                        onChange={(e) => {
                          const nextKey = e.target.value as SystemBindingKey;
                          const sysMeta = SYSTEM_BINDING_OPTIONS.find((o) => o.key === nextKey);
                          onUpsertBinding({
                            ...singleBinding,
                            systemKey: nextKey,
                            format: sysMeta
                              ? { ...singleBinding.format, kind: sysMeta.defaultKind }
                              : singleBinding.format,
                          });
                        }}
                        options={SYSTEM_BINDING_OPTIONS.map((opt) => ({
                          value: opt.key,
                          label: `${opt.label} (${opt.sampleText})`,
                        }))}
                      />
                    )}

                    {singleBinding.sourceType !== 'static' && (
                      <Stack gap='sm'>
                        <SelectField
                          label='書式タイプ'
                          width='full'
                          disabled={continuationInheritsFirstPage}
                          value={singleBinding.format.kind}
                          onChange={(e) =>
                            onUpsertBinding({
                              ...singleBinding,
                              format: {
                                ...singleBinding.format,
                                kind: e.target.value as FieldFormatKind,
                              },
                            })
                          }
                          options={[
                            { value: 'text', label: 'テキスト' },
                            { value: 'number', label: '数値（カンマ・端数処理）' },
                            { value: 'date', label: '日付（西暦・和暦）' },
                            { value: 'datetime', label: '日時' },
                            { value: 'image', label: '添付ファイル画像' },
                            { value: 'page-number', label: 'ページ番号テンプレート' },
                          ]}
                        />

                        {singleBinding.format.kind === 'number' && (
                          <Stack gap='sm'>
                            <Checkbox
                              checked={singleBinding.format.thousandsSeparator}
                              disabled={continuationInheritsFirstPage}
                              onCheckedChange={(checked) =>
                                onUpsertBinding({
                                  ...singleBinding,
                                  format: {
                                    ...singleBinding.format,
                                    thousandsSeparator: checked,
                                  },
                                })
                              }
                              label='3桁カンマ区切り'
                            />
                            <div className='grid grid-cols-2 gap-2'>
                              <SelectField
                                label='端数処理'
                                width='full'
                                disabled={continuationInheritsFirstPage}
                                value={singleBinding.format.roundingMode}
                                onChange={(e) =>
                                  onUpsertBinding({
                                    ...singleBinding,
                                    format: {
                                      ...singleBinding.format,
                                      roundingMode: e.target.value as RoundingMode,
                                    },
                                  })
                                }
                                options={[
                                  { value: 'round', label: '四捨五入' },
                                  { value: 'floor', label: '切り捨て' },
                                  { value: 'ceil', label: '切り上げ' },
                                ]}
                              />
                              <NumericTextField
                                label='小数桁数'
                                integer
                                min={0}
                                max={6}
                                step={1}
                                disabled={continuationInheritsFirstPage}
                                placeholder='空=そのまま'
                                value={singleBinding.format.decimalPlaces}
                                onCommit={(v) =>
                                  onUpsertBinding({
                                    ...singleBinding,
                                    format: { ...singleBinding.format, decimalPlaces: v },
                                  })
                                }
                                onCommitEmpty={() =>
                                  onUpsertBinding({
                                    ...singleBinding,
                                    format: { ...singleBinding.format, decimalPlaces: null },
                                  })
                                }
                              />
                            </div>
                          </Stack>
                        )}

                        {singleBinding.format.kind === 'page-number' && (
                          <TextField
                            label='ページ番号テンプレート'
                            size='sm'
                            width='full'
                            disabled={continuationInheritsFirstPage}
                            placeholder='{{page}} / {{totalPages}}'
                            value={singleBinding.format.pageNumberTemplate}
                            onChange={(e) =>
                              onUpsertBinding({
                                ...singleBinding,
                                format: {
                                  ...singleBinding.format,
                                  pageNumberTemplate: e.target.value,
                                },
                              })
                            }
                          />
                        )}

                        {(singleBinding.format.kind === 'date' ||
                          singleBinding.format.kind === 'datetime') && (
                          <SelectField
                            label='日付フォーマット'
                            width='full'
                            disabled={continuationInheritsFirstPage}
                            value={singleBinding.format.dateFormat}
                            onChange={(e) =>
                              onUpsertBinding({
                                ...singleBinding,
                                format: {
                                  ...singleBinding.format,
                                  dateFormat: e.target.value as DateFormatPattern,
                                },
                              })
                            }
                            options={[
                              { value: 'yyyy/MM/dd', label: '2026/12/12' },
                              { value: 'yyyy-MM-dd', label: '2026-12-12' },
                              { value: 'yyyy年M月d日', label: '2026年12月12日' },
                              { value: 'wareki-long', label: '令和8年12月12日' },
                              { value: 'wareki-short', label: 'R8.12.12' },
                              { value: 'yyyy/MM/dd HH:mm', label: '2026/12/12 09:30' },
                              { value: 'yyyy年M月d日 HH:mm', label: '2026年12月12日 09:30' },
                            ]}
                          />
                        )}

                        {singleBinding.format.kind === 'image' && (
                          <NumericTextField
                            label='添付ファイル番号（0＝1枚目）'
                            integer
                            min={0}
                            max={99}
                            step={1}
                            disabled={continuationInheritsFirstPage}
                            value={singleBinding.format.attachmentIndex}
                            onCommit={(v) =>
                              onUpsertBinding({
                                ...singleBinding,
                                format: { ...singleBinding.format, attachmentIndex: v },
                              })
                            }
                          />
                        )}

                        {singleBinding.format.kind !== 'image' && (
                          <div className='grid grid-cols-2 gap-2'>
                            <TextField
                              label='接頭辞'
                              size='sm'
                              width='full'
                              disabled={continuationInheritsFirstPage}
                              placeholder='例: ¥'
                              value={singleBinding.format.prefix}
                              onChange={(e) =>
                                onUpsertBinding({
                                  ...singleBinding,
                                  format: { ...singleBinding.format, prefix: e.target.value },
                                })
                              }
                            />
                            <TextField
                              label='接尾辞'
                              size='sm'
                              width='full'
                              disabled={continuationInheritsFirstPage}
                              placeholder='例: 円 / 御中'
                              value={singleBinding.format.suffix}
                              onChange={(e) =>
                                onUpsertBinding({
                                  ...singleBinding,
                                  format: { ...singleBinding.format, suffix: e.target.value },
                                })
                              }
                            />
                          </div>
                        )}
                      </Stack>
                    )}
                  </Stack>
                )}
              </Stack>
            )}
          </>
        )}

        {activeTab === 'pagination' && (
          <PaginationPanel
            document={doc}
            fields={fields}
            hasContinuationPdfField={hasContinuationPdfField}
            continuationPdfName={continuationPdfName}
            onUpdateDocument={onUpdateDocument}
            onSelectContinuationPdf={onSelectContinuationPdf}
            onOpenContinuationPage={onOpenContinuationPage}
          />
        )}

        {activeTab === 'ai' && (
          <AiPanel
            document={doc}
            basePdfBytes={basePdfBytes}
            fields={fields}
            primaryFontName={primaryFontName}
            onApplyDocument={onApplyAiDocument}
          />
        )}
      </div>
    </aside>
  );
};
