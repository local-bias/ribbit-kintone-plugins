import { Skeleton, Switch } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { getConditionPropertyAtom } from '../../../states/plugin';

const state = getConditionPropertyAtom('hideConfigField');

const Component: FC = () => {
  const [hideConfigField, setHideConfigField] = useAtom(state);

  return (
    <Switch
      checked={Boolean(hideConfigField)}
      onCheckedChange={setHideConfigField}
      label='タグの設定情報フィールドを非表示にする'
    />
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <Component />
  </Suspense>
);

export default memo(Container);
