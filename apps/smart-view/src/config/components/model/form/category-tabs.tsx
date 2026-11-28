import { Tab, Tabs } from '@mui/material';
import { useAtom } from '@repo/jotai';
import type { FC } from 'react';
import { activeFormCategoryAtom, type FormCategoryId } from '@/config/states/plugin';
import { formCategories } from './categories';

const Component: FC = () => {
  const [active, setActive] = useAtom(activeFormCategoryAtom);

  return (
    <Tabs
      className='sticky top-12 z-10 bg-background border-b mb-4'
      value={active}
      onChange={(_, value: FormCategoryId) => setActive(value)}
      variant='scrollable'
      scrollButtons='auto'
    >
      {formCategories.map(({ id, label }) => (
        <Tab key={id} value={id} label={label} />
      ))}
    </Tabs>
  );
};

export default Component;
