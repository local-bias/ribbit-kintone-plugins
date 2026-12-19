import { Tabs } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { activeFormCategoryAtom } from '@/config/states/plugin';
import { formCategories } from './categories';

const Component: FC = () => {
  const [active, setActive] = useAtom(activeFormCategoryAtom);

  return (
    <div className='sticky top-(--rb-kintone-header-h) z-10 rounded-t-surface bg-surface'>
      <Tabs
        value={active}
        onValueChange={setActive}
        fullWidth
        items={formCategories.map(({ id, label }) => ({ value: id, label }))}
      />
    </div>
  );
};

export default Component;
