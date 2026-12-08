import { isMobile } from '@konomi-app/kintone-utilities';
import { Provider, useAtomValue } from 'jotai';
import { type FC, useMemo } from 'react';
import { TooltipPopup } from '@/components/tooltip-popup';
import { getTooltipContentHtml } from '@/lib/tooltip-content';
import type { PluginCondition, TooltipDesign } from '@/schema/plugin-config';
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

const TriggerVisual: FC<{ design: TooltipDesign }> = ({ design }) => (
  <>
    <TooltipIconContainer design={design} />
    <TooltipEmojiContainer design={design} />
  </>
);

const FocusTooltipInner: FC<{
  condition: PluginCondition;
  design: TooltipDesign;
  fieldId: string;
}> = ({ condition, design, fieldId }) => {
  const tooltipHtml = getTooltipContentHtml(condition);
  const openAtom = useMemo(() => getFieldOpenAtom(fieldId), [fieldId]);
  const open = useAtomValue(openAtom);

  return (
    <TooltipPopup
      mode='click'
      design={design}
      html={tooltipHtml}
      trigger={<TriggerVisual design={design} />}
      open={open}
      onOpenChange={(nextOpen) => setFocusTooltipOpen(fieldId, nextOpen)}
      tabIndex={-1}
      fieldAttrName={TOOLTIP_FIELD_ATTR}
      fieldAttrValue={fieldId}
      ignoreOutsideSelector={`.${CSS.escape(`value-${fieldId}`)}`}
      stopClickPropagation
    />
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

const TooltipContainer: FC<Props> = ({
  condition,
  design,
  fieldId,
  supportsFocusTrigger,
  inline,
}) => {
  const tooltipHtml = getTooltipContentHtml(condition);

  if (
    isMobile() ||
    design.trigger === 'click' ||
    (design.trigger === 'focus' && !supportsFocusTrigger)
  ) {
    return (
      <TooltipPopup
        mode='click'
        design={design}
        html={tooltipHtml}
        trigger={<TriggerVisual design={design} />}
        inline={inline}
        tabIndex={-1}
        // 見出しの title（省略された見出しの全文表示）がアイコン上に重ならないよう打ち消す
        title={inline ? '' : undefined}
        fieldAttrName={TOOLTIP_FIELD_ATTR}
        fieldAttrValue={fieldId}
        stopClickPropagation
      />
    );
  }

  if (design.trigger === 'focus') {
    return <FocusTooltipContainer condition={condition} design={design} fieldId={fieldId} />;
  }

  return (
    <TooltipPopup
      mode='hover'
      design={design}
      html={tooltipHtml}
      trigger={<TriggerVisual design={design} />}
      inline={inline}
      tabIndex={-1}
      title={inline ? '' : undefined}
      stopClickPropagation
    />
  );
};

export default TooltipContainer;
