import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { usePortalContainer } from '@repo/shadow-dom';
import type * as React from 'react';

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot='tooltip-provider'
      delayDuration={delayDuration}
      {...props}
    />
  );
}

function Tooltip({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return (
    <TooltipProvider>
      <TooltipPrimitive.Root data-slot='tooltip' {...props} />
    </TooltipProvider>
  );
}

function TooltipTrigger({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot='tooltip-trigger' {...props} />;
}

const tooltipIn = keyframes`
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
`;

const tooltipOut = keyframes`
  from { opacity: 1; transform: scale(1); }
  to { opacity: 0; transform: scale(0.95); }
`;

const StyledTooltipContent = styled(TooltipPrimitive.Content)`
  z-index: 50;
  width: fit-content;
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 12px;
  line-height: 1.4;
  background-color: #616161;
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  text-wrap: balance;
  animation: ${tooltipIn} 0.1s ease-out;

  &[data-state='closed'] {
    animation: ${tooltipOut} 0.1s ease-in;
  }
`;

const StyledArrow = styled(TooltipPrimitive.Arrow)`
  fill: #616161;
`;

function TooltipContent({
  sideOffset = 4,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  const portalContainer = usePortalContainer();
  return (
    <TooltipPrimitive.Portal container={portalContainer}>
      <StyledTooltipContent data-slot='tooltip-content' sideOffset={sideOffset} {...props}>
        {children}
        <StyledArrow />
      </StyledTooltipContent>
    </TooltipPrimitive.Portal>
  );
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
