import { FormControl, FormControlLabel, Radio, RadioGroup } from '@mui/material';
import { useAtom } from 'jotai';
import { type ChangeEvent, type FC, memo } from 'react';
import { modeAtom } from '@/config/states/plugin';

const ModeForm: FC = () => {
  const [mode, setMode] = useAtom(modeAtom);

  const onChange = (_: ChangeEvent<HTMLInputElement>, newValue: string) => {
    if (newValue === 'auto' || newValue === 'manual') {
      setMode(newValue);
    }
  };

  return (
    <FormControl>
      <RadioGroup value={mode} onChange={onChange}>
        <FormControlLabel
          value='auto'
          control={<Radio />}
          label='フォームから自動生成（グループやラベルから自動で目次を作成）'
        />
        <FormControlLabel
          value='manual'
          control={<Radio />}
          label='手動で個別に設定（見出し名や色、並び順を個別に指定）'
        />
      </RadioGroup>
    </FormControl>
  );
};

export default memo(ModeForm);
