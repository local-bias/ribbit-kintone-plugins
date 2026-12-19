import { FormSection, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getCommonPropertyAtom } from '@/config/states/plugin';

const memoAtom = getCommonPropertyAtom('memo');

function CommonSettingsForm() {
  const [memo, setMemo] = useAtom(memoAtom);

  return (
    <div className='p-4 sm:p-6'>
      <FormSection title='共通設定' description='プラグイン全体に関するメモを入力できます。'>
        <TextField
          label='共通メモ'
          value={memo}
          placeholder='例: 運用メモや管理用の説明'
          width='md'
          onChange={(e) => setMemo(e.target.value)}
        />
      </FormSection>
    </div>
  );
}

export default CommonSettingsForm;
