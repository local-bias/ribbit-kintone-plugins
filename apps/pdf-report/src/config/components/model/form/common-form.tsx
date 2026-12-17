import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Alert,
  AppCombobox,
  Badge,
  Button,
  Dialog,
  FieldCombobox,
  FormSection,
  IconButton,
  Inline,
  LinkButton,
  SelectField,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { type SetStateAction, useAtom, useAtomValue, useSetAtom, type WritableAtom } from 'jotai';
import { ExternalLink, Eye, EyeOff, RefreshCw, Sparkles } from 'lucide-react';
import { type FC, Suspense, useState } from 'react';
import { AiModelField } from '@/config/components/ui/kintone-combobox';
import {
  allAppsAtom,
  templateAppFieldsRefreshCountAtom,
  templateAppFieldsResultAtom,
} from '@/config/states/kintone';
import {
  aiApiKeyInputAtom,
  aiAzureApiVersionAtom,
  aiAzureDeploymentNameAtom,
  aiAzureResourceNameAtom,
  aiBaseUrlAtom,
  aiModelAtom,
  aiProviderTypeAtom,
  aiSendPageImagesAtom,
  customFontUrlAtom,
  fontDefaultPresetAtom,
  hasTemplateAppIdAtom,
  isAiApiKeyRegisteredAtom,
  templateAppIdRawAtom,
  templateBasePdfFieldCodeAtom,
  templateContinuationPdfFieldCodeAtom,
  templateFontFieldCodeAtom,
  templateNameFieldCodeAtom,
  templateSchemaFieldCodeAtom,
} from '@/config/states/plugin';
import {
  createdTemplateAppAtom,
  provisioningTemplateAppAtom,
  provisionTemplateAppAtom,
  provisionTemplateAppErrorAtom,
  selectTemplateAppWithAutoMapAtom,
} from '@/config/states/template-app-actions';
import { GUEST_SPACE_ID, LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { validateCustomFontUrl } from '@/lib/pdf/font-loader';
import { buildTemplateAppSettingsPath } from '@/lib/template-app-schema';
import type { AiProviderType, FontPreset } from '@/schema/plugin-config';

type StringFieldAtom = WritableAtom<string, [SetStateAction<string>], void>;

const SINGLE_LINE_TEXT_FILTER = ['SINGLE_LINE_TEXT'] as const;
const SCHEMA_FIELD_FILTER = ['MULTI_LINE_TEXT', 'FILE'] as const;
const FILE_FIELD_FILTER = ['FILE'] as const;

const TemplateAppFieldCombobox: FC<{
  fieldAtom: StringFieldAtom;
  fields: Record<string, kintoneAPI.FieldProperty>;
  label: string;
  filterTypes: readonly string[];
  groupBy?: 'type';
  helperText: string;
  required?: boolean;
}> = ({ fieldAtom, fields, label, filterTypes, groupBy, helperText, required }) => {
  const [value, setValue] = useAtom(fieldAtom);
  return (
    <FieldCombobox
      label={label}
      fields={fields}
      filterTypes={filterTypes}
      groupBy={groupBy}
      value={value}
      onChange={setValue}
      helperText={helperText}
      required={required}
    />
  );
};

const TemplateAppFieldsSkeleton: FC = () => (
  <div className='grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2'>
    <div className='space-y-1.5'>
      <Skeleton height='sm' width='md' />
      <Skeleton height='input' width='full' />
    </div>
    <div className='space-y-1.5'>
      <Skeleton height='sm' width='md' />
      <Skeleton height='input' width='full' />
    </div>
    <div className='space-y-1.5'>
      <Skeleton height='sm' width='md' />
      <Skeleton height='input' width='full' />
    </div>
    <div className='space-y-1.5'>
      <Skeleton height='sm' width='md' />
      <Skeleton height='input' width='full' />
    </div>
    <div className='space-y-1.5'>
      <Skeleton height='sm' width='md' />
      <Skeleton height='input' width='full' />
    </div>
  </div>
);

const TemplateAppFieldSelectors: FC = () => {
  const { properties: fields, error } = useAtomValue(templateAppFieldsResultAtom);
  const setRefreshCount = useSetAtom(templateAppFieldsRefreshCountAtom);

  return (
    <Stack gap='md'>
      {error && (
        <Alert
          tone='warning'
          action={
            <Button
              variant='outline'
              size='sm'
              startIcon={<RefreshCw className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={() => setRefreshCount((c) => c + 1)}
            >
              再読込
            </Button>
          }
        >
          テンプレート管理アプリのフィールド一覧を取得できませんでした。アプリのアクセス権や通信状態を確認して再読込してください。
        </Alert>
      )}
      <div className='grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2'>
        <TemplateAppFieldCombobox
          fieldAtom={templateNameFieldCodeAtom}
          label='テンプレート名フィールド（必須）'
          fields={fields}
          filterTypes={SINGLE_LINE_TEXT_FILTER}
          helperText='文字列（1行）フィールドを選択してください'
          required
        />

        <TemplateAppFieldCombobox
          fieldAtom={templateSchemaFieldCodeAtom}
          label='テンプレート定義JSONフィールド（必須）'
          fields={fields}
          filterTypes={SCHEMA_FIELD_FILTER}
          groupBy='type'
          helperText='文字列（複数行）または添付ファイルに対応'
          required
        />

        <TemplateAppFieldCombobox
          fieldAtom={templateBasePdfFieldCodeAtom}
          label='ベースPDFフィールド（任意）'
          fields={fields}
          filterTypes={FILE_FIELD_FILTER}
          helperText='未指定時は白紙ベース（A4等）のみ利用'
        />

        <TemplateAppFieldCombobox
          fieldAtom={templateContinuationPdfFieldCodeAtom}
          label='続紙PDFフィールド（任意）'
          fields={fields}
          filterTypes={FILE_FIELD_FILTER}
          helperText='2ページ目以降の下敷き（未指定時は1ページ目を再利用）'
        />

        <TemplateAppFieldCombobox
          fieldAtom={templateFontFieldCodeAtom}
          label='カスタムフォントフィールド（任意）'
          fields={fields}
          filterTypes={FILE_FIELD_FILTER}
          helperText='TTF / OTF ファイルを添付すると既定フォントより優先'
        />
      </div>
    </Stack>
  );
};

const TemplateAppFieldMapping: FC = () => {
  const hasAppId = useAtomValue(hasTemplateAppIdAtom);

  if (!hasAppId) {
    return (
      <Alert tone='info'>
        まずテンプレート管理アプリを選択または自動作成すると、フィールド割り当て欄が表示されます。
      </Alert>
    );
  }

  return (
    <Suspense fallback={<TemplateAppFieldsSkeleton />}>
      <TemplateAppFieldSelectors />
    </Suspense>
  );
};

const CreatedTemplateAppNotice: FC = () => {
  const appId = useAtomValue(templateAppIdRawAtom);
  const created = useAtomValue(createdTemplateAppAtom);
  if (created === null || created.appId !== appId) {
    return null;
  }
  const settingsPath = buildTemplateAppSettingsPath(created.appId, created.spaceId);
  return (
    <Alert
      tone='success'
      action={
        <LinkButton
          variant='outline'
          size='sm'
          href={settingsPath}
          target='_blank'
          rel='noopener noreferrer'
          endIcon={<ExternalLink className='size-3.5' strokeWidth={1.75} />}
        >
          {t('config.common.templateApp.provision.openSettings')}
        </LinkButton>
      }
    >
      {t('config.common.templateApp.provision.createdNotice', created.name, created.appId)}
    </Alert>
  );
};

const CreateTemplateAppDialog: FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [appName, setAppName] = useState(() =>
    t('config.common.templateApp.provision.defaultAppName')
  );
  const busy = useAtomValue(provisioningTemplateAppAtom);
  const provisionError = useAtomValue(provisionTemplateAppErrorAtom);
  const provision = useSetAtom(provisionTemplateAppAtom);

  const trimmed = appName.trim();

  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  const handleCreate = () => {
    if (trimmed === '' || busy) return;
    void provision({ name: trimmed }).then((ok) => {
      if (ok) {
        onClose();
      }
    });
  };

  return (
    <Dialog.Root open={open} onClose={handleClose} size='md' dismissible={!busy}>
      <Dialog.Header closeLabel={t('config.common.templateApp.provision.close')}>
        <Dialog.Title>{t('config.common.templateApp.provision.dialogTitle')}</Dialog.Title>
        <Dialog.Description>
          {t('config.common.templateApp.provision.dialogDescription')}
        </Dialog.Description>
      </Dialog.Header>
      <Dialog.Body>
        <Stack gap='md'>
          <TextField
            label={t('config.common.templateApp.provision.appNameLabel')}
            value={appName}
            onChange={(event) => setAppName(event.target.value)}
            maxLength={64}
            disabled={busy}
            width='full'
          />
          {GUEST_SPACE_ID !== undefined && (
            <Alert tone='info'>{t('config.common.templateApp.provision.dialogGuestNote')}</Alert>
          )}
          {provisionError !== null && <Alert tone='destructive'>{provisionError}</Alert>}
        </Stack>
      </Dialog.Body>
      <Dialog.Footer>
        <Button variant='outline' size='sm' disabled={busy} onClick={handleClose}>
          {t('config.common.templateApp.provision.cancel')}
        </Button>
        <Button
          variant='primary'
          size='sm'
          loading={busy}
          disabled={trimmed === ''}
          onClick={handleCreate}
        >
          {busy
            ? t('config.common.templateApp.provision.creating')
            : t('config.common.templateApp.provision.confirm')}
        </Button>
      </Dialog.Footer>
    </Dialog.Root>
  );
};

const TemplateAppProvisionActions: FC = () => {
  const appId = useAtomValue(templateAppIdRawAtom);
  const creating = useAtomValue(provisioningTemplateAppAtom);
  const provisionError = useAtomValue(provisionTemplateAppErrorAtom);
  const setProvisionError = useSetAtom(provisionTemplateAppErrorAtom);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  return (
    <>
      <Inline gap='sm'>
        <Button
          variant={appId === '' ? 'primary-outline' : 'outline'}
          size='sm'
          loading={creating}
          disabled={creating}
          startIcon={<Sparkles className='size-4' strokeWidth={1.75} />}
          onClick={() => {
            setProvisionError(null);
            setCreateDialogOpen(true);
          }}
        >
          {t(
            creating
              ? 'config.common.templateApp.provision.creating'
              : 'config.common.templateApp.provision.button'
          )}
        </Button>
      </Inline>
      <CreatedTemplateAppNotice />
      {!createDialogOpen && provisionError !== null && (
        <Alert tone='destructive'>{provisionError}</Alert>
      )}
      <CreateTemplateAppDialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} />
    </>
  );
};

