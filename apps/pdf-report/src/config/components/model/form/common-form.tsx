import {
  Alert,
  AppCombobox,
  Badge,
  FieldCombobox,
  FormSection,
  IconButton,
  Inline,
  SelectField,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Eye, EyeOff } from 'lucide-react';
import { type FC, Suspense, useState } from 'react';
import { AiModelCombobox } from '@/config/components/ui/kintone-combobox';
import { allAppsAtom, templateAppFieldsAtom } from '@/config/states/kintone';
import { aiApiKeyInputAtom, getCommonPropertyAtom } from '@/config/states/plugin';
import { buildProxyEndpoint } from '@/lib/ai/endpoint';
import { t } from '@/lib/i18n';
import { validateCustomFontUrl } from '@/lib/pdf/font-loader';
import type { AiProviderType, FontPreset } from '@/schema/plugin-config';

const templateAppAtom = getCommonPropertyAtom('templateApp');
const fontsAtom = getCommonPropertyAtom('fonts');
const aiAtom = getCommonPropertyAtom('ai');

const TemplateAppFieldSelectors: FC = () => {
  const [templateApp, setTemplateApp] = useAtom(templateAppAtom);
  const fields = useAtomValue(templateAppFieldsAtom);

  if (!templateApp.appId) {
    return (
      <Alert tone='info'>
        まずテンプレート管理アプリを選択すると、フィールド割り当て欄が表示されます。
      </Alert>
    );
  }

  return (
    <div className='grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2'>
      <FieldCombobox
        label='テンプレート名フィールド（必須）'
        fields={fields}
        filterTypes={['SINGLE_LINE_TEXT']}
        value={templateApp.nameFieldCode}
        onChange={(code) => setTemplateApp({ ...templateApp, nameFieldCode: code })}
        helperText='文字列（1行）フィールドを選択してください'
        required
      />

      <FieldCombobox
        label='テンプレート定義JSONフィールド（必須）'
        fields={fields}
        filterTypes={['MULTI_LINE_TEXT', 'FILE']}
        groupBy='type'
        value={templateApp.schemaFieldCode}
        onChange={(code) => setTemplateApp({ ...templateApp, schemaFieldCode: code })}
        helperText='文字列（複数行）または添付ファイルに対応'
        required
      />

      <FieldCombobox
        label='ベースPDFフィールド（任意）'
        fields={fields}
        filterTypes={['FILE']}
        value={templateApp.basePdfFieldCode}
        onChange={(code) => setTemplateApp({ ...templateApp, basePdfFieldCode: code })}
        helperText='未指定時は白紙ベース（A4等）のみ利用'
      />

      <FieldCombobox
        label='続紙PDFフィールド（任意）'
        fields={fields}
        filterTypes={['FILE']}
        value={templateApp.continuationPdfFieldCode}
        onChange={(code) => setTemplateApp({ ...templateApp, continuationPdfFieldCode: code })}
        helperText='2ページ目以降の下敷き（未指定時は1ページ目を再利用）'
      />

      <FieldCombobox
        label='カスタムフォントフィールド（任意）'
        fields={fields}
        filterTypes={['FILE']}
        value={templateApp.fontFieldCode}
        onChange={(code) => setTemplateApp({ ...templateApp, fontFieldCode: code })}
        helperText='TTF / OTF ファイルを添付すると既定フォントより優先'
      />
    </div>
  );
};

const TemplateAppSelector: FC = () => {
  const [templateApp, setTemplateApp] = useAtom(templateAppAtom);
  const apps = useAtomValue(allAppsAtom);

  return (
    <Stack gap='md'>
      <AppCombobox
        label='テンプレート管理アプリ'
        apps={apps}
        value={templateApp.appId}
        onChange={(appId) => {
          if (appId === templateApp.appId) return;
          setTemplateApp({
            appId,
            nameFieldCode: '',
            basePdfFieldCode: '',
            continuationPdfFieldCode: '',
            schemaFieldCode: '',
            fontFieldCode: '',
          });
        }}
        helperText='1レコード＝1帳票テンプレートとして管理するアプリを選択します。'
        width='lg'
      />

      <Suspense
        fallback={
          <div className='grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2'>
            <Skeleton height='input' width='full' />
            <Skeleton height='input' width='full' />
            <Skeleton height='input' width='full' />
            <Skeleton height='input' width='full' />
          </div>
        }
      >
        <TemplateAppFieldSelectors />
      </Suspense>
    </Stack>
  );
};

