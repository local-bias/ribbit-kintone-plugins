import { Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo } from 'react';
import { autoOpenGroupAtom, hideHiddenTargetsAtom } from '@/config/states/plugin';

const BehaviorForm: FC = () => {
  const [autoOpenGroup, setAutoOpenGroup] = useAtom(autoOpenGroupAtom);
  const [hideHiddenTargets, setHideHiddenTargets] = useAtom(hideHiddenTargetsAtom);

  return (
    <Stack gap='sm'>
      <SwitchRow
        checked={autoOpenGroup}
        onCheckedChange={setAutoOpenGroup}
        label='閉じているグループ（またはグループ内の見出し）をクリックしたときに自動で開く'
      />
      <SwitchRow
        checked={hideHiddenTargets}
        onCheckedChange={setHideHiddenTargets}
        label='条件分岐プラグイン等で非表示になった要素を目次からも自動で隠す'
      />
    </Stack>
  );
};

export default memo(BehaviorForm);
