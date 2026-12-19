import { FormSection, Stack, Switch } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import ExtractedInputsForm from '../form-extracted-inputs';

const isCaseSensitiveAtom = getConditionPropertyAtom('isCaseSensitive');
const isKatakanaSensitiveAtom = getConditionPropertyAtom('isKatakanaSensitive');
const isHankakuKatakanaSensitiveAtom = getConditionPropertyAtom('isHankakuKatakanaSensitive');
const isZenkakuEisujiSensitiveAtom = getConditionPropertyAtom('isZenkakuEisujiSensitive');
const isHebonSensitiveAtom = getConditionPropertyAtom('isHebonSensitive');
const isAllFieldsSearchEnabledAtom = getConditionPropertyAtom('isAllFieldsSearchEnabled');
const isHiddenUntilSearchedAtom = getConditionPropertyAtom('isHiddenUntilSearched');

const Component: FC = () => {
  const [isCaseSensitive, setIsCaseSensitive] = useAtom(isCaseSensitiveAtom);
  const [isKatakanaSensitive, setIsKatakanaSensitive] = useAtom(isKatakanaSensitiveAtom);
  const [isHankakuKatakanaSensitive, setIsHankakuKatakanaSensitive] = useAtom(
    isHankakuKatakanaSensitiveAtom
  );
  const [isZenkakuEisujiSensitive, setIsZenkakuEisujiSensitive] = useAtom(
    isZenkakuEisujiSensitiveAtom
  );
  const [isHebonSensitive, setIsHebonSensitive] = useAtom(isHebonSensitiveAtom);
  const [isAllFieldsSearchEnabled, setIsAllFieldsSearchEnabled] = useAtom(
    isAllFieldsSearchEnabledAtom
  );
  const [isHiddenUntilSearched, setIsHiddenUntilSearched] = useAtom(isHiddenUntilSearchedAtom);

  return (
    <Stack gap='md'>
      <FormSection
        title={t('config.app.form.extractedInputs.title')}
        description={t('config.app.form.extractedInputs.description')}
      >
        <ExtractedInputsForm />
      </FormSection>

      <FormSection title={t('config.app.form.fuzzySearch.title')}>
        <Stack gap='sm'>
          <Switch
            checked={isCaseSensitive}
            onCheckedChange={setIsCaseSensitive}
            label={t('config.app.form.isCaseSensitive.label')}
          />
          <Switch
            checked={isKatakanaSensitive}
            onCheckedChange={setIsKatakanaSensitive}
            label={t('config.app.form.isKatakanaSensitive.label')}
          />
          <Switch
            checked={isHankakuKatakanaSensitive}
            onCheckedChange={setIsHankakuKatakanaSensitive}
            label={t('config.app.form.isHankakuKatakanaSensitive.label')}
          />
          <Switch
            checked={isZenkakuEisujiSensitive}
            onCheckedChange={setIsZenkakuEisujiSensitive}
            label={t('config.app.form.isZenkakuEisujiSensitive.label')}
          />
          <Switch
            checked={isHebonSensitive}
            onCheckedChange={setIsHebonSensitive}
            label={t('config.app.form.isHebonSensitive.label')}
          />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.app.form.searchSettings.title')}
        description={t('config.app.form.isAllFieldsSearchEnabled.description')}
      >
        <Switch
          checked={isAllFieldsSearchEnabled}
          onCheckedChange={setIsAllFieldsSearchEnabled}
          label={t('config.app.form.isAllFieldsSearchEnabled.label')}
        />
      </FormSection>

      <FormSection
        title={t('config.app.form.hiddenUntilSearched.title')}
        description={t('config.app.form.hiddenUntilSearched.description')}
      >
        <Switch
          checked={isHiddenUntilSearched}
          onCheckedChange={setIsHiddenUntilSearched}
          label={t('config.app.form.isHiddenUntilSearched.label')}
        />
      </FormSection>
    </Stack>
  );
};

export default Component;
