import {
  Badge,
  Button,
  getKintoneFieldTypeIcon,
  getKintoneFieldTypeLabel,
  IconButton,
} from '@repo/design-system';
import {
  AlertTriangle,
  Check,
  Circle,
  Copy,
  FileInput,
  GripVertical,
  Hash,
  Image as ImageIcon,
  Layers,
  Link2,
  Minus,
  Plus,
  Search,
  Square,
  Table2,
  Trash2,
  Type,
} from 'lucide-react';
import { type DragEvent, type FC, useMemo, useState } from 'react';
import type { KintoneFieldSummary } from '@/lib/ai/mapping-types';
import type { PdfAcroFormField } from '@/lib/ai/pdf-analyzer';
import { SYSTEM_BINDING_OPTIONS } from '@/lib/editor/document-ops';
import {
  type EditorSchemaItem,
  PALETTE_DRAG_MIME,
  type PaletteDragPayload,
} from '@/lib/editor/types';
import { type FieldBinding, SUBTABLE_ROW_NUMBER_COLUMN } from '@/schema/report-template';

type LeftTab = 'palette' | 'layers' | 'acroform';

type PaletteSidebarProps = {
  fields: readonly KintoneFieldSummary[];
  currentItems: readonly EditorSchemaItem[];
  bindings: readonly FieldBinding[];
  selectedNames: ReadonlySet<string>;
  acroFormFields: readonly PdfAcroFormField[];
  readOnly: boolean;
  onAddPayload: (payload: PaletteDragPayload) => void;
  onAddSubtableRow: (subtable: KintoneFieldSummary) => void;
  onSelectItem: (name: string, additive: boolean) => void;
  onDuplicateItem: (name: string) => void;
  onDeleteItem: (name: string) => void;
  onAddAcroFormFields: (fields: readonly PdfAcroFormField[]) => void;
};

const startPaletteDrag = (event: DragEvent<HTMLElement>, payload: PaletteDragPayload) => {
  event.dataTransfer.setData(PALETTE_DRAG_MIME, JSON.stringify(payload));
  event.dataTransfer.effectAllowed = 'copy';
};

const filterTableList = (
  list: readonly KintoneFieldSummary[],
  normalizedQuery: string
): Array<{ st: KintoneFieldSummary; showRowNumber: boolean }> => {
  if (!normalizedQuery) {
    return list.map((st) => ({ st, showRowNumber: true }));
  }
  const tokens = normalizedQuery.split(/\s+/);
  return list
    .map((st) => {
      const tableMatches = tokens.every((tok) =>
        `${st.label} ${st.code}`.toLowerCase().includes(tok)
      );
      const rowNumHay = `${st.label} ${st.code} 行番号 no. 連番 __rownumber__`.toLowerCase();
      const showRowNumber = tableMatches || tokens.every((tok) => rowNumHay.includes(tok));
      const cols = (st.subtableColumns ?? []).filter((col) => {
        if (tableMatches) return true;
        const hay = `${st.label} ${st.code} ${col.label} ${col.code} ${col.type}`.toLowerCase();
        return tokens.every((tok) => hay.includes(tok));
      });
      return { st: { ...st, subtableColumns: cols }, showRowNumber, tableMatches };
    })
    .filter(
      ({ st, showRowNumber, tableMatches }) =>
        showRowNumber ||
        (st.subtableColumns?.length ?? 0) > 0 ||
        (tableMatches && Boolean(st.referenceTableError))
    );
};

