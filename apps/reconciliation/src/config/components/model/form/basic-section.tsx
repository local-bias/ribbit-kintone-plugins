import { Alert, FormControlLabel, MenuItem, Skeleton, Switch, TextField } from '@mui/material';
import { JotaiAppSelect } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { produce } from 'immer';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { type ChangeEventHandler, type FC, Suspense, useCallback } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { allAppsAtom, customViewsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const nameAtom = getConditionPropertyAtom('name');
const viewIdAtom = getConditionPropertyAtom('viewId');
const sourceLabelAtom = getConditionPropertyAtom('sourceLabel');
const defaultShowOnlyDiscrepanciesAtom = getConditionPropertyAtom('defaultShowOnlyDiscrepancies');
const targetAppIdAtom = getConditionPropertyAtom('targetAppId');
const keyMappingsAtom = getConditionPropertyAtom('keyMappings');
const compareFieldsAtom = getConditionPropertyAtom('compareFields');
const targetDisplayFieldCodesAtom = getConditionPropertyAtom('targetDisplayFieldCodes');
const targetLabelAtom = getConditionPropertyAtom('targetLabel');
const targetQueryAtom = getConditionPropertyAtom('targetQuery');

const ViewIdSelect: FC = () => {
  const customViews = useAtomValue(customViewsAtom);
  const [viewId, setViewId] = useAtom(viewIdAtom);

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setViewId(e.target.value);
  };

  if (customViews.length === 0) {
    return (
      <Alert severity='warning' sx={{ maxWidth: 560 }}>
        {t('config.condition.viewId.empty')}
      </Alert>
    );
  }

  return (
    <TextField
      select
      label={t('config.condition.viewId.label')}
      value={viewId}
      onChange={onChange}
      sx={{ width: 320 }}
    >
      {customViews.map(([name, view]) => (
        <MenuItem key={view.id} value={view.id}>
          {name} (ID: {view.id})
        </MenuItem>
      ))}
    </TextField>
  );
};

const TargetAppSelector: FC = () => {
  const [targetAppId, setTargetAppId] = useAtom(targetAppIdAtom);
  const setKeyMappings = useSetAtom(keyMappingsAtom);
  const setCompareFields = useSetAtom(compareFieldsAtom);
  const setTargetDisplayFieldCodes = useSetAtom(targetDisplayFieldCodesAtom);

  const handleTargetAppChange = useCallback(
    (nextAppId: string) => {
      if (nextAppId === targetAppId) {
        return;
      }
      setTargetAppId(nextAppId);
      setKeyMappings((prev) =>
        produce(prev, (draft) => {
          for (const item of draft) {
            item.targetFieldCode = '';
          }
        })
      );
      setCompareFields((prev) =>
        produce(prev, (draft) => {
          for (const item of draft) {
            item.targetFieldCode = '';
          }
        })
      );
      setTargetDisplayFieldCodes([]);
    },
    [targetAppId, setTargetAppId, setKeyMappings, setCompareFields, setTargetDisplayFieldCodes]
  );

  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <Alert severity='error' sx={{ maxWidth: 560 }}>
          アプリ一覧の取得に失敗しました: {error instanceof Error ? error.message : String(error)}
        </Alert>
      )}
    >
      <JotaiAppSelect
        appsAtom={allAppsAtom}
        appId={targetAppId}
        onChange={handleTargetAppChange}
        label={t('config.condition.targetAppId.label')}
        placeholder={t('config.condition.targetAppId.placeholder')}
        sx={{ width: 420 }}
      />
    </ErrorBoundary>
  );
};

export const BasicAndTargetSection: FC = () => {
  const [name, setName] = useAtom(nameAtom);
  const [sourceLabel, setSourceLabel] = useAtom(sourceLabelAtom);
  const [defaultOnlyDiscrepancies, setDefaultOnlyDiscrepancies] = useAtom(
    defaultShowOnlyDiscrepanciesAtom
  );
  const [targetLabel, setTargetLabel] = useAtom(targetLabelAtom);
  const [targetQuery, setTargetQuery] = useAtom(targetQueryAtom);

  return (
    <>
      <PluginFormSection>
        <PluginFormTitle>{t('config.section.basic.title')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.section.basic.desc')}</PluginFormDescription>
        <div className='flex flex-col gap-4'>
          <TextField
            label={t('config.condition.name.label')}
            placeholder={t('config.condition.name.placeholder')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            sx={{ maxWidth: 420 }}
          />
          <Suspense fallback={<Skeleton variant='rounded' width={320} height={56} />}>
            <ViewIdSelect />
          </Suspense>
          <TextField
            label={t('config.condition.sourceLabel.label')}
            placeholder={t('config.condition.sourceLabel.placeholder')}
            value={sourceLabel}
            onChange={(e) => setSourceLabel(e.target.value)}
            sx={{ maxWidth: 320 }}
          />
          <div>
            <FormControlLabel
              control={
                <Switch
                  checked={defaultOnlyDiscrepancies}
                  onChange={(_, checked) => setDefaultOnlyDiscrepancies(checked)}
                />
              }
              label={t('config.condition.defaultOnlyDiscrepancies.label')}
            />
            <p className='text-xs text-muted-foreground ml-12'>
              {t('config.condition.defaultOnlyDiscrepancies.desc')}
            </p>
          </div>
        </div>
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.section.target.title')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.section.target.desc')}</PluginFormDescription>
        <div className='flex flex-col gap-4'>
          <TargetAppSelector />
          <TextField
            label={t('config.condition.targetLabel.label')}
            placeholder={t('config.condition.targetLabel.placeholder')}
            value={targetLabel}
            onChange={(e) => setTargetLabel(e.target.value)}
            sx={{ maxWidth: 320 }}
          />
          <TextField
            label={t('config.condition.targetQuery.label')}
            placeholder={t('config.condition.targetQuery.placeholder')}
            helperText={t('config.condition.targetQuery.helper')}
            value={targetQuery}
            onChange={(e) => setTargetQuery(e.target.value)}
            sx={{ maxWidth: 560 }}
          />
        </div>
      </PluginFormSection>
    </>
  );
};
