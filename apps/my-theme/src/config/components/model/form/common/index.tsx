import { FormSection, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getCommonPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const commonMemoAtom = getCommonPropertyAtom('memo');

export default function CommonSettings() {
  const [memo, setMemo] = useAtom(commonMemoAtom);

  return (
    <FormSection
      title={t('config.common.memo.title')}
      description={t('config.common.memo.description')}
    >
      <TextField
        label={t('config.common.memo.label')}
        placeholder={t('config.common.memo.placeholder')}
        value={memo}
        width='lg'
        onChange={(e) => setMemo(e.target.value)}
      />
    </FormSection>
  );
}
