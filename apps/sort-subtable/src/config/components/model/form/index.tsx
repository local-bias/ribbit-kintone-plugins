import { Alert, FormSection } from '@repo/design-system';
import FieldsForm from './form-fields';

export default function Form() {
  return (
    <FormSection
      title='ソートを適用しないサブテーブル'
      description='ここで指定したサブテーブルは、ソートが適用されないようになります。'
    >
      <Alert tone='info'>
        全てのサブテーブルを対象とする場合は、設定を変更する必要はありません。
      </Alert>
      <FieldsForm />
    </FormSection>
  );
}