export const PaletteSidebar: FC<PaletteSidebarProps> = ({
  fields,
  currentItems,
  bindings,
  selectedNames,
  acroFormFields,
  readOnly,
  onAddPayload,
  onAddSubtableRow,
  onSelectItem,
  onDuplicateItem,
  onDeleteItem,
  onAddAcroFormFields,
}) => {
  const [tab, setTab] = useState<LeftTab>('palette');
  const [query, setQuery] = useState('');
  const activeTab: LeftTab = tab === 'acroform' && acroFormFields.length === 0 ? 'palette' : tab;

  const normalFields = useMemo(
    () => fields.filter((f) => f.type !== 'SUBTABLE' && f.type !== 'REFERENCE_TABLE'),
    [fields]
  );
  const subtables = useMemo(() => fields.filter((f) => f.type === 'SUBTABLE'), [fields]);
  const referenceTables = useMemo(
    () => fields.filter((f) => f.type === 'REFERENCE_TABLE'),
    [fields]
  );
  const originalTableMap = useMemo(
    () => new Map([...subtables, ...referenceTables].map((st) => [st.code, st])),
    [subtables, referenceTables]
  );

  const boundFieldCodes = useMemo(() => {
    const set = new Set<string>();
    for (const b of bindings) {
      if (b.sourceType === 'field' && b.fieldCode) set.add(b.fieldCode);
      if (b.sourceType === 'subtable-column' && b.subtableCode && b.subtableColumnCode) {
        set.add(`${b.subtableCode}.${b.subtableColumnCode}`);
      }
    }
    return set;
  }, [bindings]);

  const bindingMap = useMemo(() => new Map(bindings.map((b) => [b.schemaName, b])), [bindings]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredNormalFields = useMemo(() => {
    if (!normalizedQuery) return normalFields;
    const tokens = normalizedQuery.split(/\s+/);
    return normalFields.filter((f) => {
      const hay =
        `${f.label} ${f.code} ${f.type} ${getKintoneFieldTypeLabel(f.type)}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [normalFields, normalizedQuery]);

  const filteredSubtables = useMemo(
    () => filterTableList(subtables, normalizedQuery),
    [subtables, normalizedQuery]
  );
  const filteredReferenceTables = useMemo(
    () => filterTableList(referenceTables, normalizedQuery),
    [referenceTables, normalizedQuery]
  );

  const renderBindingBadgeText = (item: EditorSchemaItem): string => {
    const b = bindingMap.get(item.name);
    if (!b || b.sourceType === 'static') return item.type;
    if (b.sourceType === 'field') return b.fieldCode || '未紐付け';
    if (b.sourceType === 'subtable-column') {
      if (!b.subtableCode || !b.subtableColumnCode) return '明細未選択';
      return b.subtableColumnCode === SUBTABLE_ROW_NUMBER_COLUMN
        ? `${b.subtableCode}.No.`
        : `${b.subtableCode}.${b.subtableColumnCode}`;
    }
    return `システム: ${b.systemKey}`;
  };

  return (
    <aside className='flex w-68 shrink-0 flex-col border-r border-hairline bg-surface min-h-0'>
      {/* タブバー */}
      <div className='flex shrink-0 border-b border-hairline bg-bg-subtle p-1 gap-1'>
        <Button
          variant={activeTab === 'palette' ? 'primary' : 'ghost'}
          size='sm'
          fullWidth
          onClick={() => setTab('palette')}
        >
          配置
        </Button>
        <Button
          variant={activeTab === 'layers' ? 'primary' : 'ghost'}
          size='sm'
          fullWidth
          onClick={() => setTab('layers')}
        >
          レイヤー ({currentItems.length})
        </Button>
        {acroFormFields.length > 0 && (
          <Button
            variant={activeTab === 'acroform' ? 'primary' : 'ghost'}
            size='sm'
            fullWidth
            onClick={() => setTab('acroform')}
          >
            欄 ({acroFormFields.length})
          </Button>
        )}
      </div>

      {/* タブコンテンツ */}
      {activeTab === 'palette' && (
        <div className='flex flex-1 flex-col min-h-0'>
          <div className='shrink-0 border-b border-hairline p-2.5'>
            <div className='flex items-center gap-2 rounded-control border border-border bg-surface px-2.5 py-1.5 focus-within:border-primary'>
              <Search className='h-3.5 w-3.5 shrink-0 text-fg-subtle' strokeWidth={1.75} />
              <input
                type='text'
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='フィールド名・コード検索...'
                aria-label='フィールド検索'
                className='w-full border-0 bg-transparent text-xs text-fg outline-none placeholder:text-fg-subtle'
              />
            </div>
            <p className='mt-1.5 mb-0 text-2xs text-fg-muted'>
              ドラッグ＆ドロップまたはクリックで帳票へ配置できます。
            </p>
          </div>

          <div className='flex-1 overflow-y-auto p-2.5 space-y-4'>
            {/* kintone 通常フィールド */}
            <section>
              <div className='mb-1.5 flex items-center justify-between'>
                <span className='text-2xs font-semibold uppercase tracking-[0.04em] text-fg-muted'>
                  kintone フィールド ({filteredNormalFields.length})
                </span>
              </div>
              {filteredNormalFields.length === 0 ? (
                <div className='rounded-control border border-hairline bg-bg-subtle px-2.5 py-2 text-2xs text-fg-muted'>
                  一致するフィールドがありません
                </div>
              ) : (
                <div className='space-y-1'>
                  {filteredNormalFields.map((field) => {
                    const isPlaced = boundFieldCodes.has(field.code);
                    const payload: PaletteDragPayload = {
                      kind: 'field',
                      fieldCode: field.code,
                      label: field.label,
                      fieldType: field.type,
                    };
                    return (
                      // biome-ignore lint/a11y/noStaticElementInteractions: ドラッグ配置と内包配置ボタンの両方を提供
                      <div
                        key={field.code}
                        draggable={!readOnly}
                        onDragStart={(e) => {
                          if (!readOnly) startPaletteDrag(e, payload);
                        }}
                        className={`group flex items-center gap-1.5 rounded-control border border-hairline bg-surface px-2 py-1.5 transition ${
                          readOnly
                            ? 'opacity-60'
                            : 'hover:border-primary-border hover:bg-primary-wash cursor-grab active:cursor-grabbing'
                        }`}
                      >
                        <GripVertical
                          className='h-3.5 w-3.5 shrink-0 text-fg-subtle'
                          strokeWidth={1.75}
                        />
                        <span className='inline-flex shrink-0 text-fg-muted'>
                          {getKintoneFieldTypeIcon(field.type, 14)}
                        </span>
                        <div className='min-w-0 flex-1'>
                          <div className='truncate font-mono text-2xs text-fg-muted leading-tight'>
                            {field.code} · {getKintoneFieldTypeLabel(field.type)}
                          </div>
                          <div className='truncate text-xs font-medium text-fg leading-snug'>
                            {field.label}
                          </div>
                        </div>
                        {isPlaced && (
                          <span title='配置済み' className='inline-flex shrink-0 text-success-fg'>
                            <Check className='h-3.5 w-3.5' strokeWidth={2} />
                          </span>
                        )}
                        <IconButton
                          aria-label={`${field.label}を配置`}
                          title='キャンバスへ配置'
                          size='sm'
                          disabled={readOnly}
                          onClick={() => onAddPayload(payload)}
                        >
                          <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
                        </IconButton>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* サブテーブル列 */}
            {filteredSubtables.length > 0 && (
              <section>
                <div className='mb-1.5 flex items-center gap-1 text-2xs font-semibold uppercase tracking-[0.04em] text-fg-muted'>
                  <Table2 className='h-3 w-3' strokeWidth={1.75} />
                  サブテーブル列（明細行）
                </div>
                <div className='space-y-2.5'>
                  {filteredSubtables.map(({ st, showRowNumber }) => {
                    const fullSubtable = originalTableMap.get(st.code) ?? st;
                    const rowNumPayload: PaletteDragPayload = {
                      kind: 'subtable-column',
                      subtableCode: st.code,
                      columnCode: SUBTABLE_ROW_NUMBER_COLUMN,
                      label: 'No.',
                      fieldType: 'NUMBER',
                    };
                    const rowNumPlaced = boundFieldCodes.has(
                      `${st.code}.${SUBTABLE_ROW_NUMBER_COLUMN}`
                    );
                    return (
                      <div
                        key={st.code}
                        className='rounded-control border border-highlight-border bg-highlight-wash p-2 space-y-1.5'
                      >
                        <div className='flex items-center justify-between gap-1.5'>
                          <div className='min-w-0 truncate text-2xs font-semibold text-highlight-fg'>
                            {st.label} ({st.code})
                          </div>
                          <Button
                            variant='outline'
                            size='sm'
                            disabled={readOnly || (fullSubtable.subtableColumns?.length ?? 0) === 0}
                            onClick={() => onAddSubtableRow(fullSubtable)}
                          >
                            全列一括
                          </Button>
                        </div>

                        {/* 通し行番号（No. 1, 2, 3...） */}
                        {showRowNumber && (
                          // biome-ignore lint/a11y/noStaticElementInteractions: ドラッグ配置と内包配置ボタンの両方を提供
                          <div
                            draggable={!readOnly}
                            onDragStart={(e) => {
                              if (!readOnly) startPaletteDrag(e, rowNumPayload);
                            }}
                            className={`flex items-center gap-1.5 rounded-control border border-hairline bg-surface px-2 py-1 transition ${
                              readOnly
                                ? 'opacity-60'
                                : 'hover:border-highlight-border cursor-grab active:cursor-grabbing'
                            }`}
                          >
                            <GripVertical
                              className='h-3 w-3 shrink-0 text-fg-subtle'
                              strokeWidth={1.75}
                            />
                            <Hash
                              className='h-3.5 w-3.5 shrink-0 text-fg-muted'
                              strokeWidth={1.75}
                            />
                            <div className='min-w-0 flex-1'>
                              <div className='truncate font-mono text-2xs text-fg-muted leading-tight'>
                                通し連番 (1, 2, 3...)
                              </div>
                              <div className='truncate text-xs text-fg leading-snug'>
                                行番号 (No.)
                              </div>
                            </div>
                            {rowNumPlaced && (
                              <Check
                                className='h-3.5 w-3.5 shrink-0 text-success-fg'
                                strokeWidth={2}
                              />
                            )}
                            <IconButton
                              aria-label={`${st.label}の行番号を配置`}
                              title='1行目の行番号列として配置'
                              size='sm'
                              disabled={readOnly}
                              onClick={() => onAddPayload(rowNumPayload)}
                            >
                              <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
                            </IconButton>
                          </div>
                        )}

                        {(st.subtableColumns ?? []).map((col) => {
                          const isPlaced = boundFieldCodes.has(`${st.code}.${col.code}`);
                          const payload: PaletteDragPayload = {
                            kind: 'subtable-column',
                            subtableCode: st.code,
                            columnCode: col.code,
                            label: col.label,
                            fieldType: col.type,
                          };
                          return (
                            // biome-ignore lint/a11y/noStaticElementInteractions: ドラッグ配置と内包配置ボタンの両方を提供
                            <div
                              key={`${st.code}.${col.code}`}
                              draggable={!readOnly}
                              onDragStart={(e) => {
                                if (!readOnly) startPaletteDrag(e, payload);
                              }}
                              className={`flex items-center gap-1.5 rounded-control border border-hairline bg-surface px-2 py-1 transition ${
                                readOnly
                                  ? 'opacity-60'
                                  : 'hover:border-highlight-border cursor-grab active:cursor-grabbing'
                              }`}
                            >
                              <GripVertical
                                className='h-3 w-3 shrink-0 text-fg-subtle'
                                strokeWidth={1.75}
                              />
                              <span className='inline-flex shrink-0 text-fg-muted'>
                                {getKintoneFieldTypeIcon(col.type, 13)}
                              </span>
                              <div className='min-w-0 flex-1'>
                                <div className='truncate font-mono text-2xs text-fg-muted leading-tight'>
                                  {col.code}
                                </div>
                                <div className='truncate text-xs text-fg leading-snug'>
                                  {col.label}
                                </div>
                              </div>
                              {isPlaced && (
                                <Check
                                  className='h-3.5 w-3.5 shrink-0 text-success-fg'
                                  strokeWidth={2}
                                />
                              )}
                              <IconButton
                                aria-label={`${col.label}を配置`}
                                title='1行目の列として配置'
                                size='sm'
                                disabled={readOnly}
                                onClick={() => onAddPayload(payload)}
                              >
                                <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
                              </IconButton>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 関連レコード一覧 */}
            {filteredReferenceTables.length > 0 && (
              <section>
                <div className='mb-1.5 flex items-center gap-1 text-2xs font-semibold uppercase tracking-[0.04em] text-fg-muted'>
                  <Link2 className='h-3 w-3' strokeWidth={1.75} />
                  関連レコード一覧（明細行）
                </div>
                <div className='space-y-2.5'>
                  {filteredReferenceTables.map(({ st, showRowNumber }) => {
                    const fullTable = originalTableMap.get(st.code) ?? st;
                    const rowNumPayload: PaletteDragPayload = {
                      kind: 'subtable-column',
                      subtableCode: st.code,
                      columnCode: SUBTABLE_ROW_NUMBER_COLUMN,
                      label: 'No.',
                      fieldType: 'NUMBER',
                    };
                    const rowNumPlaced = boundFieldCodes.has(
                      `${st.code}.${SUBTABLE_ROW_NUMBER_COLUMN}`
                    );
                    return (
                      <div
                        key={st.code}
                        className='rounded-control border border-primary-border bg-primary-wash/50 p-2 space-y-1.5'
                      >
                        <div className='flex items-center justify-between gap-1.5'>
                          <div className='min-w-0 flex-1'>
                            <div className='truncate text-2xs font-semibold text-primary'>
                              {st.label} ({st.code})
                            </div>
                            {st.relatedAppId && (
                              <div className='truncate text-2xs text-fg-muted'>
                                参照先アプリ #{st.relatedAppId}
                              </div>
                            )}
                          </div>
                          <Button
                            variant='outline'
                            size='sm'
                            disabled={readOnly || (fullTable.subtableColumns?.length ?? 0) === 0}
                            onClick={() => onAddSubtableRow(fullTable)}
                          >
                            全列一括
                          </Button>
                        </div>

                        {st.referenceTableError && (
                          <div className='flex items-start gap-1 rounded-control border border-warning-border bg-warning-wash px-2 py-1 text-2xs text-warning-fg'>
                            <AlertTriangle className='mt-0.5 h-3 w-3 shrink-0' strokeWidth={1.75} />
                            <span>
                              参照先フィールド定義の取得に失敗しました（表示コード名でフォールバック中）
                            </span>
                          </div>
                        )}

                        {showRowNumber && (
                          // biome-ignore lint/a11y/noStaticElementInteractions: ドラッグ配置と内包配置ボタンの両方を提供
                          <div
                            draggable={!readOnly}
                            onDragStart={(e) => {
                              if (!readOnly) startPaletteDrag(e, rowNumPayload);
                            }}
                            className={`flex items-center gap-1.5 rounded-control border border-hairline bg-surface px-2 py-1 transition ${
                              readOnly
                                ? 'opacity-60'
                                : 'hover:border-primary-border cursor-grab active:cursor-grabbing'
                            }`}
                          >
                            <GripVertical
                              className='h-3 w-3 shrink-0 text-fg-subtle'
                              strokeWidth={1.75}
                            />
                            <Hash
                              className='h-3.5 w-3.5 shrink-0 text-fg-muted'
                              strokeWidth={1.75}
                            />
                            <div className='min-w-0 flex-1'>
                              <div className='truncate font-mono text-2xs text-fg-muted leading-tight'>
                                通し連番 (1, 2, 3...)
                              </div>
                              <div className='truncate text-xs text-fg leading-snug'>
                                行番号 (No.)
                              </div>
                            </div>
                            {rowNumPlaced && (
                              <Check
                                className='h-3.5 w-3.5 shrink-0 text-success-fg'
                                strokeWidth={2}
                              />
                            )}
                            <IconButton
                              aria-label={`${st.label}の行番号を配置`}
                              title='1行目の行番号列として配置'
                              size='sm'
                              disabled={readOnly}
                              onClick={() => onAddPayload(rowNumPayload)}
                            >
                              <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
                            </IconButton>
                          </div>
                        )}

                        {(st.subtableColumns ?? []).map((col) => {
                          const isPlaced = boundFieldCodes.has(`${st.code}.${col.code}`);
                          const payload: PaletteDragPayload = {
                            kind: 'subtable-column',
                            subtableCode: st.code,
                            columnCode: col.code,
                            label: col.label,
                            fieldType: col.type,
                          };
                          return (
                            // biome-ignore lint/a11y/noStaticElementInteractions: ドラッグ配置と内包配置ボタンの両方を提供
                            <div
                              key={`${st.code}.${col.code}`}
                              draggable={!readOnly}
                              onDragStart={(e) => {
                                if (!readOnly) startPaletteDrag(e, payload);
                              }}
                              className={`flex items-center gap-1.5 rounded-control border border-hairline bg-surface px-2 py-1 transition ${
                                readOnly
                                  ? 'opacity-60'
                                  : 'hover:border-primary-border cursor-grab active:cursor-grabbing'
                              }`}
                            >
                              <GripVertical
                                className='h-3 w-3 shrink-0 text-fg-subtle'
                                strokeWidth={1.75}
                              />
                              <span className='inline-flex shrink-0 text-fg-muted'>
                                {getKintoneFieldTypeIcon(col.type, 13)}
                              </span>
                              <div className='min-w-0 flex-1'>
                                <div className='truncate font-mono text-2xs text-fg-muted leading-tight'>
                                  {col.code}
                                </div>
                                <div className='truncate text-xs text-fg leading-snug'>
                                  {col.label}
                                </div>
                              </div>
                              {isPlaced && (
                                <Check
                                  className='h-3.5 w-3.5 shrink-0 text-success-fg'
                                  strokeWidth={2}
                                />
                              )}
                              <IconButton
                                aria-label={`${col.label}を配置`}
                                title='1行目の列として配置'
                                size='sm'
                                disabled={readOnly}
                                onClick={() => onAddPayload(payload)}
                              >
                                <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
                              </IconButton>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* システム値 */}
            <section>
              <div className='mb-1.5 flex items-center gap-1 text-2xs font-semibold uppercase tracking-[0.04em] text-fg-muted'>
                <Hash className='h-3 w-3' strokeWidth={1.75} />
                システム値
              </div>
              <div className='grid grid-cols-1 gap-1'>
                {SYSTEM_BINDING_OPTIONS.map((sys) => {
                  const payload: PaletteDragPayload = {
                    kind: 'system',
                    systemKey: sys.key,
                    label: sys.label,
                  };
                  return (
                    // biome-ignore lint/a11y/noStaticElementInteractions: ドラッグ配置と内包配置ボタンの両方を提供
                    <div
                      key={sys.key}
                      draggable={!readOnly}
                      onDragStart={(e) => {
                        if (!readOnly) startPaletteDrag(e, payload);
                      }}
                      className={`flex items-center justify-between gap-1.5 rounded-control border border-hairline bg-surface px-2 py-1 transition ${
                        readOnly
                          ? 'opacity-60'
                          : 'hover:border-success-border hover:bg-success-wash cursor-grab active:cursor-grabbing'
                      }`}
                    >
                      <div className='min-w-0 flex-1'>
                        <div className='truncate text-xs font-medium text-fg'>{sys.label}</div>
                        <div className='truncate text-2xs text-fg-muted'>例: {sys.sampleText}</div>
                      </div>
                      <IconButton
                        aria-label={`${sys.label}を配置`}
                        size='sm'
                        disabled={readOnly}
                        onClick={() => onAddPayload(payload)}
                      >
                        <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
                      </IconButton>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 基本要素（固定テキスト・画像・図形） */}
            <section>
              <div className='mb-1.5 text-2xs font-semibold uppercase tracking-[0.04em] text-fg-muted'>
                固定要素・図形
              </div>
              <div className='grid grid-cols-2 gap-1.5'>
                {(
                  [
                    { type: 'text', label: '固定文字', icon: <Type className='h-3.5 w-3.5' /> },
                    { type: 'image', label: '画像枠', icon: <ImageIcon className='h-3.5 w-3.5' /> },
                    {
                      type: 'rectangle',
                      label: '矩形枠',
                      icon: <Square className='h-3.5 w-3.5' />,
                    },
                    { type: 'ellipse', label: '楕円', icon: <Circle className='h-3.5 w-3.5' /> },
                    { type: 'line-h', label: '水平罫線', icon: <Minus className='h-3.5 w-3.5' /> },
                    {
                      type: 'line-v',
                      label: '垂直罫線',
                      icon: <Minus className='h-3.5 w-3.5 rotate-90' />,
                    },
                  ] as const
                ).map((prim) => {
                  const payload: PaletteDragPayload = {
                    kind: 'primitive',
                    primitiveType: prim.type,
                  };
                  return (
                    // biome-ignore lint/a11y/noStaticElementInteractions: 内包 Button のクリック配置とドラッグ配置を両立
                    <div
                      key={prim.type}
                      draggable={!readOnly}
                      onDragStart={(e) => {
                        if (!readOnly) startPaletteDrag(e, payload);
                      }}
                      className={readOnly ? 'opacity-60' : 'cursor-grab active:cursor-grabbing'}
                    >
                      <Button
                        variant='outline'
                        size='sm'
                        fullWidth
                        disabled={readOnly}
                        startIcon={prim.icon}
                        onClick={() => onAddPayload(payload)}
                      >
                        {prim.label}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* レイヤータブ */}
      {activeTab === 'layers' && (
        <ul
          aria-label='配置済み要素一覧'
          className='m-0 flex-1 list-none overflow-y-auto p-2.5 space-y-1.5'
        >
          {currentItems.length === 0 ? (
            <li className='rounded-control border border-hairline bg-bg-subtle p-3 text-center text-xs text-fg-muted'>
              <Layers className='mx-auto mb-1.5 h-5 w-5 text-fg-subtle' strokeWidth={1.5} />
              このページに配置された要素はまだありません。
            </li>
          ) : (
            [...currentItems].reverse().map((item) => {
              const selected = selectedNames.has(item.name);
              return (
                <li
                  key={item.name}
                  className={`flex items-center gap-1.5 rounded-control border px-2 py-1.5 transition ${
                    selected
                      ? 'border-primary bg-primary-wash'
                      : 'border-hairline bg-surface hover:bg-surface-subtle'
                  }`}
                >
                  {/* biome-ignore lint/a11y/useSemanticElements: design-system の素の button 禁止規約と 2 行省略レイアウトを両立 */}
                  <div
                    role='button'
                    tabIndex={0}
                    aria-pressed={selected}
                    onClick={(e) => onSelectItem(item.name, e.shiftKey || e.metaKey || e.ctrlKey)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectItem(item.name, e.shiftKey || e.metaKey || e.ctrlKey);
                      }
                    }}
                    className='min-w-0 flex-1 cursor-pointer rounded-control px-1 py-0.5 text-left outline-none focus-visible:shadow-focus'
                  >
                    <div className='truncate text-xs font-semibold text-fg'>{item.name}</div>
                    <div className='truncate text-2xs font-normal text-fg-muted tabular-nums'>
                      {renderBindingBadgeText(item)} · ({item.position.x}, {item.position.y}mm)
                    </div>
                  </div>
                  <IconButton
                    aria-label={`${item.name}を複製`}
                    title='複製'
                    size='sm'
                    disabled={readOnly}
                    onClick={() => onDuplicateItem(item.name)}
                  >
                    <Copy className='h-3 w-3' strokeWidth={1.75} />
                  </IconButton>
                  <IconButton
                    aria-label={`${item.name}を削除`}
                    title='削除'
                    size='sm'
                    tone='destructive'
                    disabled={readOnly}
                    onClick={() => onDeleteItem(item.name)}
                  >
                    <Trash2 className='h-3 w-3' strokeWidth={1.75} />
                  </IconButton>
                </li>
              );
            })
          )}
        </ul>
      )}

      {/* AcroForm 自動検出タブ */}
      {activeTab === 'acroform' && (
        <div className='flex flex-1 flex-col min-h-0'>
          <div className='shrink-0 border-b border-hairline p-2.5 space-y-2'>
            <div className='flex items-center gap-1.5 text-xs font-semibold text-fg'>
              <FileInput className='h-4 w-4 text-primary' strokeWidth={1.75} />
              PDF 入力欄を {acroFormFields.length} 件検出
            </div>
            <p className='m-0 text-2xs text-fg-muted leading-[1.5]'>
              下敷き PDF 内の AcroForm 欄に合わせて要素を自動配置できます。配置後、右パネルで
              kintone フィールドを紐付けてください。
            </p>
            <Button
              variant='primary'
              size='sm'
              fullWidth
              startIcon={<Plus className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={() => onAddAcroFormFields(acroFormFields)}
            >
              検出欄をすべて一括配置
            </Button>
          </div>

          <div className='flex-1 overflow-y-auto p-2.5 space-y-1.5'>
            {acroFormFields.map((field) => (
              <div
                key={`${field.name}-${field.pageIndex}-${field.xMm}-${field.yMm}-${field.widthMm}`}
                className='flex items-center justify-between gap-2 rounded-control border border-hairline bg-surface px-2.5 py-1.5'
              >
                <div className='min-w-0 flex-1'>
                  <div className='flex items-center gap-1.5'>
                    <span className='truncate text-xs font-medium text-fg'>{field.name}</span>
                    <Badge tone='neutral'>P{field.pageIndex + 1}</Badge>
                  </div>
                  <div className='text-2xs text-fg-muted tabular-nums'>
                    ({field.xMm}, {field.yMm}) · {field.widthMm}×{field.heightMm}mm
                  </div>
                </div>
                <IconButton
                  aria-label={`${field.name}を配置`}
                  title='この位置に配置'
                  size='sm'
                  onClick={() => onAddAcroFormFields([field])}
                >
                  <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
                </IconButton>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
