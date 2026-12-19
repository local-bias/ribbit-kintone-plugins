import { Radio, RadioGroup } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo } from 'react';
import { modeAtom } from '@/config/states/plugin';

const ModeForm: FC = () => {
  const [mode, setMode] = useAtom(modeAtom);

  const onValueChange = (newValue: string) => {
    if (newValue === 'auto' || newValue === 'manual') {
      setMode(newValue);
    }
  };

  return (
    <RadioGroup value={mode} onValueChange={onValueChange} aria-label='目次の生成方法'>
      <Radio value='auto' label='フォームから自動生成（グループやラベルから自動で目次を作成）' />
      <Radio value='manual' label='手動で個別に設定（見出し名や色、並び順を個別に指定）' />
    </RadioGroup>
  );
};

export default memo(ModeForm);
