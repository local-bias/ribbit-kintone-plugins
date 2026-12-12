import { Combobox, type ComboboxOption, type FieldWidth, TextField } from '@repo/design-system';
import { File, FileText } from 'lucide-react';
import { type FC, useMemo } from 'react';
import type { TemplateSummary } from '@/lib/template-repository';
import type { AiProviderType } from '@/schema/plugin-config';

// ─── テンプレートレコード選択 Combobox ─────────────────

type TemplateRecordComboboxProps = {
  summaries: readonly TemplateSummary[];
  value: string;
  onChange: (recordId: string, summary: TemplateSummary | null) => void;
  label: string;
  width?: FieldWidth;
};

export const TemplateRecordCombobox: FC<TemplateRecordComboboxProps> = ({
  summaries,
  value,
  onChange,
  label,
  width = 'lg',
}) => {
  const summaryMap = useMemo(
    () => new Map(summaries.map((item) => [item.recordId, item])),
    [summaries]
  );

  const options = useMemo<ComboboxOption[]>(
    () =>
      summaries.map((item) => {
        const metaParts = [`#${item.recordId}`];
        metaParts.push(item.hasBasePdf ? `PDF: ${item.basePdfName}` : '白紙ベース');
        if (item.hasContinuationPdf) metaParts.push('続紙あり');
        if (item.hasCustomFont) metaParts.push(`フォント: ${item.customFontName}`);
        return {
          value: item.recordId,
          label: item.name,
          meta: metaParts.join(' · '),
          group: item.hasBasePdf ? 'PDF下敷きテンプレート' : '白紙ベーステンプレート',
          icon: item.hasBasePdf ? (
            <FileText size={16} strokeWidth={1.75} />
          ) : (
            <File size={16} strokeWidth={1.75} />
          ),
          keywords: [item.recordId, item.basePdfName, item.customFontName],
        };
      }),
    [summaries]
  );

  return (
    <Combobox
      label={label}
      value={value}
      onChange={(nextId) => onChange(nextId, summaryMap.get(nextId) ?? null)}
      options={options}
      placeholder='テンプレート名・レコード番号で検索...'
      width={width}
      clearable
    />
  );
};

// ─── AI モデル名入力（全プロバイダーで手動入力）────────

type AiModelFieldProps = {
  providerType: AiProviderType;
  value: string;
  onChange: (model: string) => void;
};

export const AiModelField: FC<AiModelFieldProps> = ({ providerType, value, onChange }) => (
  <TextField
    label='モデル名'
    value={value}
    onChange={(e) => onChange(e.target.value)}
    width='lg'
    placeholder={
      providerType === 'openrouter'
        ? 'モデルIDを入力（例: provider/model-name）'
        : '利用するモデルIDを入力'
    }
    helperText='空欄のまま保存すると AI マッピング連携は無効化されます。'
    autoComplete='off'
    spellCheck={false}
  />
);
