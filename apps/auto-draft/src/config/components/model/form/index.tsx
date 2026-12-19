import { Stack } from '@repo/design-system';
import DisplaySection from './display-section';
import FieldScopeSection from './field-scope-section';
import RestoreModeSection from './restore-mode-section';
import RetentionSection from './retention-section';
import TargetScreensSection from './target-screens-section';
import TimingSection from './timing-section';

export default function Form() {
  return (
    <Stack gap='lg'>
      <TargetScreensSection />
      <TimingSection />
      <FieldScopeSection />
      <RestoreModeSection />
      <RetentionSection />
      <DisplaySection />
    </Stack>
  );
}
