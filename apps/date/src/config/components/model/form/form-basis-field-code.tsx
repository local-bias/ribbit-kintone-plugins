import { JotaiFieldSelect } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { basisDateFieldsAtom } from '@/config/states/kintone';
import { basisFieldCodeAtom, basisTypeAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const handleBasisFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(basisFieldCodeAtom, value);
});

function FormComponent() {
  const fieldCode = useAtomValue(basisFieldCodeAtom);
  const onChange = useSetAtom(handleBasisFieldCodeChangeAtom);

  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={basisDateFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.basisFieldCode.label')}
    />
  );
}

export default function BasisFieldCodeForm() {
  const basisType = useAtomValue(basisTypeAtom);

  if (basisType !== 'field') {
    return null;
  }

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.condition.basisFieldCode.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.condition.basisFieldCode.description')}
      </PluginFormDescription>
      <FormComponent />
    </PluginFormSection>
  );
}
