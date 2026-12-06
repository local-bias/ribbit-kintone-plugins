import { css } from '@emotion/css';
import styled from '@emotion/styled';
import { isMobile } from '@konomi-app/kintone-utilities';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@repo/ui';
import { Provider, useAtomValue } from 'jotai';
import { type FC, useMemo } from 'react';
import { TooltipHtmlContent } from '@/lib/components/tooltip-html-content';
import { sanitizeMaxWidth } from '@/lib/plugin';
import { getTooltipContentHtml } from '@/lib/tooltip-content';
import type { PluginCondition, TooltipDesign, TooltipPlacement } from '@/schema/plugin-config';
import {
  focusStore,
  getFieldOpenAtom,
  setFocusTooltipOpen,
  TOOLTIP_FIELD_ATTR,
} from '../focus-tracker';
import TooltipEmojiContainer from './emoji';
import TooltipIconContainer from './icon';

type Props = {
  condition: PluginCondition;
  design: TooltipDesign;
  fieldId: string;
  supportsFocusTrigger: boolean;
  inline?: boolean;
};

type RadixSide = 'top' | 'bottom' | 'left' | 'right';

function toRadixSide(placement: TooltipPlacement): RadixSide | undefined {
  return placement === 'auto' ? undefined : placement;
}

const TriggerContainer = styled.span`
  position: relative;
  margin-left: 4px;

  &[data-inline] {
    display: inline-flex;

    > button {
      position: static;
      transform: none;
    }
  }
`;

const triggerStyles = `
  position: absolute;
  left: 0;
  top: 50%;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
  cursor: pointer;
  transform: translateY(-50%);
`;

const StyledPopoverTrigger = styled(PopoverTrigger)`
  ${triggerStyles}
`;

const StyledTooltipTrigger = styled(TooltipTrigger)`
  ${triggerStyles}
`;

function createPopoverContentClassName(design: TooltipDesign) {
  const safeMaxWidth = sanitizeMaxWidth(design.maxWidth);
  return css`
    width: fit-content !important;
    max-width: min(${safeMaxWidth + 28}px, calc(100vw - 32px));
    padding: 10px 14px !important;
    background-color: ${design.backgroundColor} !important;
    color: ${design.foregroundColor} !important;
    border: 1px solid rgb(0 0 0 / 12%) !important;
    box-shadow: 0 8px 24px rgb(0 0 0 / 16%) !important;
  `;
}

function createTooltipContentClassName(design: TooltipDesign) {
  return css`
    background-color: ${design.backgroundColor};
    color: ${design.foregroundColor};
    border: 1px solid rgb(0 0 0 / 12%);
    box-shadow: 0 4px 14px rgb(0 0 0 / 16%);

    svg {
      fill: ${design.backgroundColor};
      background-color: transparent;
    }
  `;
}

const TriggerVisual: FC<{ design: TooltipDesign }> = ({ design }) => (
  <>
    <TooltipIconContainer design={design} />
    <TooltipEmojiContainer design={design} />
  </>
);

const PopoverTooltipContainer: FC<{
  condition: PluginCondition;
  design: TooltipDesign;
  fieldId: string;
  inline?: boolean;
}> = ({ condition, design, fieldId, inline }) => {
  const tooltipHtml = getTooltipContentHtml(condition);
  const side = toRadixSide(design.placement);

  return (
    <TriggerContainer data-inline={inline ? '' : undefined}>
      <Popover>
        <StyledPopoverTrigger
          type='button'
          tabIndex={-1}
          // 見出しの title（省略された見出しの全文表示）がアイコン上に重ならないよう打ち消す
          title={inline ? '' : undefined}
          aria-label='ヒントを表示'
          onClick={(event) => event.stopPropagation()}
        >
          <TriggerVisual design={design} />
        </StyledPopoverTrigger>
        <PopoverContent
          {...{ [TOOLTIP_FIELD_ATTR]: fieldId }}
          tabIndex={-1}
          side={side}
          avoidCollisions
          className={createPopoverContentClassName(design)}
          style={{
            backgroundColor: design.backgroundColor,
            color: design.foregroundColor,
          }}
        >
          <TooltipHtmlContent html={tooltipHtml} maxWidth={design.maxWidth} />
        </PopoverContent>
      </Popover>
    </TriggerContainer>
  );
};

