import { FormSection, Stack, TextField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { getConditionPropertyAtom, isConditionIdUnselectedAtom } from '@/config/states/plugin';

import CommonSettings from './common';
import DeleteButton from './condition-delete-button';
import FieldActionForm from './field-action-form';
import RowActionForm from './row-action-form';
import {
  ConditionLogicForm,
  ConditionsForm,
  TargetEventForm,
  TriggerTimingForm,
} from './trigger-form';

const memoAtom = getConditionPropertyAtom('memo');

function FormContent() {
  const [memo, setMemo] = useAtom(memoAtom);

  return (
    <div className='p-4 sm:p-6'>
      <Stack gap='none'>
        <FormSection title='設定名' description='この設定の名前を入力してください。'>
          <TextField
            label='設定名'
            value={memo}
            width='md'
            onChange={(e) => setMemo(e.target.value)}
          />
        </FormSection>
        <FormSection title='対象の画面' description='処理を適用する画面を選択してください。'>
          <TargetEventForm />
        </FormSection>
        <FormSection
          title='実行タイミング'
          description='処理を発火させるタイミングを選択してください。'
        >
          <TriggerTimingForm />
        </FormSection>
        <FormSection
          title='発火条件'
          description='指定した条件を満たす場合にアクションを実行します。条件を指定しない場合は常に実行されます。'
        >
          <Stack gap='sm'>
            <ConditionLogicForm />
            <ConditionsForm />
          </Stack>
        </FormSection>
        <FormSection
          title='フィールドへの自動入力'
          description='条件成立時に、指定したフィールドへ値を自動入力します。'
        >
          <FieldActionForm />
        </FormSection>
        <FormSection
          title='テーブルの行操作'
          description='条件成立時に、テーブルへの行追加・行削除を行います。'
        >
          <RowActionForm />
        </FormSection>
      </Stack>
      <div className='mt-6'>
        <DeleteButton />
      </div>
    </div>
  );
}

function PluginForm() {
  const commonSettingsShown = useAtomValue(isConditionIdUnselectedAtom);
  return commonSettingsShown ? <CommonSettings /> : <FormContent />;
}

export default PluginForm;
