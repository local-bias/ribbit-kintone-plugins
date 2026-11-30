import type {
  IconSize,
  TargetEvent,
  TooltipPlacement,
  TooltipTrigger,
} from '@/schema/plugin-config';

export type TooltipColorPreset = {
  id: string;
  label: string;
  backgroundColor: string;
  foregroundColor: string;
  iconColor: string;
};

export const TOOLTIP_COLOR_PRESETS: readonly TooltipColorPreset[] = [
  {
    id: 'dark',
    label: 'ダーク（標準）',
    backgroundColor: '#4b5563',
    foregroundColor: '#f9fafb',
    iconColor: '#9ca3af',
  },
  {
    id: 'light',
    label: 'ライト',
    backgroundColor: '#ffffff',
    foregroundColor: '#1f2937',
    iconColor: '#6b7280',
  },
  {
    id: 'info',
    label: '情報（ブルー）',
    backgroundColor: '#1e40af',
    foregroundColor: '#eff6ff',
    iconColor: '#2563eb',
  },
  {
    id: 'warning',
    label: '注意（アンバー）',
    backgroundColor: '#fef3c7',
    foregroundColor: '#78350f',
    iconColor: '#d97706',
  },
  {
    id: 'error',
    label: '警告（レッド）',
    backgroundColor: '#991b1b',
    foregroundColor: '#fef2f2',
    iconColor: '#dc2626',
  },
  {
    id: 'success',
    label: '成功（グリーン）',
    backgroundColor: '#166534',
    foregroundColor: '#f0fdf4',
    iconColor: '#16a34a',
  },
] as const;

export const ICON_SIZE_SPECS: Record<
  IconSize,
  {
    label: string;
    iconPx: number;
    emojiPx: number;
    labelPaddingRightPx: number;
  }
> = {
  sm: {
    label: '小 (18px)',
    iconPx: 18,
    emojiPx: 14,
    labelPaddingRightPx: 26,
  },
  md: {
    label: '中 (24px)',
    iconPx: 24,
    emojiPx: 18,
    labelPaddingRightPx: 36,
  },
  lg: {
    label: '大 (30px)',
    iconPx: 30,
    emojiPx: 24,
    labelPaddingRightPx: 42,
  },
};

export const TRIGGER_OPTIONS: readonly {
  value: TooltipTrigger;
  label: string;
  description: string;
}[] = [
  {
    value: 'hover',
    label: 'ホバーで表示',
    description: 'アイコンにカーソルを合わせたときに表示します（従来の動作）。',
  },
  {
    value: 'click',
    label: 'クリックで開閉',
    description:
      'アイコンをクリックして開閉します。リンクのクリックや例文のコピーがしやすくなります。',
  },
  {
    value: 'focus',
    label: '入力欄フォーカス時に自動表示',
    description:
      '追加・編集画面で対象フィールドの入力欄にフォーカスすると自動表示します。アイコンクリックでの開閉にも対応します。',
  },
] as const;

export const PLACEMENT_OPTIONS: readonly {
  value: TooltipPlacement;
  label: string;
}[] = [
  { value: 'auto', label: '自動' },
  { value: 'top', label: '上' },
  { value: 'bottom', label: '下' },
  { value: 'left', label: '左' },
  { value: 'right', label: '右' },
] as const;

export const MAX_WIDTH_PRESETS: readonly {
  label: string;
  value: number;
}[] = [
  { label: '小 (240px)', value: 240 },
  { label: '中 (360px)', value: 360 },
  { label: '大 (520px)', value: 520 },
] as const;

export const TARGET_EVENT_OPTIONS: readonly {
  value: TargetEvent;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'create', label: 'レコード追加画面', shortLabel: '追加' },
  { value: 'edit', label: 'レコード編集画面', shortLabel: '編集' },
  { value: 'detail', label: 'レコード詳細画面', shortLabel: '詳細' },
  { value: 'index', label: '一覧画面', shortLabel: '一覧' },
] as const;
