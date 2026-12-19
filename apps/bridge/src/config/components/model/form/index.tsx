import {
  Alert,
  FormDescription,
  FormSection,
  QueryBuilder,
  Skeleton,
  Stack,
  Switch,
  Tabs,
  Tooltip,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { bridgeEdition } from '#edition';
import { bindableAppFieldsAtom, dstAppFieldsState } from '@/config/states/kintone';
import {
  deleteRelatedRecordsAtom,
  dstQueryAtom,
  isConditionIdUnselectedAtom,
  srcQueryAtom,
} from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import CommonSettings from './common';
import DeleteButton from './condition-delete-button';
import FormBindings from './form-bindings';
import FormCreateIfNotExists from './form-create-if-not-exists';
import FormDstApp from './form-dst-app';
import FormKeyFieldCode from './form-key-field-code';
import FormSrcConditions from './form-src-conditions';
import FormTriggerEvents from './form-trigger-events';

function SrcQueryBuilderInner() {
  const [query, setQuery] = useAtom(srcQueryAtom);
  const fields = useAtomValue(bindableAppFieldsAtom);
  return <QueryBuilder value={query} onChange={setQuery} fields={fields} locale={LANGUAGE} />;
}

function DstQueryBuilderInner() {
  const [query, setQuery] = useAtom(dstQueryAtom);
  const fields = useAtomValue(dstAppFieldsState);
  return <QueryBuilder value={query} onChange={setQuery} fields={fields} locale={LANGUAGE} />;
}

const SrcConditionSection: FC = () => {
  const [tab, setTab] = useState<'modern' | 'legacy'>('modern');

  return (
    <FormSection
      title={t('config.condition.srcQuery.title')}
      description={t('config.condition.srcConditions.priorityDescription')}
    >
      <Stack gap='sm'>
        <Tabs
          value={tab}
          onValueChange={setTab}
          items={[
            { value: 'modern', label: t('config.condition.srcConditions.tab.modern') },
            { value: 'legacy', label: t('config.condition.srcConditions.tab.legacy') },
          ]}
        />
        {tab === 'modern' && (
          <Stack gap='sm'>
            <FormDescription>
              {t('config.condition.srcConditions.modernDescription')}
            </FormDescription>
            <FormSrcConditions />
          </Stack>
        )}
        {tab === 'legacy' && (
          <Stack gap='sm'>
            <FormDescription>
              {t('config.condition.srcConditions.legacyDescription')}
            </FormDescription>
            <ErrorBoundary
              FallbackComponent={({ error }) => (
                <Alert tone='destructive'>
                  {error instanceof Error ? error.message : String(error)}
                </Alert>
              )}
            >
              <Suspense fallback={<Skeleton width='full' height='input' />}>
                <SrcQueryBuilderInner />
              </Suspense>
            </ErrorBoundary>
          </Stack>
        )}
      </Stack>
    </FormSection>
  );
};

const Component: FC = () => {
  const [deleteRelatedRecords, setDeleteRelatedRecords] = useAtom(deleteRelatedRecordsAtom);

  return (
    <Stack gap='lg'>
      <FormTriggerEvents />
      <FormSection
        title={t('config.condition.dstAppId.title')}
        description={t('config.condition.dstAppId.description')}
      >
        <FormDstApp />
      </FormSection>
      <FormSection
        title={t('config.condition.keyFieldCode.title')}
        description={
          <>
            <span className='block'>{t('config.condition.keyFieldCode.description1')}</span>
            <span className='block text-destructive-fg-soft'>
              {t('config.condition.keyFieldCode.description2')}
            </span>
          </>
        }
      >
        <Stack gap='sm'>
          <FormKeyFieldCode />
          <FormCreateIfNotExists />
          <div>
            {bridgeEdition.features.deleteRelatedRecords ? (
              <Switch
                label={t('config.condition.deleteRelatedRecords.label')}
                checked={deleteRelatedRecords}
                onCheckedChange={setDeleteRelatedRecords}
              />
            ) : (
              <Tooltip content={t('common.config.plusOnly')}>
                <span className='inline-flex'>
                  <Switch
                    label={t('config.condition.deleteRelatedRecords.label')}
                    checked={false}
                    onCheckedChange={() => undefined}
                    disabled
                  />
                </span>
              </Tooltip>
            )}
          </div>
        </Stack>
      </FormSection>
      {!deleteRelatedRecords && (
        <FormSection
          title={t('config.condition.bindings.title')}
          description={t('config.condition.bindings.description')}
        >
          <FormBindings />
        </FormSection>
      )}
      <SrcConditionSection />
      <FormSection
        title={t('config.condition.dstQuery.title')}
        description={t('config.condition.dstQuery.builderDescription')}
      >
        <ErrorBoundary
          FallbackComponent={({ error }) => (
            <Alert tone='destructive'>
              {error instanceof Error ? error.message : String(error)}
            </Alert>
          )}
        >
          <Suspense fallback={<Skeleton width='full' height='input' />}>
            <DstQueryBuilderInner />
          </Suspense>
        </ErrorBoundary>
      </FormSection>
      <DeleteButton />
    </Stack>
  );
};

const Container: FC = () => {
  const commonSettingsShown = useAtomValue(isConditionIdUnselectedAtom);
  return commonSettingsShown ? <CommonSettings /> : <Component />;
};

export default Container;
