import { Alert, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import type { FC } from 'react';
import {
  configErrorAtom,
  isConditionIdUnselectedAtom,
  saveErrorAtom,
} from '@/config/states/plugin';
import { DesignerModal } from '../designer/designer-modal';
import { CommonForm } from './common-form';
import { ConditionForm } from './condition-form';

const ConfigErrorAlert: FC = () => {
  const configError = useAtomValue(configErrorAtom);
  if (!configError) {
    return null;
  }
  return (
    <Alert tone='warning'>
      保存済み設定の復元に失敗したため初期設定を表示しています。そのまま保存すると既存設定が上書きされます（詳細:{' '}
      {configError.message}）。
    </Alert>
  );
};

const SaveErrorAlert: FC = () => {
  const saveError = useAtomValue(saveErrorAtom);
  if (!saveError) {
    return null;
  }
  return <Alert tone='destructive'>{saveError}</Alert>;
};

const ActiveTabForm: FC = () => {
  const isCommon = useAtomValue(isConditionIdUnselectedAtom);
  return isCommon ? <CommonForm /> : <ConditionForm />;
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <ConfigErrorAlert />
      <SaveErrorAlert />
      <ActiveTabForm />
      <DesignerModal />
    </Stack>
  );
}
