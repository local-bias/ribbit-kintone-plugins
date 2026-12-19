import {
  Alert,
  AppCombobox,
  FormSection,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
  ViewCombobox,
} from '@repo/design-system';
import { produce } from 'immer';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { type FC, Suspense, useCallback, useMemo } from 'react';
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

  const views = useMemo(
    () => customViews.map(([name, view]) => ({ ...view, name })),
    [customViews]
  );

  if (views.length === 0) {
    return (
      <div className='max-w-xl'>
        <Alert tone='warning'>{t('config.condition.viewId.empty')}</Alert>
      </div>
    );
  }

  return (
    <ViewCombobox
      label={t('config.condition.viewId.label')}
      views={views}
      value={viewId}
      onChange={(nextId) => setViewId(nextId)}
      width='md'
    />
  );
};

const TargetAppSelectInner: FC<{ onSelectApp: (appId: string) => void }> = ({ onSelectApp }) => {
  const apps = useAtomValue(allAppsAtom);
  const targetAppId = useAtomValue(targetAppIdAtom);

  return (
    <AppCombobox
      label={t('config.condition.targetAppId.label')}
      placeholder={t('config.condition.targetAppId.placeholder')}
      apps={apps}
      value={targetAppId}
      onChange={(nextAppId) => onSelectApp(nextAppId)}
      width='lg'
    />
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
        <div className='max-w-xl'>
          <Alert tone='destructive'>
            アプリ一覧の取得に失敗しました: {error instanceof Error ? error.message : String(error)}
          </Alert>
        </div>
      )}
    >
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <TargetAppSelectInner onSelectApp={handleTargetAppChange} />
      </Suspense>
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
      <FormSection
        title={t('config.section.basic.title')}
        description={t('config.section.basic.desc')}
      >
        <Stack gap='md'>
          <TextField
            label={t('config.condition.name.label')}
            placeholder={t('config.condition.name.placeholder')}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            width='lg'
          />
          <Suspense fallback={<Skeleton width='md' height='input' />}>
            <ViewIdSelect />
          </Suspense>
          <TextField
            label={t('config.condition.sourceLabel.label')}
            placeholder={t('config.condition.sourceLabel.placeholder')}
            value={sourceLabel}
            onChange={(e) => setSourceLabel(e.currentTarget.value)}
            width='md'
          />
          <SwitchRow
            label={t('config.condition.defaultOnlyDiscrepancies.label')}
            description={t('config.condition.defaultOnlyDiscrepancies.desc')}
            checked={defaultOnlyDiscrepancies}
            onCheckedChange={setDefaultOnlyDiscrepancies}
          />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.section.target.title')}
        description={t('config.section.target.desc')}
      >
        <Stack gap='md'>
          <TargetAppSelector />
          <TextField
            label={t('config.condition.targetLabel.label')}
            placeholder={t('config.condition.targetLabel.placeholder')}
            value={targetLabel}
            onChange={(e) => setTargetLabel(e.currentTarget.value)}
            width='md'
          />
          <TextField
            label={t('config.condition.targetQuery.label')}
            placeholder={t('config.condition.targetQuery.placeholder')}
            helperText={t('config.condition.targetQuery.helper')}
            value={targetQuery}
            onChange={(e) => setTargetQuery(e.currentTarget.value)}
            width='lg'
          />
        </Stack>
      </FormSection>
    </>
  );
};
