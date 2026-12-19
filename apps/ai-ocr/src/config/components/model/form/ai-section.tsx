import {
  Alert,
  Badge,
  CollapsibleCard,
  FormDescription,
  FormSection,
  IconButton,
  NumberField,
  SelectField,
  Stack,
  TextareaField,
  TextField,
} from '@repo/design-system';
import { atom, useAtom, useAtomValue } from 'jotai';
import { Eye, EyeOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConnectionCheck } from '@/components/connection-check';
import { apiKeyInputAtom, isProxyKeyRegistered, persistedEndpointAtom } from '@/config/states/ai';
import { commonConfigAtom, commonPropertyAtoms } from '@/config/states/plugin';
import { buildProxyEndpoint } from '@/lib/ai/endpoint';
import {
  isKintoneModel,
  KINTONE_AI_VISION_SUPPORTED,
  KINTONE_MODELS,
} from '@/lib/ai/kintone-settings';
import { supportsNativePdf } from '@/lib/ai/provider-factory';
import { PROVIDER_TYPES } from '@/lib/ai/providers';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { createCommonConfig } from '@/lib/plugin';
import type { ProviderType } from '@/schema/plugin-config';

const AI_DEFAULTS = createCommonConfig();

const MIN_IMAGE_EDGE_PX = 512;
const MAX_IMAGE_EDGE_PX = 4096;

function TextSetting(props: {
  name: 'model' | 'baseUrl' | 'azureResourceName' | 'azureDeploymentName' | 'azureApiVersion';
  helperText?: string;
}) {
  const [value, setValue] = useAtom(commonPropertyAtoms[props.name]);
  return (
    <TextField
      label={t(`config.ai.${props.name}`)}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      helperText={props.helperText}
      spellCheck={false}
      autoComplete='off'
      width='lg'
    />
  );
}

function KeyStatus() {
  const common = useAtomValue(commonConfigAtom);
  const registered = useAtomValue(persistedEndpointAtom);
  const apiKey = useAtomValue(apiKeyInputAtom);

  const endpoint = buildProxyEndpoint(common);
  const url = endpoint.ok ? endpoint.endpoint.url : null;
  const keySaved = useMemo(
    () => url !== null && url === registered && isProxyKeyRegistered(url),
    [url, registered]
  );

  if (!endpoint.ok) {
    return <Alert tone='info'>{t(`config.ai.error.${endpoint.reason}`)}</Alert>;
  }

  const status =
    apiKey.trim() !== ''
      ? 'config.ai.key.willSave'
      : keySaved
        ? 'config.ai.key.saved'
        : registered !== '' && registered !== url
          ? 'config.ai.key.reenter'
          : 'config.ai.key.missing';

  return (
    <Alert
      tone={
        status === 'config.ai.key.saved' || status === 'config.ai.key.willSave'
          ? 'success'
          : 'warning'
      }
    >
      <div className='font-medium'>{t(status)}</div>
      <div className='mt-0.5 font-mono text-xs break-all opacity-85'>
        {t('config.ai.endpoint', endpoint.endpoint.url)}
      </div>
    </Alert>
  );
}

function ProviderFields() {
  const [providerType, setProviderType] = useAtom(commonPropertyAtoms.providerType);
  const [kintoneModel, setKintoneModel] = useAtom(commonPropertyAtoms.kintoneModel);
  const [, setKey] = useAtom(apiKeyInputAtom);

  const changeProvider = (next: ProviderType) => {
    if (next === providerType) return;
    setKey('');
    setProviderType(next);
  };

  return (
    <>
      <SelectField
        label={t('config.ai.providerType')}
        value={providerType}
        onChange={(event) => changeProvider(event.target.value as ProviderType)}
        options={PROVIDER_TYPES.map((provider) => ({
          value: provider,
          label:
            provider === 'kintone' && KINTONE_AI_VISION_SUPPORTED
              ? t('config.ai.provider.kintoneReady')
              : t(`config.ai.provider.${provider}`),
        }))}
        width='lg'
      />
      {providerType === 'custom' && (
        <TextSetting name='baseUrl' helperText={t('config.ai.baseUrl.help')} />
      )}
      {providerType === 'kintone' ? (
        KINTONE_AI_VISION_SUPPORTED ? (
          <SelectField
            label={t('config.ai.model')}
            value={isKintoneModel(kintoneModel) ? kintoneModel : ''}
            onChange={(event) => setKintoneModel(event.target.value)}
            error={!isKintoneModel(kintoneModel) ? t('config.ai.error.invalid-model') : undefined}
            width='lg'
          >
            {!isKintoneModel(kintoneModel) && <option value=''>{''}</option>}
            {KINTONE_MODELS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </SelectField>
        ) : (
          <Alert tone='warning'>{t('config.ai.kintoneVisionNotice')}</Alert>
        )
      ) : providerType === 'azure-openai' ? (
        <>
          <TextSetting name='azureResourceName' />
          <TextSetting name='azureDeploymentName' />
          <TextSetting name='azureApiVersion' helperText={t('config.ai.azureApiVersion.help')} />
        </>
      ) : (
        <TextSetting name='model' helperText={t('config.ai.model.help')} />
      )}
    </>
  );
}

function ApiKeyField() {
  const [apiKey, setApiKey] = useAtom(apiKeyInputAtom);
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      type={visible ? 'text' : 'password'}
      label={t('config.ai.apiKey')}
      value={apiKey}
      onChange={(event) => setApiKey(event.target.value)}
      helperText={t('config.ai.apiKey.help')}
      autoComplete='new-password'
      spellCheck={false}
      width='lg'
      endAdornment={
        <IconButton
          size='sm'
          aria-label={t(visible ? 'config.ai.apiKey.hide' : 'config.ai.apiKey.show')}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
        >
          {visible ? (
            <EyeOff className='size-4' strokeWidth={1.75} />
          ) : (
            <Eye className='size-4' strokeWidth={1.75} />
          )}
        </IconButton>
      }
    />
  );
}