const TemplateAppComboboxField: FC = () => {
  const appId = useAtomValue(templateAppIdRawAtom);
  const creating = useAtomValue(provisioningTemplateAppAtom);
  const selectTemplateApp = useSetAtom(selectTemplateAppWithAutoMapAtom);
  const apps = useAtomValue(allAppsAtom);

  return (
    <AppCombobox
      label='テンプレート管理アプリ'
      apps={apps}
      value={appId}
      disabled={creating}
      onChange={(nextAppId) => void selectTemplateApp(nextAppId)}
      helperText='1レコード＝1帳票テンプレートとして管理するアプリを選択します。'
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      width='lg'
    />
  );
};

const TemplateAppSelector: FC = () => (
  <Stack gap='md'>
    <Suspense fallback={<Skeleton height='input' width='lg' />}>
      <TemplateAppComboboxField />
    </Suspense>

    <TemplateAppProvisionActions />

    <TemplateAppFieldMapping />
  </Stack>
);

const DefaultFontPresetSelect: FC = () => {
  const [defaultPreset, setDefaultPreset] = useAtom(fontDefaultPresetAtom);
  return (
    <SelectField
      label='既定の日本語フォント'
      value={defaultPreset}
      onChange={(e) => setDefaultPreset(e.target.value as FontPreset)}
      width='lg'
      options={[
        {
          value: 'noto-sans-jp',
          label: 'ゴシック体（BIZ UDPゴシック / CDN＋キャッシュ）',
        },
        {
          value: 'noto-serif-jp',
          label: '明朝体（BIZ UDP明朝 / CDN＋キャッシュ）',
        },
      ]}
    />
  );
};

