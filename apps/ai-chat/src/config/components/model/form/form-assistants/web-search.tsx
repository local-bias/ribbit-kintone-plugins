import { FormSection, Skeleton, Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import { Suspense } from 'react';
import { allowWebSearchAtom, defaultWebSearchEnabledAtom } from '@/config/states/plugin';

function WebSearchSwitchContent() {
  const [allowWebSearch, setAllowWebSearch] = useAtom(allowWebSearchAtom);
  const [defaultWebSearchEnabled, setDefaultWebSearchEnabled] = useAtom(
    defaultWebSearchEnabledAtom
  );

  return (
    <FormSection
      title='ウェブ検索'
      description={
        <Stack gap='xs'>
          <span>
            有効にすると、チャット入力欄の上部にユーザーが切り替えられるウェブ検索トグルが表示されます。
          </span>
          <span>ユーザーはチャット画面で必要に応じてウェブ検索をオン/オフできます。</span>
        </Stack>
      }
    >
      <Stack gap='sm'>
        <SwitchRow
          label='ウェブ検索を許可する'
          checked={allowWebSearch}
          onCheckedChange={setAllowWebSearch}
        />
        {allowWebSearch && (
          <SwitchRow
            label='初期値としてウェブ検索を有効にする'
            checked={defaultWebSearchEnabled}
            onCheckedChange={setDefaultWebSearchEnabled}
          />
        )}
      </Stack>
    </FormSection>
  );
}

function WebSearchSwitchFallback() {
  return (
    <FormSection title='ウェブ検索'>
      <Skeleton width='sm' height='md' />
    </FormSection>
  );
}

export default function WebSearchSwitch() {
  return (
    <Suspense fallback={<WebSearchSwitchFallback />}>
      <WebSearchSwitchContent />
    </Suspense>
  );
}