function AdvancedFields() {
  const [maxEdge, setMaxEdge] = useAtom(commonPropertyAtoms.maxImageEdgePx);
  const [additional, setAdditional] = useAtom(commonPropertyAtoms.additionalSystemPrompt);

  const customizedCount = [maxEdge !== AI_DEFAULTS.maxImageEdgePx, additional.trim() !== ''].filter(
    Boolean
  ).length;

  return (
    <CollapsibleCard
      defaultExpanded={false}
      title={t('config.ai.advancedTitle')}
      summary={t('config.ai.advancedSummary')}
      badge={
        <Badge tone={customizedCount > 0 ? 'primary' : 'neutral'}>
          {customizedCount > 0
            ? t('config.ai.advancedChanged', String(customizedCount))
            : t('config.ai.advancedDefault')}
        </Badge>
      }
    >
      <Stack gap='md'>
        <NumberField
          label={t('config.ai.maxImageEdgePx')}
          value={maxEdge}
          onValueChange={(value) => setMaxEdge(Math.trunc(value))}
          min={MIN_IMAGE_EDGE_PX}
          max={MAX_IMAGE_EDGE_PX}
          step={128}
          emptyFallback={AI_DEFAULTS.maxImageEdgePx}
          showStepper
          helperText={t('config.ai.maxImageEdgePx.help')}
          width='md'
        />
        <TextareaField
          rows={3}
          label={t('config.ai.additionalSystemPrompt')}
          value={additional}
          onChange={(event) => setAdditional(event.target.value)}
          helperText={t('config.ai.additionalSystemPrompt.help')}
          width='full'
        />
      </Stack>
    </CollapsibleCard>
  );
}

const checkVersionAtom = atom((get) => {
  get(commonConfigAtom);
  get(apiKeyInputAtom);
  return {};
});

function AiCheck() {
  const common = useAtomValue(commonConfigAtom);
  const apiKey = useAtomValue(apiKeyInputAtom);
  const version = useAtomValue(checkVersionAtom);
  const auth = common.providerType === 'kintone' ? { pluginId: PLUGIN_ID } : { apiKey };
  return <ConnectionCheck common={common} auth={auth} version={version} />;
}

export default function AiSection() {
  const providerType = useAtomValue(commonPropertyAtoms.providerType);
  const native = providerType === 'kintone';
  const previous = useAtomValue(persistedEndpointAtom);

  return (
    <FormSection
      title={t('config.common.section.ai')}
      description={t(
        native ? 'config.common.description.aiKintone' : 'config.common.description.ai'
      )}
    >
      <Stack gap='md'>
        <ProviderFields />
        {native ? (
          KINTONE_AI_VISION_SUPPORTED && (
            <>
              {previous && <Alert tone='warning'>{t('config.ai.kintoneSwitch')}</Alert>}
              <AiCheck />
            </>
          )
        ) : (
          <>
            <FormDescription>{t('config.ai.adminNotice')}</FormDescription>
            {!supportsNativePdf(providerType) && (
              <Alert tone='info'>{t('config.ai.pdfNotice')}</Alert>
            )}
            <ApiKeyField />
            <KeyStatus />
            <AiCheck />
          </>
        )}
        <AdvancedFields />
      </Stack>
    </FormSection>
  );
}
