import { Button, Card, TextField } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { Dices } from 'lucide-react';
import { type FC, useMemo, useState } from 'react';
import { selectedConditionAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getId } from '@/lib/utils';

const Preview: FC = () => {
  const condition = useAtomValue(selectedConditionAtom);
  const [rerollCount, setRerollCount] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: rerollCount 変更時にプレビュー値を再生成する意図
  const value = useMemo(() => getId({ condition, record: {} }), [condition, rerollCount]);
  const reroll = () => setRerollCount((count) => count + 1);

  return (
    <Card padding='md'>
      <div className='flex flex-wrap items-center gap-3'>
        <TextField label={t('config.condition.preview.label')} value={value} readOnly width='md' />
        <Button
          variant='primary'
          size='md'
          startIcon={<Dices className='size-4' strokeWidth={1.75} aria-hidden='true' />}
          onClick={reroll}
        >
          {t('config.condition.preview.rerollButton.label')}
        </Button>
      </div>
    </Card>
  );
};

export default Preview;
