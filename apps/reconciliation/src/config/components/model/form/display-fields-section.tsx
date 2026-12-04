import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { Button, IconButton, Skeleton, Tooltip } from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { produce } from 'immer';
import { type Atom, useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { sourceSelectableFieldsAtom, targetAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const targetAppIdAtom = getConditionPropertyAtom('targetAppId');
const sourceDisplayFieldCodesAtom = getConditionPropertyAtom('sourceDisplayFieldCodes');
const targetDisplayFieldCodesAtom = getConditionPropertyAtom('targetDisplayFieldCodes');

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
    <div className='flex flex-col gap-2'>
      <div className='text-sm font-medium text-foreground'>{title}</div>
      {keyedRows.map(({ code, index, rowKey }) => (
        <div key={rowKey} className='flex items-center gap-2'>
          <ErrorBoundary
            key={resetKey}
            FallbackComponent={() => <span className='text-xs text-destructive'>取得失敗</span>}
          >
            <Suspense fallback={<Skeleton variant='rounded' width={300} height={56} />}>
              <JotaiFieldSelect
                fieldPropertiesAtom={fieldsAtom}
                fieldCode={code}
                onChange={(val) => handleUpdate(index, val)}
                label={`表示フィールド ${index + 1}`}
                placeholder={t('config.fieldPlaceholder')}
                sx={{ width: 300 }}
              />
            </Suspense>
          </ErrorBoundary>
          <Tooltip title='削除' placement='top'>
            <IconButton
              size='small'
              color='error'
              onClick={() => handleRemove(index)}
              aria-label={`表示フィールド ${index + 1} を削除`}
            >
              <DeleteOutlineIcon fontSize='small' />
            </IconButton>
          </Tooltip>
        </div>
      ))}
      <div>
        <Button
          variant='outlined'
          size='small'
          startIcon={<AddIcon />}
          disabled={disabled}
          onClick={handleAdd}
        >
          {t('config.display.add')}
        </Button>
      </div>
    </div>
  );
};

export const DisplayFieldsSection: FC = () => {
  const targetAppId = useAtomValue(targetAppIdAtom);
  const [sourceCodes, setSourceCodes] = useAtom(sourceDisplayFieldCodesAtom);
  const [targetCodes, setTargetCodes] = useAtom(targetDisplayFieldCodesAtom);

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.display.title')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.section.display.desc')}</PluginFormDescription>
      <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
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
    </PluginFormSection>
  );
};
