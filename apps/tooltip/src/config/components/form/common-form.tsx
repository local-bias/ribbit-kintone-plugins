import { Button, FormSection, rbToast, Stack } from '@repo/design-system';
import { useSetAtom } from 'jotai';
import {
  applyCommonDesignToAllConditionsAtom,
  commonDesignAtom,
  commonTargetEventsAtom,
} from '@/config/states/plugin';
import { DesignEditor } from './design-editor';
import TargetEventsForm from './form-target-events';
import { CommonDesignPreview } from './preview';

export default function CommonForm() {
  const applyToAll = useSetAtom(applyCommonDesignToAllConditionsAtom);

  const handleApplyToAll = () => {
    applyToAll();
    rbToast.success('すべての設定で共通デザインを使用するように切り替えました');
  };

  return (
    <Stack gap='lg'>
      <FormSection
        title='共通設定（デフォルトデザイン）'
        description='ここで設定したデザインは、「共通設定のデザインを使用する」が有効なすべてのフィールド設定に一括反映されます。既存の個別設定をまとめて共通デザインに揃えたい場合は、下のボタンから一括適用できます。'
      >
        <div>
          <Button variant='outline' size='sm' onClick={handleApplyToAll}>
            すべての設定を「共通デザインを使用」に揃える
          </Button>
        </div>
      </FormSection>

      <DesignEditor designAtom={commonDesignAtom} />

      <FormSection
        title='新規設定のデフォルト対象画面'
        description='新しい設定を追加したときに初期選択される対象画面を設定します。'
      >
        <TargetEventsForm targetEventsAtom={commonTargetEventsAtom} />
      </FormSection>

      <FormSection title='プレビュー' description='共通デザインの見た目をプレビューします。'>
        <CommonDesignPreview />
      </FormSection>
    </Stack>
  );
}