const CustomFontUrlInput: FC = () => {
  const [customFontUrl, setCustomFontUrl] = useAtom(customFontUrlAtom);
  const customUrlInvalid =
    customFontUrl.trim() !== '' && validateCustomFontUrl(customFontUrl) === null;

  return (
    <TextField
      label='カスタムフォントURL（任意・https:// のみ）'
      placeholder='https://cdn.example.com/fonts/CustomJP-Regular.ttf'
      value={customFontUrl}
      onChange={(e) => setCustomFontUrl(e.target.value)}
      error={customUrlInvalid ? 'https:// から始まる有効なURLを指定してください' : undefined}
      helperText={
        !customUrlInvalid
          ? '未指定の場合は既定の日本語フォントを使用します（IndexedDB へ 30 日間キャッシュ）。'
          : undefined
      }
      width='lg'
      autoComplete='off'
      spellCheck={false}
    />
  );
};

const FontSettingsSection: FC = () => (
  <FormSection
    title={t('config.common.section.fonts')}
    description={t('config.common.description.fonts')}
  >
    <Stack gap='md'>
      <DefaultFontPresetSelect />
      <CustomFontUrlInput />
    </Stack>
  </FormSection>
);

const AiProviderSelect: FC = () => {
  const [providerType, setProviderType] = useAtom(aiProviderTypeAtom);
  return (
    <SelectField
      label='AIプロバイダー'
      value={providerType}
      onChange={(e) => setProviderType(e.target.value as AiProviderType)}
      width='md'
      options={[
        { value: 'openai', label: 'OpenAI' },
        { value: 'anthropic', label: 'Anthropic (Claude)' },
        { value: 'google', label: 'Google (Gemini)' },
        { value: 'azure-openai', label: 'Azure OpenAI' },
        { value: 'openrouter', label: 'OpenRouter' },
        { value: 'custom', label: 'OpenAI互換（カスタムURL）' },
        { value: 'kintone-ai', label: 'kintone JavaScript AI API（将来対応）' },
      ]}
    />
  );
};

