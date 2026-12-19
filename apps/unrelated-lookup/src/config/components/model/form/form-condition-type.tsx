import { Switch, Tooltip } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { lookupEdition } from '#edition';
import { conditionTypeAtom } from '@/config/states/plugin';

const ConditionTypeForm: FC = () => {
  const [mode, setMode] = useAtom(conditionTypeAtom);

  if (!lookupEdition.features.subtable) {
    return (
      <div>
        <Tooltip content='この機能は拡張ルックアップ プラスでのみご利用いただけます'>
          <span className='inline-flex'>
            <Switch
              checked={false}
              disabled
              onCheckedChange={() => undefined}
              label='サブテーブル内で使用する'
            />
          </span>
        </Tooltip>
      </div>
    );
  }

  return (
    <div>
      <Switch
        checked={mode === 'subtable'}
        onCheckedChange={(checked) => setMode(checked ? 'subtable' : 'single')}
        label='サブテーブル内で使用する'
      />
    </div>
  );
};

export default ConditionTypeForm;
