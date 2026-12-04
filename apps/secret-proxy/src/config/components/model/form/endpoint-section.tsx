import { Checkbox, FormControlLabel, FormGroup, FormHelperText, TextField } from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtom } from 'jotai';
import type { ChangeEventHandler } from 'react';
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

  const onUrlChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    setUrlPrefix(event.target.value);
  };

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
    <PluginFormSection>
      <PluginFormTitle>{t('config.form.section.endpoint')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.form.description.endpoint')}</PluginFormDescription>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <TextField
          label={t('config.condition.urlPrefix.label')}
          placeholder={t('config.condition.urlPrefix.placeholder')}
          value={urlPrefix}
          onChange={onUrlChange}
          error={Boolean(urlError)}
          helperText={urlError ?? t('config.condition.urlPrefix.helper')}
          fullWidth
          sx={{ maxWidth: 656 }}
          slotProps={{
            htmlInput: {
              autoComplete: 'off',
              spellCheck: false,
            },
          }}
        />

        <div>
          <div style={{ fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 4 }}>
            {t('config.condition.methods.label')}
          </div>
          <FormGroup row>
            {PROXY_HTTP_METHODS.map((method) => (
              <FormControlLabel
                key={method}
                control={
                  <Checkbox
                    checked={methods.includes(method)}
                    onChange={(event) => toggleMethod(method, event.target.checked)}
                  />
                }
                label={
                  <span style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 13 }}>
                    {method}
                  </span>
                }
              />
            ))}
          </FormGroup>
          <FormHelperText error={methods.length === 0} sx={{ mt: 0 }}>
            {t('config.condition.methods.helper')}
          </FormHelperText>
        </div>
      </div>
    </PluginFormSection>
  );
}