const AiApiKeyStatusBadge: FC = () => {
  const providerType = useAtomValue(aiProviderTypeAtom);
  const isRegistered = useAtomValue(isAiApiKeyRegisteredAtom);

  if (providerType === 'kintone-ai') {
    return null;
  }

  return (
    <Badge tone={isRegistered ? 'success' : 'neutral'}>
      {isRegistered ? 'APIキー登録済み' : 'APIキー未登録'}
    </Badge>
  );
};

const AiAzureResourceNameInput: FC = () => {
  const [value, setValue] = useAtom(aiAzureResourceNameAtom);
  return (
    <TextField
      label='Azure リソース名'
      value={value}
      onChange={(e) => setValue(e.target.value)}
      width='md'
      autoComplete='off'
    />
  );
};

const AiAzureDeploymentNameInput: FC = () => {
  const [value, setValue] = useAtom(aiAzureDeploymentNameAtom);
  return (
    <TextField
      label='デプロイ名'
      value={value}
      onChange={(e) => setValue(e.target.value)}
      width='md'
      autoComplete='off'
    />
  );
};

const AiAzureApiVersionInput: FC = () => {
  const [value, setValue] = useAtom(aiAzureApiVersionAtom);
  return (
    <TextField
      label='APIバージョン（任意・既定 v1）'
      value={value}
      onChange={(e) => setValue(e.target.value)}
      width='sm'
      autoComplete='off'
    />
  );
};

