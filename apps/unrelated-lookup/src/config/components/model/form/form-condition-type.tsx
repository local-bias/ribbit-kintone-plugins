import { lookupEdition } from '#edition';
import { FormControlLabel, Switch, Tooltip } from '@mui/material';
import { useAtom } from '@repo/jotai';
import type { FC } from 'react';
import { conditionTypeAtom } from '@/config/states/plugin';

const ConditionTypeForm: FC = () => {
  const [mode, setMode] = useAtom(conditionTypeAtom);

  const onChange = (_: unknown, checked: boolean) => {
    setMode(checked ? 'subtable' : 'single');
  };

  if (!lookupEdition.features.subtable) {
    return (
      <div>
        <Tooltip title='この機能は拡張ルックアップ プラスでのみご利用いただけます'>
          <FormControlLabel
            control={<Switch checked={false} disabled />}
            label='サブテーブル内で使用する'
          />
        </Tooltip>
      </div>
    );
  }

  return (
    <div>
      <FormControlLabel
        control={<Switch checked={mode === 'subtable'} onChange={onChange} />}
        label='サブテーブル内で使用する'
      />
    </div>
  );
};

export default ConditionTypeForm;
