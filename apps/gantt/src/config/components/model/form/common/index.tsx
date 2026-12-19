import { FormSection, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';

const memoAtom = getConditionPropertyAtom('memo');

const Component: FC = () => {
  const [memo, setMemo] = useAtom(memoAtom);

  return (
    <FormSection title='共通設定メモ' description='すべての条件に共通するメモを入力してください。'>
      <TextField
        label='共通メモ'
        placeholder='メモを入力'
        value={memo}
        onChange={(event) => setMemo(event.target.value)}
      />
    </FormSection>
  );
};

export default Component;
