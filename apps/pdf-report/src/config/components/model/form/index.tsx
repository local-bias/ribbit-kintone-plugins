import { Alert, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import {
  configErrorAtom,
  isConditionIdUnselectedAtom,
  saveErrorAtom,
} from '@/config/states/plugin';
import { DesignerModal } from '../designer/designer-modal';
import { CommonForm } from './common-form';
import { ConditionForm } from './condition-form';

export default function Form() {
  const isCommon = useAtomValue(isConditionIdUnselectedAtom);
  const configError = useAtomValue(configErrorAtom);
  const saveError = useAtomValue(saveErrorAtom);

  return (
    <Stack gap='lg'>
      {configError && (
        <Alert tone='warning'>
          保存済み設定の復元に失敗したため初期設定を表示しています。そのまま保存すると既存設定が上書きされます（詳細:{' '}
          {configError.message}）。
        </Alert>
      )}
      {saveError && <Alert tone='destructive'>{saveError}</Alert>}
      {isCommon ? <CommonForm /> : <ConditionForm />}
      <DesignerModal />
    </Stack>
  );
}
