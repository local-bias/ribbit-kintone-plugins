import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  FieldCombobox,
  FormSection,
  IconButton,
  Inline,
  SelectField,
  Skeleton,
  Stack,
  TextField,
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
import { createKeyMapping, type DuplicateKeyMode, type KeyMapping } from '@/schema/plugin-config';

const targetAppIdAtom = getConditionPropertyAtom('targetAppId');
const keyMappingsAtom = getConditionPropertyAtom('keyMappings');
const keyNormalizationAtom = getConditionPropertyAtom('keyNormalization');
const duplicateKeyModeAtom = getConditionPropertyAtom('duplicateKeyMode');

const FieldFallback: FC = () => <Skeleton width='md' height='input' />;

const DUPLICATE_MODE_OPTIONS = [
  { value: 'aggregate', label: t('config.keys.duplicateMode.aggregate') },
  { value: 'detect_duplicate', label: t('config.keys.duplicateMode.detect') },
];

const AsyncKeyFieldSelect: FC<{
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

interface KeyRowProps {
  mapping: KeyMapping;
  canDelete: boolean;
  targetAppId: string;
  onChangeSource: (id: string, value: string) => void;
  onChangeTarget: (id: string, value: string) => void;
  onRemove: (id: string) => void;
}

const KeyMappingRow: FC<KeyRowProps> = ({
  mapping,
  canDelete,
  targetAppId,
  onChangeSource,
  onChangeTarget,
  onRemove,
}) => {
  const handleSource = useCallback(
    (code: string) => onChangeSource(mapping.id, code),
    [mapping.id, onChangeSource]
  );
  const handleTarget = useCallback(
    (code: string) => onChangeTarget(mapping.id, code),
    [mapping.id, onChangeTarget]
  );
  const handleRemove = useCallback(() => onRemove(mapping.id), [mapping.id, onRemove]);

  return (
    <Card>
      <Inline gap='sm' wrap align='center'>
        <Suspense fallback={<FieldFallback />}>
          <AsyncKeyFieldSelect
            fieldsAtom={sourceSelectableFieldsAtom}
            value={mapping.sourceFieldCode}
            onChange={handleSource}
            label={t('config.keys.sourceField')}
          />
        </Suspense>

        <span className='px-1 text-sm font-medium text-fg-muted' aria-hidden='true'>
          ⇄
        </span>

        {targetAppId ? (
          <ErrorBoundary
            key={targetAppId}
            FallbackComponent={() => (
              <TextField
                disabled
                label={t('config.keys.targetField')}
                value=''
                error='照合先アプリのフィールド取得に失敗'
                width='md'
              />
            )}
          >
            <Suspense fallback={<FieldFallback />}>
              <AsyncKeyFieldSelect
                fieldsAtom={targetAppFieldsAtom}
                value={mapping.targetFieldCode}
                onChange={handleTarget}
                label={t('config.keys.targetField')}
              />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <TextField
            disabled
            label={t('config.keys.targetField')}
            placeholder={t('config.selectTargetAppFirst')}
            value=''
            width='md'
          />
        )}

        {canDelete && (
          <Tooltip content='削除' placement='top'>
            <IconButton
              onClick={handleRemove}
              size='sm'
              tone='destructive'
              aria-label='照合キーを削除'
            >
              <Trash2 className='size-4' />
            </IconButton>
          </Tooltip>
        )}
      </Inline>
    </Card>
  );
};

export const KeyMappingsSection: FC = () => {
  const targetAppId = useAtomValue(targetAppIdAtom);
  const [keyMappings, setKeyMappings] = useAtom(keyMappingsAtom);
  const [keyNorm, setKeyNorm] = useAtom(keyNormalizationAtom);
  const [duplicateKeyMode, setDuplicateKeyMode] = useAtom(duplicateKeyModeAtom);

  const handleChangeSource = useCallback(
    (id: string, code: string) => {
      setKeyMappings(
        produce(keyMappings, (draft) => {
          const item = draft.find((m) => m.id === id);
          if (item) item.sourceFieldCode = code;
        })
      );
    },
    [keyMappings, setKeyMappings]
  );

  const handleChangeTarget = useCallback(
    (id: string, code: string) => {
      setKeyMappings(
        produce(keyMappings, (draft) => {
          const item = draft.find((m) => m.id === id);
          if (item) item.targetFieldCode = code;
        })
      );
    },
    [keyMappings, setKeyMappings]
  );

  const handleAdd = useCallback(() => {
    setKeyMappings([...keyMappings, createKeyMapping()]);
  }, [keyMappings, setKeyMappings]);

  const handleRemove = useCallback(
    (id: string) => {
      setKeyMappings(keyMappings.filter((m) => m.id !== id));
    },
    [keyMappings, setKeyMappings]
  );

  return (
    <FormSection title={t('config.section.keys.title')} description={t('config.section.keys.desc')}>
      <Stack gap='sm'>
        {!targetAppId && (
          <div className='max-w-xl'>
            <Alert tone='info' compact>
              {t('config.selectTargetAppFirst')}
            </Alert>
          </div>
        )}

        {keyMappings.map((mapping) => (
          <KeyMappingRow
            key={mapping.id}
            mapping={mapping}
            canDelete={keyMappings.length > 1}
            targetAppId={targetAppId}
            onChangeSource={handleChangeSource}
            onChangeTarget={handleChangeTarget}
            onRemove={handleRemove}
          />
        ))}

        <div>
          <Button
            variant='outline'
            size='sm'
            startIcon={<Plus className='size-4' />}
            onClick={handleAdd}
          >
            {t('config.keys.add')}
          </Button>
        </div>

        <Inline gap='md' wrap>
          <Checkbox
            label={t('config.keys.norm.trim')}
            checked={keyNorm.trim}
            onCheckedChange={(checked) => setKeyNorm({ ...keyNorm, trim: checked })}
          />
          <Checkbox
            label={t('config.keys.norm.ignoreCase')}
            checked={keyNorm.ignoreCase}
            onCheckedChange={(checked) => setKeyNorm({ ...keyNorm, ignoreCase: checked })}
          />
          <Checkbox
            label={t('config.keys.norm.normalizeWidth')}
            checked={keyNorm.normalizeWidth}
            onCheckedChange={(checked) => setKeyNorm({ ...keyNorm, normalizeWidth: checked })}
          />
        </Inline>

        <SelectField
          label={t('config.keys.duplicateMode.label')}
          value={duplicateKeyMode}
          options={DUPLICATE_MODE_OPTIONS}
          onChange={(e) => setDuplicateKeyMode(e.currentTarget.value as DuplicateKeyMode)}
          width='lg'
        />
      </Stack>
    </FormSection>
  );
};
