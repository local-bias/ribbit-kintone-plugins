import {
  Alert,
  Button,
  Combobox,
  type ComboboxOption,
  getKintoneFieldTypeIcon,
  IconButton,
  Stack,
  SwitchRow,
} from '@repo/design-system';
import { Layers, Plus, Trash2, Upload } from 'lucide-react';
import { type ChangeEvent, type FC, useMemo, useRef, useState } from 'react';
import type { KintoneFieldSummary } from '@/lib/ai/mapping-types';
import {
  removeSubtableRepeater,
  updateSubtablePagination,
  upsertSubtableRepeater,
} from '@/lib/editor/document-ops';
import type { ReportTemplateDocument } from '@/schema/report-template';
import { NumericTextField } from './numeric-text-field';

type PaginationPanelProps = {
  document: ReportTemplateDocument;
  fields: readonly KintoneFieldSummary[];
  hasContinuationPdfField: boolean;
  continuationPdfName: string;
  onUpdateDocument: (next: ReportTemplateDocument) => void;
  onSelectContinuationPdf: (file: { name: string; bytes: Uint8Array }) => void;
  onOpenContinuationPage: () => void;
};

export const PaginationPanel: FC<PaginationPanelProps> = ({
  document: doc,
  fields,
  hasContinuationPdfField,
  continuationPdfName,
  onUpdateDocument,
  onSelectContinuationPdf,
  onOpenContinuationPage,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [newRepeaterCode, setNewRepeaterCode] = useState('');

  const subtables = useMemo(
    () => fields.filter((f) => f.type === 'SUBTABLE' || f.type === 'REFERENCE_TABLE'),
    [fields]
  );
  const subtableLabelMap = useMemo(
    () => new Map(subtables.map((st) => [st.code, st.label])),
    [subtables]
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

  const pag = doc.subtablePagination;
  const repeaters = doc.subtableRepeaters ?? [];

  const availableRepeaterOptions = useMemo(
    () =>
      subtableOptions.filter((opt) => {
        if (pag.enabled && pag.subtableCode === opt.value) return false;
        return !repeaters.some((r) => r.subtableCode === opt.value);
      }),
    [subtableOptions, pag.enabled, pag.subtableCode, repeaters]
  );

  const updatePag = (patch: Partial<typeof pag>) => {
    onUpdateDocument(updateSubtablePagination(doc, patch));
  };

  const handleContinuationUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    onSelectContinuationPdf({ name: file.name, bytes });
  };

  const handleAddRepeater = () => {
    if (!newRepeaterCode) return;
    onUpdateDocument(
      upsertSubtableRepeater(doc, {
        subtableCode: newRepeaterCode,
        maxRows: 5,
        rowHeightMm: 8,
      })
    );
    setNewRepeaterCode('');
  };

  return (
    <Stack gap='md'>
      <Alert tone='info'>
        サブテーブルまたは関連レコード一覧の 1 行目をキャンバスに配置し、最大行数と行間隔 (mm)
        を指定すると、2 行目以降の展開位置がゴースト枠でリアルタイム表示されます。
      </Alert>

      <SwitchRow
        checked={pag.enabled}
        onCheckedChange={(checked) => updatePag({ enabled: checked })}
        label='メイン明細の自動改ページ'
        description='明細行が 1 ページ目の上限を超えると続紙ページへ自動展開します。'
      />

      {pag.enabled && (
        <Stack gap='md'>
          <Combobox
            label='改ページ対象（サブテーブル / 関連レコード）'
            size='sm'
            width='full'
            options={subtableOptions}
            value={pag.subtableCode}
            onChange={(code) => updatePag({ subtableCode: code })}
            placeholder='サブテーブル・関連レコードを検索...'
          />

          <div className='grid grid-cols-2 gap-2.5'>
            <NumericTextField
              label='1頁目の最大行数'
              integer
              min={1}
              max={100}
              step={1}
              value={pag.rowsPerFirstPage}
              onCommit={(v) => updatePag({ rowsPerFirstPage: v })}
            />
            <NumericTextField
              label='続紙の最大行数'
              integer
              min={1}
              max={100}
              step={1}
              value={pag.rowsPerContinuationPage}
              onCommit={(v) => updatePag({ rowsPerContinuationPage: v })}
            />
          </div>

          <div className='grid grid-cols-2 gap-2.5'>
            <NumericTextField
              label='行間隔 (mm)'
              min={0.5}
              max={100}
              step={0.5}
              value={pag.rowHeightMm}
              onCommit={(v) => updatePag({ rowHeightMm: v })}
            />
            <NumericTextField
              label='続紙1行目のY補正 (mm)'
              min={-250}
              max={250}
              step={0.5}
              value={pag.continuationStartYOffsetMm}
              onCommit={(v) => updatePag({ continuationStartYOffsetMm: v })}
            />
          </div>

          <div className='rounded-control border border-hairline bg-bg-subtle p-3 space-y-2'>
            <div className='text-xs font-semibold text-fg'>続紙（2ページ目以降）の設定</div>
            <div className='text-2xs text-fg-muted'>
              続紙レイアウト:{' '}
              {doc.continuationSchemas.length > 0
                ? `専用レイアウト（${doc.continuationSchemas.length} 要素）`
                : '1 ページ目を再利用中'}
            </div>
            <Button
              variant='outline'
              size='sm'
              fullWidth
              startIcon={<Layers className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={onOpenContinuationPage}
            >
              続紙レイアウトをキャンバスで確認・編集
            </Button>

            {hasContinuationPdfField && (
              <div className='pt-2 border-t border-hairline space-y-1.5'>
                <div className='text-2xs text-fg-muted'>
                  続紙PDF: {continuationPdfName || '未設定（1ページ目のPDFを再利用）'}
                </div>
                <input
                  ref={fileInputRef}
                  type='file'
                  accept='application/pdf'
                  className='hidden'
                  onChange={handleContinuationUpload}
                />
                <Button
                  variant='outline'
                  size='sm'
                  fullWidth
                  startIcon={<Upload className='h-3.5 w-3.5' strokeWidth={1.75} />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  続紙PDFをアップロード
                </Button>
              </div>
            )}
          </div>
        </Stack>
      )}

      {/* 追加サブテーブル（固定枠・改ページなし）の複数行展開設定 */}
      {subtables.length > 0 && (
        <div className='border-t border-hairline pt-4 space-y-3'>
          <div>
            <div className='text-xs font-semibold text-fg'>
              追加明細（サブテーブル / 関連レコード・固定枠）
            </div>
            <p className='mt-0.5 mb-0 text-2xs text-fg-muted leading-[1.5]'>
              2
              つ以上のサブテーブルや関連レコードを同時出力したい場合や、改ページせずに固定行数だけ縦展開したい場合に設定します。
            </p>
          </div>

          {repeaters.map((rep) => (
            <div
              key={rep.subtableCode}
              className='rounded-control border border-hairline bg-bg-subtle p-2.5 space-y-2'
            >
              <div className='flex items-center justify-between gap-2'>
                <div className='min-w-0 truncate text-xs font-semibold text-fg'>
                  {subtableLabelMap.get(rep.subtableCode) ?? rep.subtableCode} ({rep.subtableCode})
                </div>
                <IconButton
                  aria-label={`${rep.subtableCode}の繰り返し設定を削除`}
                  size='sm'
                  tone='destructive'
                  onClick={() => onUpdateDocument(removeSubtableRepeater(doc, rep.subtableCode))}
                >
                  <Trash2 className='h-3.5 w-3.5' strokeWidth={1.75} />
                </IconButton>
              </div>
              <div className='grid grid-cols-2 gap-2'>
                <NumericTextField
                  label='最大行数'
                  integer
                  min={1}
                  max={100}
                  step={1}
                  value={rep.maxRows}
                  onCommit={(v) =>
                    onUpdateDocument(upsertSubtableRepeater(doc, { ...rep, maxRows: v }))
                  }
                />
                <NumericTextField
                  label='行間隔 (mm)'
                  min={0.5}
                  max={100}
                  step={0.5}
                  value={rep.rowHeightMm}
                  onCommit={(v) =>
                    onUpdateDocument(upsertSubtableRepeater(doc, { ...rep, rowHeightMm: v }))
                  }
                />
              </div>
            </div>
          ))}

          {availableRepeaterOptions.length > 0 && (
            <div className='flex items-end gap-2'>
              <div className='min-w-0 flex-1'>
                <Combobox
                  label='追加するサブテーブル'
                  size='sm'
                  width='full'
                  options={availableRepeaterOptions}
                  value={newRepeaterCode}
                  onChange={setNewRepeaterCode}
                  placeholder='サブテーブルを選択...'
                />
              </div>
              <Button
                variant='outline'
                size='sm'
                disabled={!newRepeaterCode}
                startIcon={<Plus className='h-3.5 w-3.5' strokeWidth={1.75} />}
                onClick={handleAddRepeater}
              >
                追加
              </Button>
            </div>
          )}
        </div>
      )}
    </Stack>
  );
};
