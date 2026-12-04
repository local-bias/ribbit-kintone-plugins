import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Alert, FormControlLabel, Skeleton, Switch, TextField } from '@mui/material';
import { JotaiAppSelect, JotaiFieldSelect } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { type Atom, useAtom } from 'jotai';
import { type FC, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import {
  allAppsAtom,
  historyAppDateFieldsAtom,
  historyAppNumberFieldsAtom,
  historyAppTextFieldsAtom,
  writebackDateFieldsAtom,
  writebackNumberFieldsAtom,
  writebackStatusFieldsAtom,
} from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { HistorySaveConfig, WritebackConfig } from '@/schema/plugin-config';

const historySaveAtom = getConditionPropertyAtom('historySave');
const writebackAtom = getConditionPropertyAtom('writeback');

const SafeFieldSelect: FC<{
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  fieldCode: string;
  label: string;
  resetKey?: string;
  onChange: (code: string) => void;
}> = ({ fieldsAtom, fieldCode, label, resetKey, onChange }) => (
  <ErrorBoundary
    key={resetKey}
    FallbackComponent={() => (
      <TextField disabled label={label} value='' error helperText='フィールド取得失敗' fullWidth />
    )}
  >
    <Suspense fallback={<Skeleton variant='rounded' height={56} />}>
      <JotaiFieldSelect
        fieldPropertiesAtom={fieldsAtom}
        fieldCode={fieldCode}
        onChange={onChange}
        label={label}
        placeholder={t('config.fieldPlaceholder')}
        fullWidth
        sx={{ width: '100%' }}
      />
    </Suspense>
  </ErrorBoundary>
);

export const SaveConfigSection: FC = () => {
  const [historySave, setHistorySave] = useAtom(historySaveAtom);
  const [writeback, setWriteback] = useAtom(writebackAtom);

  const updateHistory = <K extends keyof HistorySaveConfig>(
    key: K,
    value: HistorySaveConfig[K]
  ) => {
    setHistorySave({ ...historySave, [key]: value });
  };

  const handleHistoryAppChange = (nextAppId: string) => {
    if (nextAppId === historySave.appId) {
      return;
    }
    setHistorySave({
      ...historySave,
      appId: nextAppId,
      executedAtFieldCode: '',
      conditionNameFieldCode: '',
      totalCountFieldCode: '',
      matchedCountFieldCode: '',
      withinToleranceCountFieldCode: '',
      mismatchCountFieldCode: '',
      valueMismatchCountFieldCode: '',
      sourceOnlyCountFieldCode: '',
      targetOnlyCountFieldCode: '',
      totalDiffAmountFieldCode: '',
      summaryTextFieldCode: '',
    });
  };

  const updateWriteback = <K extends keyof WritebackConfig>(key: K, value: WritebackConfig[K]) => {
    setWriteback({ ...writeback, [key]: value });
  };

  return (
    <>
      <PluginFormSection>
        <PluginFormTitle>{t('config.section.history.title')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.section.history.desc')}</PluginFormDescription>

        <div className='flex flex-col gap-4'>
          <FormControlLabel
            control={
              <Switch
                checked={historySave.enabled}
                onChange={(_, checked) => updateHistory('enabled', checked)}
              />
            }
            label={t('config.history.enabled')}
          />

          {historySave.enabled && (
            <div className='flex flex-col gap-4 p-4 rounded-lg border border-border bg-card'>
              <ErrorBoundary
                FallbackComponent={({ error }) => (
                  <Alert severity='error'>
                    アプリ一覧の取得に失敗: {error instanceof Error ? error.message : String(error)}
                  </Alert>
                )}
              >
                <JotaiAppSelect
                  appsAtom={allAppsAtom}
                  appId={historySave.appId}
                  onChange={handleHistoryAppChange}
                  label={t('config.history.appId')}
                  placeholder={t('config.condition.targetAppId.placeholder')}
                  sx={{ width: 420, maxWidth: '100%' }}
                />
              </ErrorBoundary>

              {historySave.appId ? (
                <div key={historySave.appId} className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppDateFieldsAtom}
                    fieldCode={historySave.executedAtFieldCode}
                    label={t('config.history.executedAt')}
                    onChange={(code) => updateHistory('executedAtFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppTextFieldsAtom}
                    fieldCode={historySave.conditionNameFieldCode}
                    label={t('config.history.conditionName')}
                    onChange={(code) => updateHistory('conditionNameFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppNumberFieldsAtom}
                    fieldCode={historySave.totalCountFieldCode}
                    label={t('config.history.totalCount')}
                    onChange={(code) => updateHistory('totalCountFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppNumberFieldsAtom}
                    fieldCode={historySave.matchedCountFieldCode}
                    label={t('config.history.matchedCount')}
                    onChange={(code) => updateHistory('matchedCountFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppNumberFieldsAtom}
                    fieldCode={historySave.withinToleranceCountFieldCode}
                    label={t('config.history.withinToleranceCount')}
                    onChange={(code) => updateHistory('withinToleranceCountFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppNumberFieldsAtom}
                    fieldCode={historySave.mismatchCountFieldCode}
                    label={t('config.history.mismatchCount')}
                    onChange={(code) => updateHistory('mismatchCountFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppNumberFieldsAtom}
                    fieldCode={historySave.valueMismatchCountFieldCode}
                    label={t('config.history.valueMismatchCount')}
                    onChange={(code) => updateHistory('valueMismatchCountFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppNumberFieldsAtom}
                    fieldCode={historySave.sourceOnlyCountFieldCode}
                    label={t('config.history.sourceOnlyCount')}
                    onChange={(code) => updateHistory('sourceOnlyCountFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppNumberFieldsAtom}
                    fieldCode={historySave.targetOnlyCountFieldCode}
                    label={t('config.history.targetOnlyCount')}
                    onChange={(code) => updateHistory('targetOnlyCountFieldCode', code)}
                  />
                  <SafeFieldSelect
                    resetKey={historySave.appId}
                    fieldsAtom={historyAppNumberFieldsAtom}
                    fieldCode={historySave.totalDiffAmountFieldCode}
                    label={t('config.history.totalDiffAmount')}
                    onChange={(code) => updateHistory('totalDiffAmountFieldCode', code)}
                  />
                  <div className='md:col-span-2'>
                    <SafeFieldSelect
                      resetKey={historySave.appId}
                      fieldsAtom={historyAppTextFieldsAtom}
                      fieldCode={historySave.summaryTextFieldCode}
                      label={t('config.history.summaryText')}
                      onChange={(code) => updateHistory('summaryTextFieldCode', code)}
                    />
                  </div>
                </div>
              ) : (
                <Alert severity='info'>{t('config.selectTargetAppFirst')}</Alert>
              )}
            </div>
          )}
        </div>
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.section.writeback.title')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.section.writeback.desc')}</PluginFormDescription>

        <div className='flex flex-col gap-4'>
          <FormControlLabel
            control={
              <Switch
                checked={writeback.enabled}
                onChange={(_, checked) => updateWriteback('enabled', checked)}
              />
            }
            label={t('config.writeback.enabled')}
          />

          {writeback.enabled && (
            <div className='flex flex-col gap-4 p-4 rounded-lg border border-border bg-card'>
              <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                <SafeFieldSelect
                  fieldsAtom={writebackStatusFieldsAtom}
                  fieldCode={writeback.statusFieldCode}
                  label={t('config.writeback.statusField')}
                  onChange={(code) => updateWriteback('statusFieldCode', code)}
                />
                <SafeFieldSelect
                  fieldsAtom={writebackNumberFieldsAtom}
                  fieldCode={writeback.diffFieldCode}
                  label={t('config.writeback.diffField')}
                  onChange={(code) => updateWriteback('diffFieldCode', code)}
                />
                <SafeFieldSelect
                  fieldsAtom={writebackDateFieldsAtom}
                  fieldCode={writeback.reconciledAtFieldCode}
                  label={t('config.writeback.reconciledAtField')}
                  onChange={(code) => updateWriteback('reconciledAtFieldCode', code)}
                />
              </div>

              <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-border/60'>
                <TextField
                  size='small'
                  label={t('config.writeback.labelMatched')}
                  value={writeback.labelMatched}
                  onChange={(e) => updateWriteback('labelMatched', e.target.value)}
                />
                <TextField
                  size='small'
                  label={t('config.writeback.labelWithinTolerance')}
                  value={writeback.labelWithinTolerance}
                  onChange={(e) => updateWriteback('labelWithinTolerance', e.target.value)}
                />
                <TextField
                  size='small'
                  label={t('config.writeback.labelMismatch')}
                  value={writeback.labelMismatch}
                  onChange={(e) => updateWriteback('labelMismatch', e.target.value)}
                />
                <TextField
                  size='small'
                  label={t('config.writeback.labelSourceOnly')}
                  value={writeback.labelSourceOnly}
                  onChange={(e) => updateWriteback('labelSourceOnly', e.target.value)}
                />
                <TextField
                  size='small'
                  label={t('config.writeback.labelDuplicate')}
                  value={writeback.labelDuplicate}
                  onChange={(e) => updateWriteback('labelDuplicate', e.target.value)}
                />
              </div>
            </div>
          )}
        </div>
      </PluginFormSection>
    </>
  );
};
