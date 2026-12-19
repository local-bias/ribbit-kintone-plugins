import { Button, Dialog, FloatingActionButton } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { Bug } from 'lucide-react';
import { type FC, useState } from 'react';
import { pluginConfigAtom } from '@/config/states/plugin';

const Content: FC = () => {
  const pluginConfig = useAtomValue(pluginConfigAtom);

  return (
    <div className='flex flex-col gap-2'>
      <h3 className='m-0 text-md font-semibold text-fg'>Plugin Config</h3>
      <pre className='m-0 max-h-80 overflow-auto rounded-control border border-border bg-surface-subtle p-4 text-xs text-fg'>
        {JSON.stringify(pluginConfig, null, 2)}
      </pre>
    </div>
  );
};

const DebugModal: FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <FloatingActionButton
        placement='bottom-left'
        tooltip='デバッグ'
        aria-label='デバッグメニューを開く'
        active={open}
        onClick={() => setOpen(true)}
      >
        <Bug className='size-5' strokeWidth={1.75} aria-hidden='true' />
      </FloatingActionButton>
      <Dialog.Root open={open} onClose={() => setOpen(false)} size='lg'>
        <Dialog.Header>
          <Dialog.Title>Debug</Dialog.Title>
          <Dialog.Description>この画面は開発時のみ表示されます。</Dialog.Description>
        </Dialog.Header>
        <Dialog.Body>
          <Content />
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant='outline' onClick={() => setOpen(false)}>
            閉じる
          </Button>
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
};

export default DebugModal;
