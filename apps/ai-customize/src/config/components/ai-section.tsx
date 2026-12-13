import { Alert, FormControlLabel, MenuItem, Switch, TextField } from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { atom, useAtom, useAtomValue } from 'jotai';
import { useMemo } from 'react';
import { ConnectionCheck } from '@/components/connection-check';
import { apiKeyInputAtom, isProxyKeyRegistered, persistedEndpointAtom } from '@/config/states/ai';
import { commonConfigAtom, commonPropertyAtoms } from '@/config/states/plugin';
import { buildProxyEndpoint } from '@/lib/ai/endpoint';
import { isKintoneModel, KINTONE_MAX_TOKENS, KINTONE_MODELS } from '@/lib/ai/kintone-settings';
import { PROVIDER_TYPES } from '@/lib/ai/providers';
import { t } from '@/lib/i18n';
import type { ProviderType } from '@/schema/plugin-config';

const WIDTH = { width: 420, maxWidth: '100%' } as const;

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
      slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off' } }}
      sx={WIDTH}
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
    return <Alert severity='info'>{t(`config.ai.error.${endpoint.reason}`)}</Alert>;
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
      severity={
        status === 'config.ai.key.saved' || status === 'config.ai.key.willSave'
          ? 'success'
          : 'warning'
      }
    >
      <div>{t(status)}</div>
      <small style={{ overflowWrap: 'anywhere' }}>
        {t('config.ai.endpoint', endpoint.endpoint.url)}
      </small>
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
      <TextField
        select
        label={t('config.ai.providerType')}
        value={providerType}
        onChange={(event) => changeProvider(event.target.value as ProviderType)}
        sx={WIDTH}
      >
        {PROVIDER_TYPES.map((provider) => (
          <MenuItem key={provider} value={provider}>
            {t(`config.ai.provider.${provider}`)}
          </MenuItem>
        ))}
      </TextField>
      {providerType === 'custom' && (
        <TextSetting name='baseUrl' helperText={t('config.ai.baseUrl.help')} />
      )}
      {providerType === 'kintone' ? (
        <TextField
          select
          label={t('config.ai.model')}
          value={isKintoneModel(model) ? model : ''}
          onChange={(event) => setModel(event.target.value)}
          sx={WIDTH}
          error={!isKintoneModel(model)}
          helperText={!isKintoneModel(model) ? t('config.ai.error.invalid-model') : undefined}
        >
          {KINTONE_MODELS.map((id) => (
            <MenuItem key={id} value={id}>
              {id}
            </MenuItem>
          ))}
        </TextField>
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
  return (
    <TextField
      type='password'
      label={t('config.ai.apiKey')}
      value={apiKey}
      onChange={(event) => setApiKey(event.target.value)}
      helperText={t('config.ai.apiKey.help')}
      slotProps={{ htmlInput: { autoComplete: 'new-password', spellCheck: false } }}
      sx={WIDTH}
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
    <>
      <FormControlLabel
        control={
          <Switch
            checked={sendsRecordToAi}
            onChange={(_, checked) => setSendsRecordToAi(checked)}
          />
        }
        label={t('config.ai.sendsRecordToAi')}
      />
      <FormControlLabel
        control={
          <Switch
            checked={savesConversation}
            onChange={(_, enabled) => setSavesConversation(enabled)}
          />
        }
        label={t('conversation.enable')}
      />
      {savesConversation && (
        <Alert severity='warning'>{t(field ? 'conversation.help' : 'conversation.unmapped')}</Alert>
      )}
      {sendsRecordToAi && <Alert severity='warning'>{t('config.ai.sendsRecordToAi.help')}</Alert>}
      <TextField
        type='number'
        label={t('config.ai.maxToolSteps')}
        value={maxToolSteps}
        onChange={(event) => {
          const value = Math.trunc(Number(event.target.value));
          if (Number.isFinite(value)) {
            setMaxToolSteps(Math.min(Math.max(value, MIN_TOOL_STEPS), MAX_TOOL_STEPS));
          }
        }}
        slotProps={{ htmlInput: { min: MIN_TOOL_STEPS, max: MAX_TOOL_STEPS } }}
        helperText={t('config.ai.maxToolSteps.help')}
        sx={WIDTH}
      />
      <TextField
        type='number'
        label={t('config.ai.maxOutputTokens')}
        value={Math.min(maxOutputTokens, maxTokens)}
        onChange={(event) => {
          const value = Math.trunc(Number(event.target.value));
          if (Number.isFinite(value)) {
            setMaxOutputTokens(Math.min(Math.max(value, MIN_OUTPUT_TOKENS), maxTokens));
          }
        }}
        slotProps={{ htmlInput: { min: MIN_OUTPUT_TOKENS, max: maxTokens, step: 256 } }}
        helperText={t(native ? 'config.ai.kintoneTokens' : 'config.ai.maxOutputTokens.help')}
        sx={WIDTH}
      />
      {!native && (
        <TextField
          type='number'
          label={t('config.ai.temperature')}
          value={temperature ?? ''}
          onChange={(event) => {
            const raw = event.target.value.trim();
            const value = Number(raw);
            if (raw === '') setTemperature(null);
            else if (Number.isFinite(value)) setTemperature(Math.min(Math.max(value, 0), 2));
          }}
          slotProps={{ htmlInput: { min: 0, max: 2, step: 0.1 } }}
          helperText={t('config.ai.temperature.help')}
          sx={WIDTH}
        />
      )}
      <TextField
        multiline
        minRows={3}
        label={t('config.ai.additionalSystemPrompt')}
        value={additional}
        onChange={(event) => setAdditional(event.target.value)}
        helperText={t('config.ai.additionalSystemPrompt.help')}
        sx={{ width: 640, maxWidth: '100%' }}
      />
    </>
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
    <PluginFormSection>
      <PluginFormTitle>{t('config.ai.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t(native ? 'config.ai.kintoneHelp' : 'config.ai.description')}
      </PluginFormDescription>
      <div className='grid gap-4'>
        <ProviderFields />
        {native ? (
          previous && <Alert severity='warning'>{t('config.ai.kintoneSwitch')}</Alert>
        ) : (
          <>
            <PluginFormDescription>{t('config.ai.adminNotice')}</PluginFormDescription>
            <ApiKeyField />
            <KeyStatus />
            <AiCheck />
          </>
        )}
        <BehaviorFields />
      </div>
    </PluginFormSection>
  );
}
