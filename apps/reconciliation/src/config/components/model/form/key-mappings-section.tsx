import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  IconButton,
  MenuItem,
  Skeleton,
  TextField,
  Tooltip,
} from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { produce } from 'immer';
import { useAtom, useAtomValue } from 'jotai';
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

const FieldFallback: FC = () => <Skeleton variant='rounded' width={260} height={56} />;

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
    <div className='flex flex-wrap items-center gap-3 p-3 rounded-lg border border-border bg-card'>
      <Suspense fallback={<FieldFallback />}>
        <JotaiFieldSelect
          fieldPropertiesAtom={sourceSelectableFieldsAtom}
          fieldCode={mapping.sourceFieldCode}
          onChange={handleSource}
          label={t('config.keys.sourceField')}
          placeholder={t('config.fieldPlaceholder')}
          sx={{ width: 260 }}
        />
      </Suspense>

      <span className='text-sm font-medium text-muted-foreground px-1' aria-hidden='true'>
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
              error
              helperText='照合先アプリのフィールド取得に失敗'
              sx={{ width: 260 }}
            />
          )}
        >
          <Suspense fallback={<FieldFallback />}>
            <JotaiFieldSelect
              fieldPropertiesAtom={targetAppFieldsAtom}
              fieldCode={mapping.targetFieldCode}
              onChange={handleTarget}
              label={t('config.keys.targetField')}
              placeholder={t('config.fieldPlaceholder')}
              sx={{ width: 260 }}
            />
          </Suspense>
        </ErrorBoundary>
      ) : (
        <TextField
          disabled
          label={t('config.keys.targetField')}
          placeholder={t('config.selectTargetAppFirst')}
          value=''
          sx={{ width: 260 }}
        />
      )}

      {canDelete && (
        <Tooltip title='削除' placement='top'>
          <IconButton onClick={handleRemove} size='small' color='error' aria-label='照合キーを削除'>
            <DeleteOutlineIcon fontSize='small' />
          </IconButton>
        </Tooltip>
      )}
    </div>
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
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.keys.title')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.section.keys.desc')}</PluginFormDescription>

      {!targetAppId && (
        <Alert severity='info' sx={{ mb: 2, maxWidth: 560 }}>
          {t('config.selectTargetAppFirst')}
        </Alert>
      )}

      <div className='flex flex-col gap-3'>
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
          <Button variant='outlined' size='small' startIcon={<AddIcon />} onClick={handleAdd}>
            {t('config.keys.add')}
          </Button>
        </div>

        <div className='flex flex-wrap gap-x-4 gap-y-1 pt-2'>
          <FormControlLabel
            control={
              <Checkbox
                size='small'
                checked={keyNorm.trim}
                onChange={(_, checked) => setKeyNorm({ ...keyNorm, trim: checked })}
              />
            }
            label={t('config.keys.norm.trim')}
          />
          <FormControlLabel
            control={
              <Checkbox
                size='small'
                checked={keyNorm.ignoreCase}
                onChange={(_, checked) => setKeyNorm({ ...keyNorm, ignoreCase: checked })}
              />
            }
            label={t('config.keys.norm.ignoreCase')}
          />
          <FormControlLabel
            control={
              <Checkbox
                size='small'
                checked={keyNorm.normalizeWidth}
                onChange={(_, checked) => setKeyNorm({ ...keyNorm, normalizeWidth: checked })}
              />
            }
            label={t('config.keys.norm.normalizeWidth')}
          />
        </div>

        <div className='pt-2'>
          <TextField
            select
            label={t('config.keys.duplicateMode.label')}
            value={duplicateKeyMode}
            onChange={(e) => setDuplicateKeyMode(e.target.value as DuplicateKeyMode)}
            sx={{ width: 520, maxWidth: '100%' }}
          >
            <MenuItem value='aggregate'>{t('config.keys.duplicateMode.aggregate')}</MenuItem>
            <MenuItem value='detect_duplicate'>{t('config.keys.duplicateMode.detect')}</MenuItem>
          </TextField>
        </div>
      </div>
    </PluginFormSection>
  );
};
