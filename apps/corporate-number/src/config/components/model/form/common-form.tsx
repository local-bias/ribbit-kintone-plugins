import {
  Alert,
  Button,
  Checkbox,
  CollapsibleCard,
  FormSection,
  IconButton,
  Inline,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Eye, EyeOff, Network } from 'lucide-react';
import { type ChangeEventHandler, type FC, useState } from 'react';
import {
  clearProxyAuthHeaderAtom,
  commonConfigAtom,
  customProxyAuthHeaderValueAtom,
  getCommonPropertyAtom,
  hasSavedProxyAuthHeader,
  persistedProxyUrlsAtom,
} from '@/config/states/plugin';
import { createConfigTestKetch, readProxyConfig } from '@/lib/browser';
import { t } from '@/lib/i18n';
import {
  type ApiConnectionTestResult,
  DEFAULT_CORPORATE_API_BASE_URL,
  DEFAULT_INVOICE_API_BASE_URL,
  type FetchLike,
  normalizeCustomBaseUrl,
  testNtaApiConnections,
} from '@/lib/nta';

const applicationIdAtom = getCommonPropertyAtom('applicationId');
const useSeparateInvoiceIdAtom = getCommonPropertyAtom('useSeparateInvoiceApplicationId');
const invoiceApplicationIdAtom = getCommonPropertyAtom('invoiceApplicationId');
const enableCorporateApiAtom = getCommonPropertyAtom('enableCorporateApi');
const enableInvoiceApiAtom = getCommonPropertyAtom('enableInvoiceApi');
const enableCacheAtom = getCommonPropertyAtom('enableCache');
const customCorporateUrlAtom = getCommonPropertyAtom('customCorporateApiBaseUrl');
const customInvoiceUrlAtom = getCommonPropertyAtom('customInvoiceApiBaseUrl');
const customProxyHeaderNameAtom = getCommonPropertyAtom('customProxyAuthHeaderName');

const ApplicationIdInputs: FC = () => {
  const [appId, setAppId] = useAtom(applicationIdAtom);
  const [useSeparate, setUseSeparate] = useAtom(useSeparateInvoiceIdAtom);
  const [invoiceAppId, setInvoiceAppId] = useAtom(invoiceApplicationIdAtom);
  const [showId, setShowId] = useState(false);

  const onAppIdChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setAppId(e.target.value);
  };
  const onInvoiceAppIdChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setInvoiceAppId(e.target.value);
  };

  return (
    <div className='max-w-xl'>
      <Stack gap='md'>
        <TextField
          label={t('config.common.applicationId.label')}
          placeholder={t('config.common.applicationId.placeholder')}
          type={showId ? 'text' : 'password'}
          value={appId}
          onChange={onAppIdChange}
          width='full'
          endAdornment={
            <IconButton
              size='sm'
              aria-label={showId ? 'アプリケーションIDを隠す' : 'アプリケーションIDを表示'}
              onClick={() => setShowId((prev) => !prev)}
            >
              {showId ? (
                <EyeOff className='size-4' aria-hidden='true' />
              ) : (
                <Eye className='size-4' aria-hidden='true' />
              )}
            </IconButton>
          }
        />

        <SwitchRow
          checked={useSeparate}
          onCheckedChange={setUseSeparate}
          label={t('config.common.useSeparateInvoiceId.label')}
        />

        {useSeparate && (
          <TextField
            label={t('config.common.invoiceApplicationId.label')}
            placeholder={t('config.common.applicationId.placeholder')}
            type={showId ? 'text' : 'password'}
            value={invoiceAppId}
            onChange={onInvoiceAppIdChange}
            width='full'
          />
        )}
      </Stack>
    </div>
  );
};

const ApiFeatureSwitches: FC = () => {
  const [enableCorporateApi, setEnableCorporateApi] = useAtom(enableCorporateApiAtom);
  const [enableInvoiceApi, setEnableInvoiceApi] = useAtom(enableInvoiceApiAtom);
  const [enableCache, setEnableCache] = useAtom(enableCacheAtom);

  return (
    <Stack gap='xs'>
      <SwitchRow
        checked={enableCorporateApi}
        onCheckedChange={setEnableCorporateApi}
        label={t('config.common.enableCorporateApi.label')}
      />
      <SwitchRow
        checked={enableInvoiceApi}
        onCheckedChange={setEnableInvoiceApi}
        label={t('config.common.enableInvoiceApi.label')}
      />
      <SwitchRow
        checked={enableCache}
        onCheckedChange={setEnableCache}
        label={t('config.common.enableCache.label')}
      />
    </Stack>
  );
};

