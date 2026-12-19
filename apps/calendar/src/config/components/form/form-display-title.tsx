import { useAtom } from 'jotai';
import { displayTitleFieldsAtom } from '@/config/states/kintone';
import { calendarDisplayTitleState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { ConfigFieldSelect } from './field-select';

/** カレンダー上に表示するタイトル(任意)。未設定の場合は入力用のタイトルを表示する */
export default function FormDisplayTitle() {
  const [fieldCode, setFieldCode] = useAtom(calendarDisplayTitleState);

  return (
    <ConfigFieldSelect
      fieldPropertiesAtom={displayTitleFieldsAtom}
      onChange={setFieldCode}
      fieldCode={fieldCode}
      label={t('config.form.displayTitleField')}
      placeholder={t('config.form.selectField')}
    />
  );
}