const FocusTooltipInner: FC<{
  condition: PluginCondition;
  design: TooltipDesign;
  fieldId: string;
}> = ({ condition, design, fieldId }) => {
  const tooltipHtml = getTooltipContentHtml(condition);
  const side = toRadixSide(design.placement);
  const openAtom = useMemo(() => getFieldOpenAtom(fieldId), [fieldId]);
  const open = useAtomValue(openAtom);

  return (
    <TriggerContainer>
      <Popover
        modal={false}
        open={open}
        onOpenChange={(nextOpen) => {
          setFocusTooltipOpen(fieldId, nextOpen);
        }}
      >
        <StyledPopoverTrigger
          {...{ [TOOLTIP_FIELD_ATTR]: fieldId }}
          type='button'
          tabIndex={-1}
          aria-label='ヒントを表示'
          onClick={(event) => event.stopPropagation()}
        >
          <TriggerVisual design={design} />
        </StyledPopoverTrigger>
        <PopoverContent
          {...{ [TOOLTIP_FIELD_ATTR]: fieldId }}
          tabIndex={-1}
          side={side}
          avoidCollisions
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            const target = event.target;
            if (target instanceof Element && target.closest(`.value-${CSS.escape(fieldId)}`)) {
              event.preventDefault();
            }
          }}
          className={createPopoverContentClassName(design)}
          style={{
            backgroundColor: design.backgroundColor,
            color: design.foregroundColor,
          }}
        >
          <TooltipHtmlContent html={tooltipHtml} maxWidth={design.maxWidth} />
        </PopoverContent>
      </Popover>
    </TriggerContainer>
  );
};

const FocusTooltipContainer: FC<{
  condition: PluginCondition;
  design: TooltipDesign;
  fieldId: string;
}> = (props) => (
  <Provider store={focusStore}>
    <FocusTooltipInner {...props} />
  </Provider>
);

const HoverTooltipContainer: FC<{
  condition: PluginCondition;
  design: TooltipDesign;
  inline?: boolean;
}> = ({ condition, design, inline }) => {
  const tooltipHtml = getTooltipContentHtml(condition);
  const side = toRadixSide(design.placement);

  return (
    <TooltipProvider>
      <TriggerContainer data-inline={inline ? '' : undefined}>
        <Tooltip delayDuration={0}>
          <StyledTooltipTrigger
            type='button'
            tabIndex={-1}
            // 見出しの title（省略された見出しの全文表示）がアイコン上に重ならないよう打ち消す
            title={inline ? '' : undefined}
            aria-label='ヒントを表示'
            onClick={(event) => event.stopPropagation()}
          >
            <TriggerVisual design={design} />
          </StyledTooltipTrigger>
          <TooltipContent
            side={side}
            avoidCollisions
            style={{
              backgroundColor: design.backgroundColor,
              color: design.foregroundColor,
            }}
            className={createTooltipContentClassName(design)}
          >
            <TooltipHtmlContent html={tooltipHtml} maxWidth={design.maxWidth} />
          </TooltipContent>
        </Tooltip>
      </TriggerContainer>
    </TooltipProvider>
  );
};

const TooltipContainer: FC<Props> = ({
  condition,
  design,
  fieldId,
  supportsFocusTrigger,
  inline,
}) => {
  if (
    isMobile() ||
    design.trigger === 'click' ||
    (design.trigger === 'focus' && !supportsFocusTrigger)
  ) {
    return (
      <PopoverTooltipContainer
        condition={condition}
        design={design}
        fieldId={fieldId}
        inline={inline}
      />
    );
  }

  if (design.trigger === 'focus') {
    return <FocusTooltipContainer condition={condition} design={design} fieldId={fieldId} />;
  }

  return <HoverTooltipContainer condition={condition} design={design} inline={inline} />;
};

export default TooltipContainer;
