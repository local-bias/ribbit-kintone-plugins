import { Alert, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import type { FC } from 'react';
import { configErrorAtom, isConditionIdUnselectedAtom } from '@/config/states/plugin';
import { CommonForm } from './common-form';
import { ConditionForm } from './condition-form';

const Form: FC = () => {
  const isCommonSelected = useAtomValue(isConditionIdUnselectedAtom);
  const configError = useAtomValue(configErrorAtom);

  return (
    <Stack gap='md'>
      {configError && (
        <Alert tone='warning' title='保存済み設定の読み込みに問題が発生しました'>
          既存のプラグイン設定を正常に復元できなかったため、初期設定を表示しています。このまま保存すると既存設定が上書きされますのでご注意ください。
        </Alert>
      )}
      {isCommonSelected ? <CommonForm /> : <ConditionForm />}
    </Stack>
  );
};

export default Form;
