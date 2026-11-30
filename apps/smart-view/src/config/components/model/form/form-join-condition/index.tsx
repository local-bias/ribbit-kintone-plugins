import { JotaiDndContext, JotaiSortableContext } from '@repo/jotai';
import type { FC } from 'react';
import { joinConditionsAtom } from '@/config/states/plugin';
import Form from './form';

const Component: FC = () => (
  <JotaiDndContext atom={joinConditionsAtom}>
    <JotaiSortableContext atom={joinConditionsAtom}>
      <Form />
    </JotaiSortableContext>
  </JotaiDndContext>
);

export default Component;
