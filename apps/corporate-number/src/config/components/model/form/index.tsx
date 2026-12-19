import { Stack } from '@repo/design-system';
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

const ConditionForm: FC = () => (
  <Stack gap='lg'>
    <BasicSection />
    <BehaviorSection />
    <FormatSection />
    <MappingSection />
    <StatusLabelsSection />
    <DeleteButton />
  </Stack>
);

export default function Form() {
  const isCommon = useAtomValue(isConditionIdUnselectedAtom);
  return isCommon ? <CommonForm /> : <ConditionForm />;
}