const FontSettingsSection: FC = () => {
  const [fonts, setFonts] = useAtom(fontsAtom);
  const customUrlInvalid =
    fonts.customFontUrl.trim() !== '' && validateCustomFontUrl(fonts.customFontUrl) === null;

  return (
    <FormSection
      title={t('config.common.section.fonts')}
      description={t('config.common.description.fonts')}
    >
      <Stack gap='md'>
        <SelectField
          label='既定の日本語フォント'
          value={fonts.defaultPreset}
          onChange={(e) => setFonts({ ...fonts, defaultPreset: e.target.value as FontPreset })}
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

        <TextField
          label='カスタムフォントURL（任意・https:// のみ）'
          placeholder='https://cdn.example.com/fonts/CustomJP-Regular.ttf'
          value={fonts.customFontUrl}
          onChange={(e) => setFonts({ ...fonts, customFontUrl: e.target.value })}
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
      </Stack>
    </FormSection>
  );
};

const AiSettingsSection: FC = () => {
  const [ai, setAi] = useAtom(aiAtom);
  const [apiKeyInput, setApiKeyInput] = useAtom(aiApiKeyInputAtom);
  const [showApiKey, setShowApiKey] = useState(false);

  const isKintoneAi = ai.providerType === 'kintone-ai';
  const currentEndpoint = buildProxyEndpoint(ai);
  const isRegistered =
    currentEndpoint.ok &&
    ai.registeredProxyEndpoint !== '' &&
    ai.registeredProxyEndpoint === currentEndpoint.endpoint.url;

  return (
    <FormSection
      title={t('config.common.section.ai')}
      description={t('config.common.description.ai')}
    >
      <Stack gap='md'>
        <Inline gap='sm' align='center'>
          <SelectField
            label='AIプロバイダー'
            value={ai.providerType}
            onChange={(e) => setAi({ ...ai, providerType: e.target.value as AiProviderType })}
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

          {!isKintoneAi && (
            <Badge tone={isRegistered ? 'success' : 'neutral'}>
              {isRegistered ? 'APIキー登録済み' : 'APIキー未登録'}
            </Badge>
          )}
        </Inline>

        {isKintoneAi ? (
          <Alert tone='info'>
            将来の kintone JavaScript AI API 向けのプロバイダー枠です。外部 API
            キーの登録は不要で、対応テナントで公式 API
            が利用可能になり次第そのままマッピング補助が動作します。
          </Alert>
        ) : (
          <Stack gap='md'>
            {ai.providerType === 'azure-openai' ? (
              <Inline gap='md' align='start'>
                <TextField
                  label='Azure リソース名'
                  value={ai.azureResourceName}
                  onChange={(e) => setAi({ ...ai, azureResourceName: e.target.value })}
                  width='md'
                  autoComplete='off'
                />
                <TextField
                  label='デプロイ名'
                  value={ai.azureDeploymentName}
                  onChange={(e) => setAi({ ...ai, azureDeploymentName: e.target.value })}
                  width='md'
                  autoComplete='off'
                />
                <TextField
                  label='APIバージョン（任意・既定 v1）'
                  value={ai.azureApiVersion}
                  onChange={(e) => setAi({ ...ai, azureApiVersion: e.target.value })}
                  width='sm'
                  autoComplete='off'
                />
              </Inline>
            ) : (
              <AiModelCombobox
                providerType={ai.providerType}
                value={ai.model}
                onChange={(model) => setAi({ ...ai, model })}
              />
            )}

            {ai.providerType === 'custom' && (
              <TextField
                label='ベースURL（https:// のみ）'
                placeholder='https://api.example.com/v1'
                value={ai.baseUrl}
                onChange={(e) => setAi({ ...ai, baseUrl: e.target.value })}
                width='lg'
                autoComplete='off'
                spellCheck={false}
              />
            )}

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

            <SwitchRow
              checked={ai.sendPageImages}
              onCheckedChange={(checked) => setAi({ ...ai, sendPageImages: checked })}
              label='解析時にPDFページ画像（先頭最大2ページ）もAIへ送信する'
              description='Vision対応モデルで罫線や宛名欄の位置を視覚的に高精度推定します（テキスト構造のみ送る場合はOFF）。'
            />
          </Stack>
        )}
      </Stack>
    </FormSection>
  );
};

export const CommonForm: FC = () => (
  <Stack gap='lg'>
    <FormSection
      title={t('config.common.section.templateApp')}
      description={t('config.common.description.templateApp')}
    >
      <Suspense fallback={<Skeleton height='input' width='lg' />}>
        <TemplateAppSelector />
      </Suspense>
    </FormSection>

    <FontSettingsSection />
    <AiSettingsSection />
  </Stack>
);
