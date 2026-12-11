import { Combobox, type ComboboxOption, type FieldWidth, TextField } from '@repo/design-system';
import { File, FileText, Sparkles } from 'lucide-react';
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

// ─── AI モデル選択 Combobox（freeSolo 対応）────────────

const AI_MODEL_PRESETS: Record<AiProviderType, readonly ComboboxOption[]> = {
  openai: [
    {
      value: 'gpt-4.1',
      label: 'gpt-4.1',
      meta: '高精度 · Vision対応 · 帳票レイアウト推定推奨',
      icon: <Sparkles size={16} strokeWidth={1.75} />,
    },
    {
      value: 'gpt-4.1-mini',
      label: 'gpt-4.1-mini',
      meta: '高速・低コスト · Vision対応',
      icon: <Sparkles size={16} strokeWidth={1.75} />,
    },
  ],
  anthropic: [
    {
      value: 'claude-sonnet-4-5',
      label: 'claude-sonnet-4-5',
      meta: '高精度 · Vision対応 · 推奨',
      icon: <Sparkles size={16} strokeWidth={1.75} />,
    },
    {
      value: 'claude-haiku-4-5',
      label: 'claude-haiku-4-5',
      meta: '高速・低コスト · Vision対応',
      icon: <Sparkles size={16} strokeWidth={1.75} />,
    },
  ],
  google: [
    {
      value: 'gemini-2.5-pro',
      label: 'gemini-2.5-pro',
      meta: '高精度 · Vision対応',
      icon: <Sparkles size={16} strokeWidth={1.75} />,
    },
    {
      value: 'gemini-2.5-flash',
      label: 'gemini-2.5-flash',
      meta: '高速・低コスト · Vision対応 · 推奨',
      icon: <Sparkles size={16} strokeWidth={1.75} />,
    },
  ],
  openrouter: [
    {
      value: 'openai/gpt-4.1-mini',
      label: 'openai/gpt-4.1-mini',
      meta: 'OpenRouter · Vision対応',
      icon: <Sparkles size={16} strokeWidth={1.75} />,
    },
    {
      value: 'anthropic/claude-sonnet-4-5',
      label: 'anthropic/claude-sonnet-4-5',
      meta: 'OpenRouter · Vision対応',
      icon: <Sparkles size={16} strokeWidth={1.75} />,
    },
  ],
  'azure-openai': [],
  custom: [],
  'kintone-ai': [],
};

type AiModelComboboxProps = {
  providerType: AiProviderType;
  value: string;
  onChange: (model: string) => void;
};

export const AiModelCombobox: FC<AiModelComboboxProps> = ({ providerType, value, onChange }) => {
  const options = AI_MODEL_PRESETS[providerType] ?? [];
  if (options.length === 0) {
    return (
      <TextField
        label='モデル名'
        value={value}
        onChange={(e) => onChange(e.target.value)}
        width='lg'
        placeholder='モデルIDを入力'
        helperText='空欄のまま保存すると AI マッピング連携は無効化されます。'
        autoComplete='off'
      />
    );
  }
  return (
    <Combobox
      label='モデル名'
      value={value}
      onChange={(nextValue) => onChange(nextValue)}
      options={options}
      freeSolo
      width='lg'
      placeholder='候補から選択、または任意のモデルIDを入力'
      helperText='空欄のまま保存すると AI マッピング連携は無効化されます。'
    />
  );
};
