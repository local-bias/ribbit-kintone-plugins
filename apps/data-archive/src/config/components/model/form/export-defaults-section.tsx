import {
  FormDescription,
  FormSection,
  Inline,
  Radio,
  RadioGroup,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { ApiCourse } from '@/schema/plugin-config';

const apiCourseAtom = getConditionPropertyAtom('apiCourse');
const defaultMaxDepthAtom = getConditionPropertyAtom('defaultMaxDepth');
const defaultMaxAppsAtom = getConditionPropertyAtom('defaultMaxApps');
const defaultIncludeAttachmentsAtom = getConditionPropertyAtom('defaultIncludeAttachments');

const clampInt = (raw: string, min: number, max: number, fallback: number): number => {
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
};

export default function ExportDefaultsSection() {
  const [apiCourse, setApiCourse] = useAtom(apiCourseAtom);
  const [maxDepth, setMaxDepth] = useAtom(defaultMaxDepthAtom);
  const [maxApps, setMaxApps] = useAtom(defaultMaxAppsAtom);
  const [includeAttachments, setIncludeAttachments] = useAtom(defaultIncludeAttachmentsAtom);

  return (
    <FormSection title={t('config.form.section.defaults')}>
      <Stack gap='sm'>
        <FormDescription>{t('config.form.description.apiCourse')}</FormDescription>
        <RadioGroup
          value={apiCourse}
          onValueChange={(value) => setApiCourse(value as ApiCourse)}
          aria-label={t('config.form.section.defaults')}
        >
          <Radio value='standard' label={t('config.form.apiCourse.standard')} />
          <Radio value='wide' label={t('config.form.apiCourse.wide')} />
        </RadioGroup>
      </Stack>

      <Stack gap='sm'>
        <FormDescription>{t('config.form.description.discovery')}</FormDescription>
        <Inline gap='md' align='start'>
          <TextField
            type='number'
            label={t('config.form.maxDepth.label')}
            value={maxDepth}
            min={0}
            max={10}
            tabularNums
            width='md'
            onChange={(e) => setMaxDepth(clampInt(e.target.value, 0, 10, 3))}
          />
          <TextField
            type='number'
            label={t('config.form.maxApps.label')}
            value={maxApps}
            min={1}
            max={50}
            tabularNums
            width='md'
            onChange={(e) => setMaxApps(clampInt(e.target.value, 1, 50, 20))}
          />
        </Inline>
      </Stack>

      <SwitchRow
        checked={includeAttachments}
        onCheckedChange={setIncludeAttachments}
        label={t('config.form.includeAttachments.label')}
      />
    </FormSection>
  );
}
