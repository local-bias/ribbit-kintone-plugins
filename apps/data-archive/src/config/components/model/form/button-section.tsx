import {
  Checkbox,
  FormDescription,
  FormSection,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { currentAppViewsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { ViewScope } from '@/schema/plugin-config';

const buttonLabelAtom = getConditionPropertyAtom('buttonLabel');
const viewScopeAtom = getConditionPropertyAtom('viewScope');
const targetViewIdsAtom = getConditionPropertyAtom('targetViewIds');

function ViewCheckboxList() {
  const views = useAtomValue(currentAppViewsAtom);
  const [targetViewIds, setTargetViewIds] = useAtom(targetViewIdsAtom);

  const sortedViews = [...views].sort((a, b) => Number(a.index ?? 0) - Number(b.index ?? 0));

  if (sortedViews.length === 0) {
    return <FormDescription>{t('config.form.viewScope.emptyViews')}</FormDescription>;
  }

  const toggleViewId = (viewId: string) => {
    setTargetViewIds((prev) =>
      prev.includes(viewId) ? prev.filter((id) => id !== viewId) : [...prev, viewId]
    );
  };

  return (
    <div className='border-l border-hairline pl-5'>
      <Stack gap='xs'>
        {sortedViews.map((view) => {
          const viewId = String(view.id);
          return (
            <Checkbox
              key={viewId}
              checked={targetViewIds.includes(viewId)}
              onCheckedChange={() => toggleViewId(viewId)}
              label={`${view.name} (ID: ${viewId})`}
            />
          );
        })}
      </Stack>
    </div>
  );
}

export default function ButtonSection() {
  const [buttonLabel, setButtonLabel] = useAtom(buttonLabelAtom);
  const [viewScope, setViewScope] = useAtom(viewScopeAtom);

  return (
    <FormSection title={t('config.form.section.button')}>
      <Stack gap='sm'>
        <FormDescription>{t('config.form.description.buttonLabel')}</FormDescription>
        <TextField
          label={t('config.form.buttonLabel.label')}
          placeholder={t('config.form.buttonLabel.placeholder')}
          value={buttonLabel}
          onChange={(e) => setButtonLabel(e.target.value)}
          width='lg'
        />
      </Stack>

      <Stack gap='sm'>
        <FormDescription>{t('config.form.description.viewScope')}</FormDescription>
        <RadioGroup
          value={viewScope}
          onValueChange={(value) => setViewScope(value as ViewScope)}
          aria-label={t('config.form.section.button')}
        >
          <Radio value='all' label={t('config.form.viewScope.all')} />
          <Radio value='selected' label={t('config.form.viewScope.selected')} />
        </RadioGroup>

        {viewScope === 'selected' && (
          <Suspense fallback={<FormDescription>...</FormDescription>}>
            <ViewCheckboxList />
          </Suspense>
        )}
      </Stack>
    </FormSection>
  );
}
