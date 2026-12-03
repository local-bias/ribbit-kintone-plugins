import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import NetworkCheckIcon from '@mui/icons-material/NetworkCheck';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material';
import { JotaiSwitch } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtom, useAtomValue } from 'jotai';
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
  const useSeparate = useAtomValue(useSeparateInvoiceIdAtom);
  const [invoiceAppId, setInvoiceAppId] = useAtom(invoiceApplicationIdAtom);
  const [showId, setShowId] = useState(false);

  const onAppIdChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setAppId(e.target.value);
  };
  const onInvoiceAppIdChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setInvoiceAppId(e.target.value);
  };

  return (
    <div className='flex flex-col gap-4 max-w-xl'>
      <TextField
        label={t('config.common.applicationId.label')}
        placeholder={t('config.common.applicationId.placeholder')}
        type={showId ? 'text' : 'password'}
        value={appId}
        onChange={onAppIdChange}
        fullWidth
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position='end'>
                <IconButton
                  aria-label='toggle visibility'
                  onClick={() => setShowId((prev) => !prev)}
                  edge='end'
                >
                  {showId ? <VisibilityOffIcon /> : <VisibilityIcon />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />

      <JotaiSwitch
        atom={useSeparateInvoiceIdAtom}
        label={t('config.common.useSeparateInvoiceId.label')}
      />

      {useSeparate && (
        <TextField
          label={t('config.common.invoiceApplicationId.label')}
          placeholder={t('config.common.applicationId.placeholder')}
          type={showId ? 'text' : 'password'}
          value={invoiceAppId}
          onChange={onInvoiceAppIdChange}
          fullWidth
        />
      )}
    </div>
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
    <div className='mt-4 flex flex-col gap-3 max-w-2xl'>
      <div className='flex items-center gap-3 flex-wrap'>
        <Button
          variant='outlined'
          startIcon={testing ? <CircularProgress size={16} /> : <NetworkCheckIcon />}
          disabled={testing}
          onClick={handleTest}
        >
          {testing
            ? t('config.common.connectionTest.running')
            : t('config.common.connectionTest.button')}
        </Button>
        <Typography variant='caption' color='text.secondary'>
          {t('config.common.connectionTest.note')}
        </Typography>
      </div>

      {validationError && <Alert severity='error'>{validationError}</Alert>}

      {result && (
        <div className='flex flex-col gap-2'>
          {result.corporate.tested && (
            <Alert
              severity={result.corporate.ok ? 'success' : 'error'}
              icon={result.corporate.ok ? <CheckCircleOutlineIcon /> : <ErrorOutlineIcon />}
            >
              <strong>法人番号 Web-API:</strong> {result.corporate.message}
            </Alert>
          )}
          {result.invoice.tested && (
            <Alert
              severity={result.invoice.ok ? 'success' : 'error'}
              icon={result.invoice.ok ? <CheckCircleOutlineIcon /> : <ErrorOutlineIcon />}
            >
              <strong>インボイス Web-API:</strong> {result.invoice.message}
            </Alert>
          )}
          {!result.corporate.tested && !result.invoice.tested && (
            <Alert severity='warning'>
              法人番号 Web-API とインボイス Web-API の両方が無効になっています。少なくとも 1
              つを有効にしてください。
            </Alert>
          )}
        </div>
      )}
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
    <Accordion variant='outlined' sx={{ maxWidth: 680 }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography fontWeight={600} variant='body2'>
          {t('config.common.advanced.title')}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <div className='flex flex-col gap-4'>
          <Typography variant='caption' color='text.secondary'>
            {t('config.common.advanced.description')}
          </Typography>
          <TextField
            label={t('config.common.customCorporateUrl.label')}
            placeholder={DEFAULT_CORPORATE_API_BASE_URL}
            value={corpUrl}
            onChange={(e) => setCorpUrl(e.target.value)}
            fullWidth
            size='small'
          />
          <TextField
            label={t('config.common.customInvoiceUrl.label')}
            placeholder={DEFAULT_INVOICE_API_BASE_URL}
            value={invUrl}
            onChange={(e) => setInvUrl(e.target.value)}
            fullWidth
            size='small'
          />
          <TextField
            label={t('config.common.customProxyHeaderName.label')}
            placeholder='Authorization'
            value={headerName}
            onChange={(e) => setHeaderName(e.target.value)}
            fullWidth
            size='small'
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
            fullWidth
            size='small'
          />
          {alreadySaved && (
            <FormControlLabel
              control={
                <Checkbox
                  checked={clearHeader}
                  onChange={(_, checked) => {
                    setClearHeader(checked);
                    if (checked) {
                      setHeaderValue('');
                    }
                  }}
                />
              }
              label='保存済みのカスタムプロキシ認証ヘッダーを削除する'
            />
          )}
        </div>
      </AccordionDetails>
    </Accordion>
  );
};

export const CommonForm: FC = () => {
  return (
    <div className='p-4 flex flex-col gap-6'>
      <PluginFormSection>
        <PluginFormTitle>{t('config.common.section.api')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.common.description.api')}</PluginFormDescription>

        <ApplicationIdInputs />

        <div className='mt-4 flex flex-col gap-1'>
          <JotaiSwitch
            atom={enableCorporateApiAtom}
            label={t('config.common.enableCorporateApi.label')}
          />
          <JotaiSwitch
            atom={enableInvoiceApiAtom}
            label={t('config.common.enableInvoiceApi.label')}
          />
          <JotaiSwitch atom={enableCacheAtom} label={t('config.common.enableCache.label')} />
        </div>

        <ConnectionTester />

        <Alert severity='info' sx={{ mt: 3, maxWidth: 680 }}>
          {t('config.common.securityNotice')}
        </Alert>
      </PluginFormSection>

      <PluginFormSection>
        <AdvancedProxySection />
      </PluginFormSection>

      <Typography variant='caption' color='text.secondary' sx={{ maxWidth: 680, px: 1 }}>
        {t('config.common.credit')}
      </Typography>
    </div>
  );
};
