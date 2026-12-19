import { Dialog, FloatingActionButton } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { Bug } from 'lucide-react';
import { type FC, useState } from 'react';
import { pluginConfigAtom } from '@/config/states/plugin';

const Content: FC = () => {
  const pluginConfig = useAtomValue(pluginConfigAtom);

  return (
    <div className='flex flex-col gap-2'>
      <h3 className='m-0 text-sm font-semibold text-fg'>Plugin Config</h3>
      <pre className='m-0 max-h-72 overflow-auto rounded-control border border-hairline bg-surface-subtle p-4 font-mono text-xs text-fg'>
        {JSON.stringify(pluginConfig, null, 2)}
      </pre>
    </div>
  );
};

const Component: FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <FloatingActionButton
        placement='bottom-left'
        aria-label='デバッグ'
        tooltip='デバッグ'
        active={open}
        onClick={() => setOpen(true)}
      >
        <Bug size={20} strokeWidth={1.75} aria-hidden='true' />
      </FloatingActionButton>
      <Dialog.Root open={open} onClose={() => setOpen(false)} size='md'>
        <Dialog.Header>
          <Dialog.Title>Debug</Dialog.Title>
          <Dialog.Description>この画面は開発時のみ表示されます。</Dialog.Description>
        </Dialog.Header>
        <Dialog.Body>
          <Content />
        </Dialog.Body>
      </Dialog.Root>
    </>
  );
};

export default Component;
