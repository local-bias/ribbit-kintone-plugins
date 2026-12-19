import { Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import type { FC } from 'react';
import { selectedConditionIdAtom } from '@/config/states/plugin';
import { BasicAndTargetSection } from './basic-section';
import { CompareFieldsSection } from './compare-fields-section';
import DeleteButton from './condition-delete-button';
import { DisplayFieldsSection } from './display-fields-section';
import { KeyMappingsSection } from './key-mappings-section';
import { SaveConfigSection } from './save-config-section';

const FormContent: FC = () => {
  const selectedConditionId = useAtomValue(selectedConditionIdAtom);

  return (
    <div key={selectedConditionId ?? 'unselected'} className='max-w-4xl'>
      <Stack gap='lg'>
        <BasicAndTargetSection />
        <KeyMappingsSection />
        <CompareFieldsSection />
        <DisplayFieldsSection />
        <SaveConfigSection />
        <DeleteButton />
      </Stack>
    </div>
  );
};

export default function FormContainer() {
  return <FormContent />;
}
