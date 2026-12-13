import { Button, Inline } from '@repo/design-system';
import { store } from '@repo/jotai';
import { Provider, useAtomValue, useSetAtom } from 'jotai';
import { CalendarSync } from 'lucide-react';
import { type FC, Suspense } from 'react';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import type { PluginCondition } from '@/schema/plugin-config';
import { BulkUpdateDialog } from './dialog';
import {
  currentAppFormFieldsAtom,
  resolveFieldLabel,
  startBulkUpdateAtom,
  visibleBulkUpdateConditionsAtom,
} from './state';

const ResolvedBulkUpdateButton: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const fieldProperties = useAtomValue(currentAppFormFieldsAtom);
  const startBulkUpdate = useSetAtom(startBulkUpdateAtom);
  const fieldName = resolveFieldLabel(
    fieldProperties,
    condition.targetFieldCode,
    condition.targetSubtableCode
  );
  const label = `${fieldName}を一括更新`;

  return (
    <Button
      variant='outline'
      size='sm'
      startIcon={<CalendarSync className='size-4 text-primary' strokeWidth={1.75} />}
      onClick={() => void startBulkUpdate({ condition, targetLabel: fieldName })}
    >
      {label}
    </Button>
  );
};

const BulkUpdateButtonItem: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const startBulkUpdate = useSetAtom(startBulkUpdateAtom);
  const fallbackName = condition.targetFieldCode;

  return (
    <Suspense
      fallback={
        <Button
          variant='outline'
          size='sm'
          startIcon={<CalendarSync className='size-4 text-primary' strokeWidth={1.75} />}
          onClick={() => void startBulkUpdate({ condition, targetLabel: fallbackName })}
        >
          {`${fallbackName}を一括更新`}
        </Button>
      }
    >
      <ResolvedBulkUpdateButton condition={condition} />
    </Suspense>
  );
};

const BulkUpdateToolbar: FC = () => {
  const conditions = useAtomValue(visibleBulkUpdateConditionsAtom);

  if (conditions.length === 0) {
    return null;
  }

  return (
    <>
      <span className='mx-1 inline-flex items-center align-middle'>
        <Inline gap='xs'>
          {conditions.map((condition) => (
            <BulkUpdateButtonItem key={condition.id} condition={condition} />
          ))}
        </Inline>
      </span>
      <BulkUpdateDialog />
    </>
  );
};

export default function BulkUpdateApp() {
  return (
    <Provider store={store}>
      <PluginErrorBoundary>
        <BulkUpdateToolbar />
      </PluginErrorBoundary>
    </Provider>
  );
}
