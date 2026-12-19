import { Skeleton, Switch } from '@repo/design-system';
import { useAtom } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { getConditionPropertyAtom } from '../../../states/plugin';

const state = getConditionPropertyAtom('enableSuggestion');

const Component: FC = () => {
  const [enableSuggestion, setEnableSuggestion] = useAtom(state);

  return (
    <Switch
      checked={Boolean(enableSuggestion)}
      onCheckedChange={setEnableSuggestion}
      label='タグサジェスト機能を有効にする'
    />
  );
};

const Container: FC = () => (
  <Suspense fallback={<Skeleton width='lg' height='input' />}>
    <Component />
  </Suspense>
);

export default memo(Container);
