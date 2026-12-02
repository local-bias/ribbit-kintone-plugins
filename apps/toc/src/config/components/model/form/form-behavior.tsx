import { FormControlLabel, FormGroup, Switch } from '@mui/material';
import { useAtom } from 'jotai';
import { type FC, memo } from 'react';
import { autoOpenGroupAtom, hideHiddenTargetsAtom } from '@/config/states/plugin';

const BehaviorForm: FC = () => {
  const [autoOpenGroup, setAutoOpenGroup] = useAtom(autoOpenGroupAtom);
  const [hideHiddenTargets, setHideHiddenTargets] = useAtom(hideHiddenTargetsAtom);

  return (
    <FormGroup className='flex flex-col gap-2'>
      <FormControlLabel
        control={
          <Switch checked={autoOpenGroup} onChange={(_, checked) => setAutoOpenGroup(checked)} />
        }
        label='閉じているグループ（またはグループ内の見出し）をクリックしたときに自動で開く'
      />
      <FormControlLabel
        control={
          <Switch
            checked={hideHiddenTargets}
            onChange={(_, checked) => setHideHiddenTargets(checked)}
          />
        }
        label='条件分岐プラグイン等で非表示になった要素を目次からも自動で隠す'
      />
    </FormGroup>
  );
};

export default memo(BehaviorForm);
