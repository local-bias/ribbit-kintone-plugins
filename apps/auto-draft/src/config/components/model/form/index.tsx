import DisplaySection from './display-section';
import FieldScopeSection from './field-scope-section';
import RestoreModeSection from './restore-mode-section';
import RetentionSection from './retention-section';
import TargetScreensSection from './target-screens-section';
import TimingSection from './timing-section';

export default function Form() {
  return (
    <div className='p-4'>
      <TargetScreensSection />
      <TimingSection />
      <FieldScopeSection />
      <RestoreModeSection />
      <RetentionSection />
      <DisplaySection />
    </div>
  );
}
