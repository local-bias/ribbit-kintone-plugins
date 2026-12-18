import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { MultiFieldCombobox, SegmentedControl, Stack } from '@repo/design-system';
import type { FC } from 'react';
import type { OverwriteMode, TargetScope } from '@/schema/plugin-config';

type ScopeFieldsEditorProps = {
  fields: Record<string, kintoneAPI.FieldProperty>;
  targetScope: TargetScope;
  onTargetScopeChange: (scope: TargetScope) => void;
  targetFieldCodes: readonly string[];
  onTargetFieldCodesChange: (codes: string[]) => void;
  excludeFieldCodes: readonly string[];
  onExcludeFieldCodesChange: (codes: string[]) => void;
  overwriteMode?: OverwriteMode;
  onOverwriteModeChange?: (mode: OverwriteMode) => void;
  showOverwriteMode?: boolean;
};

const SCOPE_OPTIONS = [
  { value: 'all', label: 'すべてのフィールドを対象' },
  { value: 'specific', label: '特定のフィールドのみを対象' },
] as const;

const OVERWRITE_OPTIONS = [
  { value: 'overwrite', label: '既存値を上書きする' },
  { value: 'emptyOnly', label: '空欄のフィールドのみ反映' },
] as const;

export const ScopeFieldsEditor: FC<ScopeFieldsEditorProps> = ({
  fields,
  targetScope,
  onTargetScopeChange,
  targetFieldCodes,
  onTargetFieldCodesChange,
  excludeFieldCodes,
  onExcludeFieldCodesChange,
  overwriteMode = 'overwrite',
  onOverwriteModeChange,
  showOverwriteMode = true,
}) => {
  return (
    <Stack gap='md'>
      <Stack gap='xs'>
        <div className='text-xs font-medium text-fg-muted'>対象フィールドの範囲</div>
        <SegmentedControl
          aria-label='対象フィールドの範囲'
          value={targetScope}
          onValueChange={onTargetScopeChange}
          options={SCOPE_OPTIONS}
        />
      </Stack>

      {targetScope === 'specific' ? (
        <MultiFieldCombobox
          label='対象フィールド（複数選択）'
          fields={fields}
          values={targetFieldCodes}
          onChange={(codes) => onTargetFieldCodesChange(codes)}
          helperText='ここで選択したフィールドのみをテンプレート適用・保存の対象にします。'
          width='full'
        />
      ) : (
        <MultiFieldCombobox
          label='除外するフィールド（任意）'
          fields={fields}
          values={excludeFieldCodes}
          onChange={(codes) => onExcludeFieldCodesChange(codes)}
          helperText='計算・添付ファイル・システムフィールド・ルックアップコピー先は自動で除外されます。追加で除外したいフィールドがあれば選択してください。'
          width='full'
        />
      )}

      {showOverwriteMode && onOverwriteModeChange && (
        <Stack gap='xs'>
          <div className='text-xs font-medium text-fg-muted'>既存値がある場合の挙動</div>
          <SegmentedControl
            aria-label='既存値がある場合の挙動'
            value={overwriteMode}
            onValueChange={onOverwriteModeChange}
            options={OVERWRITE_OPTIONS}
          />
        </Stack>
      )}
    </Stack>
  );
};
