import { Upload } from 'lucide-react';
import type { ChangeEvent, FC } from 'react';
import type { KintoneFieldSummary } from '@/lib/ai/mapping-types';
import type { ReportTemplateDocument } from '@/schema/report-template';
import { RichFieldSelect } from './rich-field-select';

type PaginationPanelProps = {
  document: ReportTemplateDocument;
  fields: KintoneFieldSummary[];
  hasContinuationPdfField: boolean;
  continuationPdfName: string;
  onUpdateDocument: (next: ReportTemplateDocument) => void;
  onSelectContinuationPdf: (file: { name: string; bytes: Uint8Array }) => void;
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  border: '1px solid #d1d5db',
  borderRadius: 6,
  fontSize: 12,
  backgroundColor: '#fff',
  color: '#111827',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 600,
  color: '#4b5563',
  marginBottom: 4,
};

export const PaginationPanel: FC<PaginationPanelProps> = ({
  document: doc,
  fields,
  hasContinuationPdfField,
  continuationPdfName,
  onUpdateDocument,
  onSelectContinuationPdf,
}) => {
  const subtables = fields.filter((f) => f.type === 'SUBTABLE');
  const pag = doc.subtablePagination;

  const updatePag = (patch: Partial<typeof pag>) => {
    onUpdateDocument({
      ...doc,
      subtablePagination: { ...pag, ...patch },
    });
  };

  const handleContinuationUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    onSelectContinuationPdf({ name: file.name, bytes });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ fontSize: 12, color: '#4b5563', lineHeight: 1.6 }}>
        既存PDFの下敷き上にサブテーブル（明細行）を差し込む場合、1行目のセル位置をキャンバスに配置し、ここで1ページあたりの行数と行間隔(mm)を指定すると自動で改ページ・続紙展開されます。
      </div>

      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 13,
          fontWeight: 600,
          color: '#111827',
        }}
      >
        <input
          type='checkbox'
          checked={pag.enabled}
          onChange={(e) => updatePag({ enabled: e.target.checked })}
        />
        固定枠サブテーブルの自動改ページを有効にする
      </label>

      {pag.enabled && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <span style={labelStyle}>対象サブテーブル</span>
            <RichFieldSelect
              options={subtables}
              value={pag.subtableCode}
              onChange={(code) => updatePag({ subtableCode: code })}
              placeholder='サブテーブルを検索...'
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label style={{ display: 'block' }}>
              <span style={labelStyle}>1ページ目の最大行数</span>
              <input
                style={inputStyle}
                type='number'
                min={1}
                max={100}
                value={pag.rowsPerFirstPage}
                onChange={(e) => {
                  const parsed = Number.parseInt(e.target.value, 10);
                  if (!Number.isFinite(parsed)) return;
                  updatePag({ rowsPerFirstPage: Math.min(100, Math.max(1, parsed)) });
                }}
              />
            </label>
            <label style={{ display: 'block' }}>
              <span style={labelStyle}>続紙（2ページ目以降）行数</span>
              <input
                style={inputStyle}
                type='number'
                min={1}
                max={100}
                value={pag.rowsPerContinuationPage}
                onChange={(e) => {
                  const parsed = Number.parseInt(e.target.value, 10);
                  if (!Number.isFinite(parsed)) return;
                  updatePag({ rowsPerContinuationPage: Math.min(100, Math.max(1, parsed)) });
                }}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label style={{ display: 'block' }}>
              <span style={labelStyle}>行間隔（mm）</span>
              <input
                style={inputStyle}
                type='number'
                step='0.5'
                min={0.5}
                max={100}
                value={pag.rowHeightMm}
                onChange={(e) => {
                  const parsed = Number.parseFloat(e.target.value);
                  if (!Number.isFinite(parsed)) return;
                  updatePag({ rowHeightMm: Math.min(100, Math.max(0.5, parsed)) });
                }}
              />
            </label>
            <label style={{ display: 'block' }}>
              <span style={labelStyle}>続紙1行目のY補正（mm）</span>
              <input
                style={inputStyle}
                type='number'
                step='0.5'
                min={-250}
                max={250}
                value={pag.continuationStartYOffsetMm}
                onChange={(e) => {
                  const parsed = Number.parseFloat(e.target.value);
                  if (!Number.isFinite(parsed)) return;
                  updatePag({
                    continuationStartYOffsetMm: Math.min(250, Math.max(-250, parsed)),
                  });
                }}
              />
            </label>
          </div>

          {hasContinuationPdfField && (
            <div
              style={{
                padding: 10,
                border: '1px solid #e5e7eb',
                borderRadius: 8,
                backgroundColor: '#f9fafb',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 600, color: '#1f2937', marginBottom: 6 }}>
                続紙PDF（2ページ目以降の下敷き・任意）
              </div>
              <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 8 }}>
                現在: {continuationPdfName || '未設定（1ページ目のPDFを再利用）'}
              </div>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 10px',
                  border: '1px solid #d1d5db',
                  borderRadius: 6,
                  backgroundColor: '#fff',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                <Upload size={14} /> 続紙PDFをアップロード
                <input
                  type='file'
                  accept='application/pdf'
                  style={{ display: 'none' }}
                  onChange={handleContinuationUpload}
                />
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
