import { ErrorBoundary } from '@repo/ui';
import type { PropsWithChildren } from 'react';
import config from '@/../plugin.config.mjs';
import { getKintoneErrorMessage } from '../error';
import { t } from '../i18n';
import { URL_INQUIRY } from '../statics';

export function PluginErrorBoundary({ children }: PropsWithChildren) {
  return (
    <ErrorBoundary
      config={config}
      inquiryUrl={URL_INQUIRY}
      getErrorMessage={(error) =>
        error instanceof Error ? error.message : getKintoneErrorMessage(error)
      }
      labels={{
        retrying: t('common.loading.retry'),
        occurred: t('common.error.occurred'),
        unknownError: t('common.error.unknownError'),
        hints: t('common.error.hints'),
        retryTitle: t('common.error.retry.title'),
        retryDescription: t('common.error.retry.description'),
        retryButton: t('common.error.retry.button'),
        latestVersionTitle: t('common.error.latestVersion.title'),
        latestVersionDescription1: t('common.error.latestVersion.description1'),
        latestVersionDescription2: t('common.error.latestVersion.description2'),
        latestVersionButton: t('common.error.latestVersion.button'),
        updateSettingsTitle: t('common.error.updateSettings.title'),
        updateSettingsDescription: t('common.error.updateSettings.description'),
        updateSettingsSteps: [
          t('common.error.updateSettings.steps.1'),
          t('common.error.updateSettings.steps.2'),
          t('common.error.updateSettings.steps.3'),
          t('common.error.updateSettings.steps.4'),
          t('common.error.updateSettings.steps.5'),
          t('common.error.updateSettings.steps.6'),
          t('common.error.updateSettings.steps.7'),
          t('common.error.updateSettings.steps.8'),
          t('common.error.updateSettings.steps.9'),
        ],
        inquiryTitle: t('common.error.inquiry.title'),
        inquiryDescription: t('common.error.inquiry.description'),
        inquiryButton: t('common.error.inquiry.button'),
        pluginId: t('common.error.pluginId'),
        pluginName: t('common.error.pluginName'),
        version: t('common.error.version'),
        errorMessage: t('common.error.errorMessage'),
        errorStack: t('common.error.errorStack'),
        errorDetails: t('common.error.errorDetails'),
      }}
    >
      {children}
    </ErrorBoundary>
  );
}
