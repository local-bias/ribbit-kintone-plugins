import { useAtomValue } from '@repo/jotai';
import type { FC } from 'react';
import { activeFormCategoryAtom } from '@/config/states/plugin';
import { formCategories } from './categories';
import CategoryTabs from './category-tabs';
import DeletionButton from './condition-deletion-button';

const Component: FC = () => {
  const active = useAtomValue(activeFormCategoryAtom);

  return (
    <div className='p-4'>
      <CategoryTabs />
      {formCategories.map(({ id, Component: Panel }) => (
        <div key={id} role='tabpanel' hidden={active !== id}>
          <Panel />
        </div>
      ))}
      <div>
        <DeletionButton />
      </div>
    </div>
  );
};

export default Component;
