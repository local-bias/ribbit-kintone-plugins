import { FormSection, SelectField } from '@repo/design-system';
import { atom, useAtom, useAtomValue } from 'jotai';
import { choiceOptionsAtoms } from '@/config/states/kintone';
import { commonPropertyAtoms } from '@/config/states/plugin';
import { CHOICE_VALUE_MAPPINGS, type ChoiceValueMapping } from '@/lib/field-mapping';
import { t } from '@/lib/i18n';
import { AsyncFormField } from './async-form-field';

type TranslationKey = Parameters<typeof t>[0];

/** 選択肢を持つフィールドが対応付けられていない項目用 */
const emptyOptionsAtom = atom(async (): Promise<string[]> => []);

/**
 * 選択肢の値を、対応付けたフィールドの選択肢から選ばせます
 *
 * 手入力にすると必ずtypoで壊れるため、プルダウンにする。
 * 保存済みの値が選択肢に無い場合(フィールド側が後から変わった場合)はエラー表示する。保存はブロックしない
 */
function ChoiceValueSelect({ mapping }: { mapping: ChoiceValueMapping }) {
  const [value, setValue] = useAtom(commonPropertyAtoms[mapping.key]);
  const fieldCode = useAtomValue(commonPropertyAtoms[mapping.fieldKey]);
  const options = useAtomValue(choiceOptionsAtoms[mapping.fieldKey] ?? emptyOptionsAtom);
  const label = t(`config.values.${mapping.name}` as TranslationKey);
  const isMissing = value !== '' && options.length > 0 && !options.includes(value);
  const choices = isMissing ? [...options, value] : options;
  const currentValue = choices.includes(value) ? value : '';

  return (
    <SelectField
      label={label}
      value={currentValue}
      onChange={(event) => setValue(event.target.value)}
      disabled={fieldCode === '' || options.length === 0}
      error={isMissing ? t('config.values.missing') : undefined}
      helperText={fieldCode === '' ? t('config.values.selectFieldFirst') : undefined}
      width='full'
    >
      <option value='' disabled={currentValue !== ''}>
        {''}
      </option>
      {choices.map((choice) => (
        <option key={choice} value={choice}>
          {choice}
        </option>
      ))}
    </SelectField>
  );
}

export default function ChoiceValuesSection() {
  const assetAppId = useAtomValue(commonPropertyAtoms.assetAppId);
  if (assetAppId === '') {
    return null;
  }
  return (
    <FormSection title={t('config.values.title')} description={t('config.values.description')}>
      <div className='grid grid-cols-1 gap-4 xl:grid-cols-2'>
        {CHOICE_VALUE_MAPPINGS.map((mapping) => (
          <AsyncFormField
            key={mapping.key}
            label={t(`config.values.${mapping.name}` as TranslationKey)}
            width='full'
          >
            <ChoiceValueSelect mapping={mapping} />
          </AsyncFormField>
        ))}
      </div>
    </FormSection>
  );
}
