import { Alert, Badge, FieldCombobox, FormSection, Stack } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { mappableFieldsAtoms, permissionsDefaultSelectedAtom } from '@/config/states/kintone';
import { commonPropertyAtoms } from '@/config/states/plugin';
import { FIELD_MAPPINGS, type FieldMapping } from '@/lib/field-mapping';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { AsyncFormField } from './async-form-field';

type TranslationKey = Parameters<typeof t>[0];

const labelOf = (mapping: FieldMapping): string =>
  t(`config.fields.${mapping.name}.label` as TranslationKey);

function FieldMappingCombobox({ mapping, label }: { mapping: FieldMapping; label: string }) {
  const fields = useAtomValue(mappableFieldsAtoms[mapping.key]);
  const [fieldCode, setFieldCode] = useAtom(commonPropertyAtoms[mapping.key]);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={setFieldCode}
      label={label}
      placeholder={t('config.fields.placeholder')}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      width='full'
    />
  );
}

function FieldMappingRow({ mapping }: { mapping: FieldMapping }) {
  const label = labelOf(mapping);
  return (
    <div className='flex items-start gap-2.5'>
      <div className='min-w-0 flex-1'>
        <AsyncFormField label={label} width='full'>
          <FieldMappingCombobox mapping={mapping} label={label} />
        </AsyncFormField>
      </div>
      <div className='pt-3.5'>
        <Badge tone={mapping.required ? 'primary' : 'neutral'}>
          {t(mapping.required ? 'config.fields.required' : 'config.fields.optional')}
        </Badge>
      </div>
    </div>
  );
}

/** 「権限」フィールドの初期値で書き込み権限が付くと、新規アセットが最初から書き込めてしまう */
function PermissionsDefaultWarning() {
  const selected = useAtomValue(permissionsDefaultSelectedAtom);
  return selected.length > 0 ? (
    <Alert tone='warning'>{t('config.permissions.defaultWarning')}</Alert>
  ) : null;
}

function ExternalUrlsWarning() {
  const externalUrlsFieldCode = useAtomValue(commonPropertyAtoms.externalUrlsFieldCode);
  return externalUrlsFieldCode === '' ? (
    <Alert tone='info'>{t('config.permissions.externalUrlsMissing')}</Alert>
  ) : null;
}

export default function FieldMappingSection() {
  const assetAppId = useAtomValue(commonPropertyAtoms.assetAppId);
  return (
    <FormSection title={t('config.fields.title')} description={t('config.fields.description')}>
      {assetAppId === '' ? (
        <Alert tone='info'>{t('config.fields.selectAppFirst')}</Alert>
      ) : (
        <Stack gap='md'>
          <div className='grid grid-cols-1 gap-4 xl:grid-cols-2'>
            {FIELD_MAPPINGS.map((mapping) => (
              <FieldMappingRow key={mapping.key} mapping={mapping} />
            ))}
          </div>
          <Alert tone='info'>{t('config.permissions.caution')}</Alert>
          <AsyncFormField label={t('config.fields.permissions.label')} width='full'>
            <PermissionsDefaultWarning />
          </AsyncFormField>
          <ExternalUrlsWarning />
        </Stack>
      )}
    </FormSection>
  );
}
