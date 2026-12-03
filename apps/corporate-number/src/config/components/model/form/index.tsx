import { useAtomValue } from 'jotai';
import type { FC } from 'react';
import { isConditionIdUnselectedAtom } from '@/config/states/plugin';
import { BasicSection } from './basic-section';
import { BehaviorSection } from './behavior-section';
import { CommonForm } from './common-form';
import DeleteButton from './condition-delete-button';
import { FormatSection } from './format-section';
import { MappingSection } from './mapping-section';
import { StatusLabelsSection } from './status-labels-section';

const ConditionForm: FC = () => {
  return (
    <div className='p-4 flex flex-col gap-4'>
      <BasicSection />
      <BehaviorSection />
      <FormatSection />
      <MappingSection />
      <StatusLabelsSection />
      <DeleteButton />
    </div>
  );
};

export default function Form() {
  const isCommon = useAtomValue(isConditionIdUnselectedAtom);
  return isCommon ? <CommonForm /> : <ConditionForm />;
}
