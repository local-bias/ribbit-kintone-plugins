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
          既存のプラグイン設定を正常に復元できなかったため、既存設定の上書きを防ぐ目的で保存をロックしています。設定をリセットするか、正常な設定ファイルをインポートしてから保存してください。
        </Alert>
      )}
      {isCommonSelected ? <CommonForm /> : <ConditionForm />}
    </Stack>
  );
};

export default Form;
