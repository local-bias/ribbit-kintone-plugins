import {
  PluginFormDescription,
  PluginFormSection,
  PluginFormTitle,
} from '@konomi-app/kintone-utilities-react';
import { Button } from '@mui/material';
import { useSetAtom } from '@repo/jotai';
import { useSnackbar } from 'notistack';
import {
  applyCommonDesignToAllConditionsAtom,
  commonDesignAtom,
  commonTargetEventsAtom,
} from '@/config/states/plugin';
import { DesignEditor } from './design-editor';
import TargetEventsForm from './form-target-events';
import { CommonDesignPreview } from './preview';

export default function CommonForm() {
  const { enqueueSnackbar } = useSnackbar();
  const applyToAll = useSetAtom(applyCommonDesignToAllConditionsAtom);

  const handleApplyToAll = () => {
    applyToAll();
    enqueueSnackbar('すべての設定で共通デザインを使用するように切り替えました', {
      variant: 'success',
    });
  };

  return (
    <div className='p-4'>
      <PluginFormSection>
        <PluginFormTitle>共通設定（デフォルトデザイン）</PluginFormTitle>
        <PluginFormDescription>
          ここで設定したデザインは、「共通設定のデザインを使用する」が有効なすべてのフィールド設定に一括反映されます。
        </PluginFormDescription>
        <PluginFormDescription last>
          既存の個別設定をまとめて共通デザインに揃えたい場合は、下のボタンから一括適用できます。
        </PluginFormDescription>
        <Button variant='outlined' size='small' onClick={handleApplyToAll}>
          すべての設定を「共通デザインを使用」に揃える
        </Button>
      </PluginFormSection>

      <DesignEditor designAtom={commonDesignAtom} />

      <PluginFormSection>
        <PluginFormTitle>新規設定のデフォルト対象画面</PluginFormTitle>
        <PluginFormDescription last>
          新しい設定を追加したときに初期選択される対象画面を設定します。
        </PluginFormDescription>
        <TargetEventsForm targetEventsAtom={commonTargetEventsAtom} />
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>プレビュー</PluginFormTitle>
        <PluginFormDescription last>共通デザインの見た目をプレビューします。</PluginFormDescription>
        <CommonDesignPreview />
      </PluginFormSection>
    </div>
  );
}
