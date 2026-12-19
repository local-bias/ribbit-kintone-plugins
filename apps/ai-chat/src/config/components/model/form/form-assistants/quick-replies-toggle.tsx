import { FormSection, Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import { conditionAllowQuickRepliesAtom } from '@/config/states/plugin';

export default function QuickRepliesToggle() {
  const [allowQuickReplies, setAllowQuickReplies] = useAtom(conditionAllowQuickRepliesAtom);

  return (
    <FormSection
      title='クイックリプライ'
      description={
        <Stack gap='xs'>
          <span>
            AIがユーザーの質問の意図を明確にするために選択肢を提示する機能を有効にします。
          </span>
          <span>
            有効にすると、曖昧な質問に対してワンクリックで選択できるボタンが表示されます。
          </span>
        </Stack>
      }
    >
      <SwitchRow
        label='クイックリプライを有効にする'
        checked={allowQuickReplies}
        onCheckedChange={setAllowQuickReplies}
      />
    </FormSection>
  );
}
