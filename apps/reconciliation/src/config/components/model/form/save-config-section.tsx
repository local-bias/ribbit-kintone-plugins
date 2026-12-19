import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Alert,
  AppCombobox,
  Card,
  FieldCombobox,
  FormSection,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { type Atom, useAtom, useAtomValue } from 'jotai';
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

const AsyncAppSelect: FC<{
  value: string;
  label: string;
  placeholder: string;
  onChange: (appId: string) => void;
}> = ({ value, label, placeholder, onChange }) => {
  const apps = useAtomValue(allAppsAtom);
  return (
    <AppCombobox
      label={label}
      placeholder={placeholder}
      apps={apps}
      value={value}
      onChange={(nextAppId) => onChange(nextAppId)}
      width='lg'
    />
  );
};

const AsyncFieldSelectInner: FC<{
  fieldsAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  fieldCode: string;
  label: string;
  onChange: (code: string) => void;
}> = ({ fieldsAtom, fieldCode, label, onChange }) => {
  const fields = useAtomValue(fieldsAtom);
  return (
    <FieldCombobox
      label={label}
      placeholder={t('config.fieldPlaceholder')}
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      width='full'
    />
  );
};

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
      <TextField disabled label={label} value='' error='フィールド取得失敗' width='full' />
    )}
  >
    <Suspense fallback={<Skeleton width='full' height='input' />}>
      <AsyncFieldSelectInner
        fieldsAtom={fieldsAtom}
        fieldCode={fieldCode}
        label={label}
        onChange={onChange}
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
      <FormSection
        title={t('config.section.history.title')}
        description={t('config.section.history.desc')}
      >
        <Stack gap='md'>
          <SwitchRow
            label={t('config.history.enabled')}
            checked={historySave.enabled}
            onCheckedChange={(checked) => updateHistory('enabled', checked)}
          />

          {historySave.enabled && (
            <Card>
              <Stack gap='md'>
                <ErrorBoundary
                  FallbackComponent={({ error }) => (
                    <Alert tone='destructive'>
                      アプリ一覧の取得に失敗:{' '}
                      {error instanceof Error ? error.message : String(error)}
                    </Alert>
                  )}
                >
                  <Suspense fallback={<Skeleton width='lg' height='input' />}>
                    <AsyncAppSelect
                      value={historySave.appId}
                      onChange={handleHistoryAppChange}
                      label={t('config.history.appId')}
                      placeholder={t('config.condition.targetAppId.placeholder')}
                    />
                  </Suspense>
                </ErrorBoundary>

                {historySave.appId ? (
                  <div key={historySave.appId} className='grid grid-cols-1 gap-4 md:grid-cols-2'>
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
                  <Alert tone='info' compact>
                    {t('config.selectTargetAppFirst')}
                  </Alert>
                )}
              </Stack>
            </Card>
          )}
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.section.writeback.title')}
        description={t('config.section.writeback.desc')}
      >
        <Stack gap='md'>
          <SwitchRow
            label={t('config.writeback.enabled')}
            checked={writeback.enabled}
            onCheckedChange={(checked) => updateWriteback('enabled', checked)}
          />

          {writeback.enabled && (
            <Card>
              <Stack gap='md'>
                <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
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

                <div className='grid grid-cols-1 gap-3 border-t border-hairline pt-3 sm:grid-cols-2 md:grid-cols-3'>
                  <TextField
                    size='sm'
                    label={t('config.writeback.labelMatched')}
                    value={writeback.labelMatched}
                    onChange={(e) => updateWriteback('labelMatched', e.currentTarget.value)}
                  />
                  <TextField
                    size='sm'
                    label={t('config.writeback.labelWithinTolerance')}
                    value={writeback.labelWithinTolerance}
                    onChange={(e) => updateWriteback('labelWithinTolerance', e.currentTarget.value)}
                  />
                  <TextField
                    size='sm'
                    label={t('config.writeback.labelMismatch')}
                    value={writeback.labelMismatch}
                    onChange={(e) => updateWriteback('labelMismatch', e.currentTarget.value)}
                  />
                  <TextField
                    size='sm'
                    label={t('config.writeback.labelSourceOnly')}
                    value={writeback.labelSourceOnly}
                    onChange={(e) => updateWriteback('labelSourceOnly', e.currentTarget.value)}
                  />
                  <TextField
                    size='sm'
                    label={t('config.writeback.labelDuplicate')}
                    value={writeback.labelDuplicate}
                    onChange={(e) => updateWriteback('labelDuplicate', e.currentTarget.value)}
                  />
                </div>
              </Stack>
            </Card>
          )}
        </Stack>
      </FormSection>
    </>
  );
};
