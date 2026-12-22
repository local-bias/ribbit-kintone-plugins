import { commonUi, useTranslations } from '@repo/utils';
import { mergeDeep } from 'remeda';
import { LANGUAGE } from './global';

const ui = mergeDeep(commonUi, {
  ja: {
    'config.form.field.title': '対象フィールド',
    'config.form.field.description':
      'スライダーによって変更された値を格納するフィールドを選択してください。',
    'config.form.field.label': '対象フィールド',
    'config.form.range.title': 'スライダーの最小値と最大値',
    'config.form.range.description': '表示されるスライダーの最小値と最大値を設定します。',
    'config.form.range.min': '最小値',
    'config.form.range.max': '最大値',
    'config.form.step.title': 'スライダーの単位',
    'config.form.step.description': 'スライダーを使って設定できる値の単位を設定します。',
    'config.form.step.switch': 'スライダーで操作できる単位を設定する',
    'config.form.step.label': 'ステップ',
    'config.form.demo.title': 'サンプル',
    'config.form.demo.description': '実際に編集画面で表示されるスライダーのサンプルです。',
    'config.form.demo.label': 'プレビュー',
  },
  en: {
    'config.form.field.title': 'Target Field',
    'config.form.field.description':
      'Select the field that stores the value selected by the slider.',
    'config.form.field.label': 'Target field',
    'config.form.range.title': 'Slider Minimum and Maximum',
    'config.form.range.description': 'Set the minimum and maximum bounds of the slider.',
    'config.form.range.min': 'Minimum',
    'config.form.range.max': 'Maximum',
    'config.form.step.title': 'Slider Step',
    'config.form.step.description': 'Configure the increment step when dragging the slider.',
    'config.form.step.switch': 'Enable custom slider step',
    'config.form.step.label': 'Step',
    'config.form.demo.title': 'Preview',
    'config.form.demo.description': 'Preview how the slider behaves on record edit pages.',
    'config.form.demo.label': 'Preview',
  },
} as const);

// biome-ignore lint/correctness/useHookAtTopLevel: useTranslations は React Hook ではなく翻訳関数ファクトリ
export const t = useTranslations({
  ui,
  lang: LANGUAGE as keyof typeof ui,
  defaultLang: 'ja',
});
