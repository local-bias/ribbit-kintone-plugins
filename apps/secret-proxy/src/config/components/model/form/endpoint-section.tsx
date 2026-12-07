import { Checkbox, FormSection, Inline, Stack, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { normalizeUrlPrefix } from '@/lib/url-matcher';
import { PROXY_HTTP_METHODS, type ProxyHttpMethod } from '@/schema/plugin-config';

const urlPrefixAtom = getConditionPropertyAtom('urlPrefix');
const methodsAtom = getConditionPropertyAtom('methods');

function getUrlValidationMessage(rawUrl: string): string | null {
  if (!rawUrl.trim()) {
    return null;
  }
  try {
    normalizeUrlPrefix(rawUrl);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : '有効なURL形式で入力してください。';
  }
}

export default function EndpointSection() {
  const [urlPrefix, setUrlPrefix] = useAtom(urlPrefixAtom);
  const [methods, setMethods] = useAtom(methodsAtom);

  const toggleMethod = (method: ProxyHttpMethod, checked: boolean) => {
    setMethods((prev) => {
      if (checked) {
        return prev.includes(method) ? prev : [...prev, method];
      }
      return prev.filter((m) => m !== method);
    });
  };

  const urlError = getUrlValidationMessage(urlPrefix);

  return (
    <FormSection
      title={t('config.form.section.endpoint')}
      description={t('config.form.description.endpoint')}
    >
      <div className='max-w-[680px]'>
        <TextField
          label={t('config.condition.urlPrefix.label')}
          placeholder={t('config.condition.urlPrefix.placeholder')}
          value={urlPrefix}
          onChange={(event) => setUrlPrefix(event.target.value)}
          error={urlError ?? undefined}
          helperText={!urlError ? t('config.condition.urlPrefix.helper') : undefined}
          width='full'
          autoComplete='off'
          spellCheck={false}
        />
      </div>

      <Stack gap='xs'>
        <div className='text-[13.5px] font-semibold text-fg'>
          {t('config.condition.methods.label')}
        </div>
        <Inline gap='md'>
          {PROXY_HTTP_METHODS.map((method) => (
            <Checkbox
              key={method}
              checked={methods.includes(method)}
              onCheckedChange={(checked) => toggleMethod(method, checked)}
              label={<span className='font-mono text-[13px] font-semibold'>{method}</span>}
            />
          ))}
        </Inline>
        <p
          className={`m-0 text-[12px] leading-[1.6] ${
            methods.length === 0 ? 'font-medium text-destructive-fg-soft' : 'text-fg-muted'
          }`}
        >
          {t('config.condition.methods.helper')}
        </p>
      </Stack>
    </FormSection>
  );
}
