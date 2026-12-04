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
    <div key={selectedConditionId ?? 'unselected'} className='p-4 flex flex-col gap-2 max-w-4xl'>
      <BasicAndTargetSection />
      <KeyMappingsSection />
      <CompareFieldsSection />
      <DisplayFieldsSection />
      <SaveConfigSection />
      <DeleteButton />
    </div>
  );
};

export default function FormContainer() {
  return <FormContent />;
}
