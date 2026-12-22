import {
  Button,
  Dialog,
  DialogBody,
  DialogHeader,
  DialogTitle,
  Inline,
  Stack,
} from '@repo/design-system';
import { type FC, useState } from 'react';
import { getTransitionUrl } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

type RedirectDialogProps = {
  condition: PluginCondition;
  onResolve: (url: string | null) => void;
};

export const RedirectDialog: FC<RedirectDialogProps> = ({ condition, onResolve }) => {
  const [open, setOpen] = useState(true);

  const handleSelect = (href: string | null) => {
    setOpen(false);
    onResolve(href);
  };

  return (
    <Dialog.Root
      open={open}
      onClose={() => handleSelect(null)}
      size='md'
      aria-label={condition.dialogTitle || 'Redirect'}
    >
      <DialogHeader>
        <DialogTitle>{condition.dialogTitle}</DialogTitle>
      </DialogHeader>
      <DialogBody>
        <Stack gap='lg'>
          {condition.dialogDescription && (
            <p className='m-0 whitespace-pre-wrap text-sm leading-6 text-fg-muted'>
              {condition.dialogDescription}
            </p>
          )}
          <Inline gap='sm' wrap>
            {condition.transitions.map((transition, index) => {
              const href = getTransitionUrl(transition);
              return (
                <Button
                  key={`${transition.type}-${index}`}
                  variant={index === 0 ? 'primary' : 'outline'}
                  onClick={() => handleSelect(href)}
                >
                  {transition.label || href || transition.type}
                </Button>
              );
            })}
          </Inline>
        </Stack>
      </DialogBody>
    </Dialog.Root>
  );
};
