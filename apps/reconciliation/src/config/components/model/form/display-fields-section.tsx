import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Button,
  FieldCombobox,
  FormSection,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
} from '@repo/design-system';
import { produce } from 'immer';
import { type Atom, useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense, useCallback } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { sourceSelectableFieldsAtom, targetAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const targetAppIdAtom = getConditionPropertyAtom('targetAppId');
const sourceDisplayFieldCodesAtom = getConditionPropertyAtom('sourceDisplayFieldCodes');
const targetDisplayFieldCodesAtom = getConditionPropertyAtom('targetDisplayFieldCodes');

const AsyncDisplayFieldSelect: FC<{
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  value: string;
  label: string;
  onChange: (code: string) => void;
}> = ({ fieldsAtom, value, label, onChange }) => {
  const fields = useAtomValue(fieldsAtom);
  return (
    <FieldCombobox
      label={label}
      placeholder={t('config.fieldPlaceholder')}
      fields={fields}
      value={value}
      onChange={(nextCode) => onChange(nextCode)}
      width='md'
    />
  );
};

interface FieldListEditorProps {
  title: string;
  fieldCodes: string[];
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  resetKey?: string;
  disabled?: boolean;
  onChange: (next: string[]) => void;
}

const FieldListEditor: FC<FieldListEditorProps> = ({
  title,
  fieldCodes,
  fieldsAtom,
  resetKey,
  disabled = false,
  onChange,
}) => {
  const handleUpdate = useCallback(
    (index: number, value: string) => {
      onChange(
        produce(fieldCodes, (draft) => {
          draft[index] = value;
        })
      );
    },
    [fieldCodes, onChange]
  );

  const handleRemove = useCallback(
    (index: number) => {
      onChange(
        produce(fieldCodes, (draft) => {
          draft.splice(index, 1);
        })
      );
    },
    [fieldCodes, onChange]
  );

  const handleAdd = useCallback(() => {
    onChange([...fieldCodes, '']);
  }, [fieldCodes, onChange]);

  const keyedRows = (() => {
    const seen = new Map<string, number>();
    return fieldCodes.map((code, index) => {
      const count = (seen.get(code) ?? 0) + 1;
      seen.set(code, count);
      return { code, index, rowKey: `${title}:${code || '__empty__'}:${count}` };
    });
  })();

  return (
    <Stack gap='xs'>
      <div className='text-sm font-medium text-fg'>{title}</div>
      {keyedRows.map(({ code, index, rowKey }) => (
        <div key={rowKey} className='flex items-center gap-2'>
          <ErrorBoundary
            key={resetKey}
            FallbackComponent={() => (
              <span className='text-xs text-destructive-fg-soft'>取得失敗</span>
            )}
          >
            <Suspense fallback={<Skeleton width='md' height='input' />}>
              <AsyncDisplayFieldSelect
                fieldsAtom={fieldsAtom}
                value={code}
                onChange={(val) => handleUpdate(index, val)}
                label={`表示フィールド ${index + 1}`}
              />
            </Suspense>
          </ErrorBoundary>
          <Tooltip content='削除' placement='top'>
            <IconButton
              size='sm'
              tone='destructive'
              onClick={() => handleRemove(index)}
              aria-label={`表示フィールド ${index + 1} を削除`}
            >
              <Trash2 className='size-4' />
            </IconButton>
          </Tooltip>
        </div>
      ))}
      <div>
        <Button
          variant='outline'
          size='sm'
          startIcon={<Plus className='size-4' />}
          disabled={disabled}
          onClick={handleAdd}
        >
          {t('config.display.add')}
        </Button>
      </div>
    </Stack>
  );
};

export const DisplayFieldsSection: FC = () => {
  const targetAppId = useAtomValue(targetAppIdAtom);
  const [sourceCodes, setSourceCodes] = useAtom(sourceDisplayFieldCodesAtom);
  const [targetCodes, setTargetCodes] = useAtom(targetDisplayFieldCodesAtom);

  return (
    <FormSection
      title={t('config.section.display.title')}
      description={t('config.section.display.desc')}
    >
      <div className='grid grid-cols-1 gap-6 md:grid-cols-2'>
        <FieldListEditor
          title={t('config.display.sourceTitle')}
          fieldCodes={sourceCodes}
          fieldsAtom={sourceSelectableFieldsAtom}
          onChange={setSourceCodes}
        />
        <FieldListEditor
          title={t('config.display.targetTitle')}
          fieldCodes={targetCodes}
          fieldsAtom={targetAppFieldsAtom}
          resetKey={targetAppId}
          disabled={!targetAppId}
          onChange={setTargetCodes}
        />
      </div>
    </FormSection>
  );
};
