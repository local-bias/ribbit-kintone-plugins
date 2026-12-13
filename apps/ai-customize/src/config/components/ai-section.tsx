import {
  Alert,
  FormDescription,
  FormSection,
  IconButton,
  NumberField,
  SelectField,
  Stack,
  SwitchRow,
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
import { isKintoneModel, KINTONE_MAX_TOKENS, KINTONE_MODELS } from '@/lib/ai/kintone-settings';
import { PROVIDER_TYPES } from '@/lib/ai/providers';
import { t } from '@/lib/i18n';
import type { ProviderType } from '@/schema/plugin-config';

const MIN_OUTPUT_TOKENS = 256;
const MAX_OUTPUT_TOKENS = 65_536;
const MIN_TOOL_STEPS = 1;
const MAX_TOOL_STEPS = 20;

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

/** 送信先とAPIキーの登録状況。キーの値は表示しない(登録の有無だけ) */
function KeyStatus() {
  const common = useAtomValue(commonConfigAtom);
  // 画面上の設定ではなく、kintoneに保存済みの送信先で判定する(インポートで書き換わらない)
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
  const [model, setModel] = useAtom(commonPropertyAtoms.kintoneModel);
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
          label: t(`config.ai.provider.${provider}`),
        }))}
        width='lg'
      />
      {providerType === 'custom' && (
        <TextSetting name='baseUrl' helperText={t('config.ai.baseUrl.help')} />
      )}
      {providerType === 'kintone' ? (
        <SelectField
          label={t('config.ai.model')}
          value={isKintoneModel(model) ? model : ''}
          onChange={(event) => setModel(event.target.value)}
          error={!isKintoneModel(model) ? t('config.ai.error.invalid-model') : undefined}
          width='lg'
        >
          {!isKintoneModel(model) && <option value=''>{''}</option>}
          {KINTONE_MODELS.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </SelectField>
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

function BehaviorFields() {
  const native = useAtomValue(commonPropertyAtoms.providerType) === 'kintone';
  const maxTokens = native ? KINTONE_MAX_TOKENS : MAX_OUTPUT_TOKENS;
  const [savesConversation, setSavesConversation] = useAtom(commonPropertyAtoms.savesConversation);
  const field = useAtomValue(commonPropertyAtoms.conversationFieldCode);
  const [sendsRecordToAi, setSendsRecordToAi] = useAtom(commonPropertyAtoms.sendsRecordToAi);
  const [maxToolSteps, setMaxToolSteps] = useAtom(commonPropertyAtoms.maxToolSteps);
  const [additional, setAdditional] = useAtom(commonPropertyAtoms.additionalSystemPrompt);
  const [maxOutputTokens, setMaxOutputTokens] = useAtom(commonPropertyAtoms.maxOutputTokens);
  const [temperature, setTemperature] = useAtom(commonPropertyAtoms.temperature);
  return (
    <Stack gap='md'>
      <SwitchRow
        checked={sendsRecordToAi}
        onCheckedChange={setSendsRecordToAi}
        label={t('config.ai.sendsRecordToAi')}
      />
      {sendsRecordToAi && <Alert tone='warning'>{t('config.ai.sendsRecordToAi.help')}</Alert>}
      <SwitchRow
        checked={savesConversation}
        onCheckedChange={setSavesConversation}
        label={t('conversation.enable')}
      />
      {savesConversation && (
        <Alert tone='warning'>{t(field ? 'conversation.help' : 'conversation.unmapped')}</Alert>
      )}
      <div className='flex flex-wrap items-start gap-4'>
        <NumberField
          label={t('config.ai.maxToolSteps')}
          value={maxToolSteps}
          onValueChange={(value) => setMaxToolSteps(Math.trunc(value))}
          min={MIN_TOOL_STEPS}
          max={MAX_TOOL_STEPS}
          step={1}
          emptyFallback={MIN_TOOL_STEPS}
          showStepper
          helperText={t('config.ai.maxToolSteps.help')}
          width='md'
        />
        <NumberField
          label={t('config.ai.maxOutputTokens')}
          value={Math.min(maxOutputTokens, maxTokens)}
          onValueChange={(value) => setMaxOutputTokens(Math.trunc(value))}
          min={MIN_OUTPUT_TOKENS}
          max={maxTokens}
          step={256}
          emptyFallback={MIN_OUTPUT_TOKENS}
          showStepper
          helperText={t(native ? 'config.ai.kintoneTokens' : 'config.ai.maxOutputTokens.help')}
          width='md'
        />
        {!native && (
          <TextField
            type='number'
            inputMode='decimal'
            tabularNums
            min={0}
            max={2}
            step={0.1}
            label={t('config.ai.temperature')}
            value={temperature ?? ''}
            onChange={(event) => {
              const raw = event.target.value.trim();
              const value = Number(raw);
              if (raw === '') setTemperature(null);
              else if (Number.isFinite(value)) setTemperature(Math.min(Math.max(value, 0), 2));
            }}
            helperText={t('config.ai.temperature.help')}
            width='md'
          />
        )}
      </div>
      <TextareaField
        rows={3}
        label={t('config.ai.additionalSystemPrompt')}
        value={additional}
        onChange={(event) => setAdditional(event.target.value)}
        helperText={t('config.ai.additionalSystemPrompt.help')}
        width='full'
      />
    </Stack>
  );
}

// 結果の表示にキーを保持せず、設定か入力値が変わったら前回の結果を隠す。
const checkVersionAtom = atom((get) => {
  get(commonConfigAtom);
  get(apiKeyInputAtom);
  return {};
});

function AiCheck() {
  const common = useAtomValue(commonConfigAtom);
  const apiKey = useAtomValue(apiKeyInputAtom);
  const version = useAtomValue(checkVersionAtom);
  return <ConnectionCheck common={common} auth={{ apiKey }} version={version} />;
}

/**
 * kintone AIと外部AIの設定
 *
 * APIキーはプラグインのproxy設定へ保存し、通常の設定には書かない。送信先が変わったら入力し直す。
 * チャットを使える人は、許可リストを設定するまでアプリ管理者だけ
 *
 * @see docs/03-plugin-config.md 2-4章、docs/07b-ai-providers.md 5章
 */
export default function AiSection() {
  const native = useAtomValue(commonPropertyAtoms.providerType) === 'kintone';
  const previous = useAtomValue(persistedEndpointAtom);
  return (
    <FormSection
      title={t('config.ai.title')}
      description={t(native ? 'config.ai.kintoneHelp' : 'config.ai.description')}
    >
      <Stack gap='md'>
        <ProviderFields />
        {native ? (
          previous && <Alert tone='warning'>{t('config.ai.kintoneSwitch')}</Alert>
        ) : (
          <>
            <FormDescription>{t('config.ai.adminNotice')}</FormDescription>
            <ApiKeyField />
            <KeyStatus />
            <AiCheck />
          </>
        )}
        <BehaviorFields />
      </Stack>
    </FormSection>
  );
}