const AiModelInput: FC = () => {
  const providerType = useAtomValue(aiProviderTypeAtom);
  const [model, setModel] = useAtom(aiModelAtom);
  return <AiModelField providerType={providerType} value={model} onChange={setModel} />;
};

const AiBaseUrlInput: FC = () => {
  const [baseUrl, setBaseUrl] = useAtom(aiBaseUrlAtom);
  return (
    <TextField
      label='ベースURL（https:// のみ）'
      placeholder='https://api.example.com/v1'
      value={baseUrl}
      onChange={(e) => setBaseUrl(e.target.value)}
      width='lg'
      autoComplete='off'
      spellCheck={false}
    />
  );
};

const AiApiKeyInput: FC = () => {
  const [apiKeyInput, setApiKeyInput] = useAtom(aiApiKeyInputAtom);
  const isRegistered = useAtomValue(isAiApiKeyRegisteredAtom);
  const [showApiKey, setShowApiKey] = useState(false);

  return (
    <TextField
      type={showApiKey ? 'text' : 'password'}
      label={isRegistered ? 'APIキー（変更時のみ入力）' : 'APIキー'}
      value={apiKeyInput}
      onChange={(e) => setApiKeyInput(e.target.value)}
      autoComplete='new-password'
      width='lg'
      helperText='「設定を保存」クリック時に kintone プラグインプロキシ設定へ安全に登録されます。'
      endAdornment={
        <IconButton
          aria-label={showApiKey ? 'APIキーを隠す' : 'APIキーを表示'}
          onClick={() => setShowApiKey((v) => !v)}
        >
          {showApiKey ? (
            <EyeOff className='h-4 w-4' strokeWidth={1.75} />
          ) : (
            <Eye className='h-4 w-4' strokeWidth={1.75} />
          )}
        </IconButton>
      }
    />
  );
};

const AiSendPageImagesSwitch: FC = () => {
  const [sendPageImages, setSendPageImages] = useAtom(aiSendPageImagesAtom);
  return (
    <SwitchRow
      checked={sendPageImages}
      onCheckedChange={setSendPageImages}
      label='解析時にPDFページ画像（先頭最大2ページ）もAIへ送信する'
      description='Vision対応モデルで罫線や宛名欄の位置を視覚的に高精度推定します（テキスト構造のみ送る場合はOFF）。'
    />
  );
};

const AiProviderDetails: FC = () => {
  const providerType = useAtomValue(aiProviderTypeAtom);

  if (providerType === 'kintone-ai') {
    return (
      <Alert tone='info'>
        将来の kintone JavaScript AI API 向けのプロバイダー枠です。外部 API
        キーの登録は不要で、対応テナントで公式 API
        が利用可能になり次第そのままマッピング補助が動作します。
      </Alert>
    );
  }

  return (
    <Stack gap='md'>
      {providerType === 'azure-openai' ? (
        <Inline gap='md' align='start'>
          <AiAzureResourceNameInput />
          <AiAzureDeploymentNameInput />
          <AiAzureApiVersionInput />
        </Inline>
      ) : (
        <AiModelInput />
      )}

      {providerType === 'custom' && <AiBaseUrlInput />}

      <AiApiKeyInput />
      <AiSendPageImagesSwitch />
    </Stack>
  );
};

const AiSettingsSection: FC = () => (
  <FormSection
    title={t('config.common.section.ai')}
    description={t('config.common.description.ai')}
  >
    <Stack gap='md'>
      <Inline gap='sm' align='center'>
        <AiProviderSelect />
        <AiApiKeyStatusBadge />
      </Inline>

      <AiProviderDetails />
    </Stack>
  </FormSection>
);

export const CommonForm: FC = () => (
  <Stack gap='lg'>
    <FormSection
      title={t('config.common.section.templateApp')}
      description={t('config.common.description.templateApp')}
    >
      <TemplateAppSelector />
    </FormSection>

    <FontSettingsSection />
    <AiSettingsSection />
  </Stack>
);