const ConnectionTester: FC = () => {
  const common = useAtomValue(commonConfigAtom);
  const pendingHeaderValue = useAtomValue(customProxyAuthHeaderValueAtom);
  const shouldClearHeader = useAtomValue(clearProxyAuthHeaderAtom);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<ApiConnectionTestResult | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleTest = async () => {
    setTesting(true);
    setResult(null);
    setValidationError(null);
    try {
      // 事前にカスタム URL の妥当性を検証
      const normalizedCorpUrl = normalizeCustomBaseUrl(common.customCorporateApiBaseUrl);
      const normalizedInvUrl = normalizeCustomBaseUrl(common.customInvoiceApiBaseUrl);

      // 設定画面でも動作する kintone.proxy 経由クライアント（debug: false で秘匿ヘッダー非出力）
      const testKetch = createConfigTestKetch();
      const headerName = common.customProxyAuthHeaderName.trim();
      const headerValue = pendingHeaderValue.trim();

      const fetcher: FetchLike = async (url, init) => {
        const headers: Record<string, string> = { ...(init?.headers ?? {}) };
        const matchedCustomBase = [normalizedCorpUrl, normalizedInvUrl].find(
          (base) => base && url.startsWith(base)
        );
        if (matchedCustomBase && !shouldClearHeader) {
          if (headerName && headerValue) {
            headers[headerName] = headerValue;
          } else {
            // 入力欄が空なら保存済みプロキシ設定のヘッダーを補完してテストする
            const saved = readProxyConfig(matchedCustomBase, 'GET');
            if (saved?.headers) {
              Object.assign(headers, saved.headers);
            }
          }
        }
        const res = await testKetch(url, { method: init?.method ?? 'GET', headers });
        return {
          ok: res.ok,
          status: res.status,
          text: () => res.text(),
        };
      };

      const testResult = await testNtaApiConnections({ common, fetcher });
      setResult(testResult);
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : String(error));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className='max-w-2xl'>
      <Stack gap='sm'>
        <Inline gap='sm' align='center'>
          <Button
            variant='outline'
            loading={testing}
            startIcon={<Network className='size-4' aria-hidden='true' />}
            onClick={handleTest}
          >
            {testing
              ? t('config.common.connectionTest.running')
              : t('config.common.connectionTest.button')}
          </Button>
          <span className='text-xs text-fg-muted'>{t('config.common.connectionTest.note')}</span>
        </Inline>

        {validationError && <Alert tone='destructive'>{validationError}</Alert>}

        {result && (
          <Stack gap='xs'>
            {result.corporate.tested && (
              <Alert tone={result.corporate.ok ? 'success' : 'destructive'}>
                <strong>法人番号 Web-API:</strong> {result.corporate.message}
              </Alert>
            )}
            {result.invoice.tested && (
              <Alert tone={result.invoice.ok ? 'success' : 'destructive'}>
                <strong>インボイス Web-API:</strong> {result.invoice.message}
              </Alert>
            )}
            {!result.corporate.tested && !result.invoice.tested && (
              <Alert tone='warning'>
                法人番号 Web-API とインボイス Web-API の両方が無効になっています。少なくとも 1
                つを有効にしてください。
              </Alert>
            )}
          </Stack>
        )}
      </Stack>
    </div>
  );
};

const AdvancedProxySection: FC = () => {
  const persistedUrls = useAtomValue(persistedProxyUrlsAtom);
  const [corpUrl, setCorpUrl] = useAtom(customCorporateUrlAtom);
  const [invUrl, setInvUrl] = useAtom(customInvoiceUrlAtom);
  const [headerName, setHeaderName] = useAtom(customProxyHeaderNameAtom);
  const [headerValue, setHeaderValue] = useAtom(customProxyAuthHeaderValueAtom);
  const [clearHeader, setClearHeader] = useAtom(clearProxyAuthHeaderAtom);
  const alreadySaved = hasSavedProxyAuthHeader(persistedUrls);

  return (
    <div className='max-w-2xl'>
      <CollapsibleCard title={t('config.common.advanced.title')}>
        <Stack gap='md'>
          <p className='m-0 text-xs leading-[1.6] text-fg-muted'>
            {t('config.common.advanced.description')}
          </p>
          <TextField
            label={t('config.common.customCorporateUrl.label')}
            placeholder={DEFAULT_CORPORATE_API_BASE_URL}
            value={corpUrl}
            onChange={(e) => setCorpUrl(e.target.value)}
            size='sm'
          />
          <TextField
            label={t('config.common.customInvoiceUrl.label')}
            placeholder={DEFAULT_INVOICE_API_BASE_URL}
            value={invUrl}
            onChange={(e) => setInvUrl(e.target.value)}
            size='sm'
          />
          <TextField
            label={t('config.common.customProxyHeaderName.label')}
            placeholder='Authorization'
            value={headerName}
            onChange={(e) => setHeaderName(e.target.value)}
            size='sm'
          />
          <TextField
            label={t('config.common.customProxyHeaderValue.label')}
            type='password'
            value={headerValue}
            disabled={clearHeader}
            onChange={(e) => setHeaderValue(e.target.value)}
            helperText={
              alreadySaved ? t('config.common.customProxyHeaderValue.savedHint') : undefined
            }
            size='sm'
          />
          {alreadySaved && (
            <Checkbox
              checked={clearHeader}
              onCheckedChange={(checked) => {
                setClearHeader(checked);
                if (checked) {
                  setHeaderValue('');
                }
              }}
              label='保存済みのカスタムプロキシ認証ヘッダーを削除する'
            />
          )}
        </Stack>
      </CollapsibleCard>
    </div>
  );
};

export const CommonForm: FC = () => (
  <Stack gap='lg'>
    <FormSection
      title={t('config.common.section.api')}
      description={t('config.common.description.api')}
    >
      <ApplicationIdInputs />
      <ApiFeatureSwitches />
      <ConnectionTester />
      <div className='max-w-2xl'>
        <Alert tone='info'>{t('config.common.securityNotice')}</Alert>
      </div>
    </FormSection>

    <AdvancedProxySection />

    <p className='m-0 max-w-2xl px-1 text-xs leading-[1.6] text-fg-muted'>
      {t('config.common.credit')}
    </p>
  </Stack>
);
