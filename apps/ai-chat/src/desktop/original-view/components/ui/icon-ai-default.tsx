import { cn } from '@repo/utils';
import { Bot } from 'lucide-react';
import type { ComponentProps } from 'react';

export function IconAIDefault(props: ComponentProps<typeof Bot>) {
  const { className, ...rest } = props;
  return (
    <div
      className={cn(
        'rad:bg-muted rad:text-muted-foreground rad:p-[10%] rad:box-border rad:grid rad:place-items-center',
        className
      )}
    >
      <Bot {...rest} />
    </div>
  );
}
