import styled from '@emotion/styled';
import { store } from '@repo/jotai';
import { Provider, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import type { PluginCondition } from '@/schema/plugin-config';
import { currentAppFormFieldsAtom } from './state';
import { useBulkUpdate } from './use-bulk-update';

type Props = {
  condition: PluginCondition;
};

const resolveFieldLabel = (
  fieldProperties: ReturnType<typeof useAtomValue<typeof currentAppFormFieldsAtom>>,
  fieldCode: string,
  subtableCode: string
): string => {
  if (subtableCode) {
    const subtable = fieldProperties.find(
      (field) => field.type === 'SUBTABLE' && field.code === subtableCode
    );
    if (subtable?.type === 'SUBTABLE') {
      const innerField = Object.values(subtable.fields).find((field) => field.code === fieldCode);
      if (innerField) {
        const subtableLabel = subtable.label || subtable.code;
        return `${subtableLabel} / ${innerField.label}`;
      }
    }
  }

  const topLevelProperty = fieldProperties.find(
    (field) => field.type !== 'SUBTABLE' && field.code === fieldCode
  );
  if (topLevelProperty) {
    return topLevelProperty.label;
  }

  for (const field of fieldProperties) {
    if (field.type === 'SUBTABLE') {
      const innerField = Object.values(field.fields).find((inner) => inner.code === fieldCode);
      if (innerField) {
        const subtableLabel = field.label || field.code;
        return `${subtableLabel} / ${innerField.label}`;
      }
    }
  }

  return fieldCode;
};

const Label: FC<{ fieldCode: string; subtableCode: string }> = ({ fieldCode, subtableCode }) => {
  const fieldProperties = useAtomValue(currentAppFormFieldsAtom);
  const fieldName = resolveFieldLabel(fieldProperties, fieldCode, subtableCode);

  return (
    <>
      {fieldName}
      を一括更新
    </>
  );
};

const Component = ({ condition, className }: Props & { className?: string }) => {
  const bulkUpdate = useBulkUpdate({ condition });

  return (
    <div className={className} onClick={bulkUpdate}>
      <Suspense
        fallback={
          <>
            {condition.targetFieldCode}
            を一括更新
          </>
        }
      >
        <Label fieldCode={condition.targetFieldCode} subtableCode={condition.targetSubtableCode} />
      </Suspense>
    </div>
  );
};

const StyledComponent = styled(Component)`
  display: inline-flex;
  box-sizing: border-box;
  cursor: pointer;
  line-height: 48px;
  padding: 0 12px;
  font-size: 14px;
  color: color-mix(in oklab, var(--🐸foreground) 70%, transparent);
  border: 1px solid #e3e7e8;
  background-color: #f7f9fa;
  background-position: center center;
  background-repeat: no-repeat;
  vertical-align: middle;
  &:hover {
    color: var(--🐸primary);
  }
`;

export default function App(props: Props) {
  return (
    <Provider store={store}>
      <StyledComponent {...props} />
    </Provider>
  );
}
