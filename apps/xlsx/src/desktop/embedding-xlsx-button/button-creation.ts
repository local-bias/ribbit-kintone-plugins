import { css } from '@emotion/css';
import { resolvePresetLabel, resolveSingleButtonLabel } from '@/lib/presets';
import type { PluginCondition } from '@/schema/plugin-config';
import { computeFallbackPopoverPosition } from './popover-position';

const EXCEL_ICON_SVG = `
  <svg class="ribbit-xlsx-icon" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
    <g>
      <polygon
        points="388.032,45.654 388.032,83.077 474.573,83.077 474.573,428.961 388.032,428.961 388.032,466.388 512,466.388 512,45.654"
      ></polygon>
      <rect x="388.032" y="120.5" width="49.118" height="65.398"></rect>
      <rect x="388.032" y="223.321" width="49.118" height="65.397"></rect>
      <rect x="388.032" y="326.141" width="49.118" height="65.397"></rect>
      <path
        d="M365.768,6.654V6.502L0,47.382V464.61l365.768,40.887v-39.11v-37.427v-37.423v-65.397v-37.423v-65.397v-37.423
      V120.5V83.077V45.654V10.511l0.015-3.857H365.768z M166.588,213.232l0.042-0.069l0.092,0.149l30.311-51.083l0.982-1.637
      l36.441-1.686l12.022-0.575l6.45-0.225l-16.835,27.792l-39.06,64.369l-3.742,6.175l3.742,6.13l38.733,63.57l10.914,17.938
      l5.917,9.891l-18.141-0.838l-19.598-0.906l-17.771-0.967l-0.054-0.091l-30.311-51.593l-7.112,11.646l-22.781,37.374l-33.647-1.526
      l-15.707-0.788l53.846-89.838l-36.913-61.571l-17.41-29.185l49.084-2.242l23.527,38.314l4.809,7.812L166.588,213.232z"
      ></path>
    </g>
  </svg>
`;

const CHEVRON_DOWN_SVG = `
  <svg class="ribbit-xlsx-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="m6 9 6 6 6-6"></path>
  </svg>
`;

const SPINNER_HTML = `
  <span class="ribbit-xlsx-spinner" aria-hidden="true">
    <span></span>
    <span></span>
  </span>
`;

const containerClass = css`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-right: 8px;
  vertical-align: middle;
`;

const baseButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 48px;
  min-width: 48px;
  padding: 0;
  box-sizing: border-box;
  border: 1px solid #e3e7e8;
  border-radius: 0;
  background-color: #f7f9fa;
  color: #333333;
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition:
    color 0.2s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;

  &:hover:not(:disabled) {
    border-color: #3498db;
    color: #3498db;

    .ribbit-xlsx-icon {
      fill: #3498db;
    }

    .ribbit-xlsx-chevron {
      color: #3498db;
    }
  }

  &:active:not(:disabled) {
    background-color: #edf1f3;
  }

  &:focus-visible {
    outline: 2px solid #3498db;
    outline-offset: 2px;
  }

  &[aria-expanded='true'] {
    border-color: #3498db;
    background-color: #eef6fc;
    color: #3498db;

    .ribbit-xlsx-icon {
      fill: #3498db;
    }

    .ribbit-xlsx-chevron {
      color: #3498db;
      transform: rotate(180deg);
    }
  }

  &:disabled {
    cursor: wait;
    color: #999999;
    opacity: 0.85;
  }

  .ribbit-xlsx-icon-slot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 30px;
    height: 30px;
  }

  .ribbit-xlsx-icon {
    display: block;
    width: 30px;
    height: 30px;
    fill: #a8a8a8;
    transition: fill 0.2s ease;
  }

  .ribbit-xlsx-chevron {
    display: block;
    width: 14px;
    height: 14px;
    color: #777777;
    flex: none;
    transition:
      transform 0.15s ease,
      color 0.2s ease;
  }

  .ribbit-xlsx-label {
    display: inline-block;
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ribbit-xlsx-spinner {
    display: none;
    width: 24px;
    height: 24px;
    position: relative;

    > span {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      background-color: #3498dbaa;
      opacity: 0.6;
      position: absolute;
      inset: 0;
      animation: ribbit-xlsx-bounce 2s infinite ease-in-out;

      &:last-of-type {
        animation-delay: -1s;
      }
    }
  }

  &[data-loading='true'] {
    .ribbit-xlsx-icon {
      display: none;
    }

    .ribbit-xlsx-spinner {
      display: block;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    .ribbit-xlsx-icon,
    .ribbit-xlsx-chevron {
      transition: none;
    }
  }

  @keyframes ribbit-xlsx-bounce {
    0%,
    100% {
      transform: scale(0);
    }
    50% {
      transform: scale(1);
    }
  }
`;

const labeledButtonClass = css`
  padding: 0 16px 0 12px;

  .ribbit-xlsx-icon-slot {
    width: 22px;
    height: 22px;
  }

  .ribbit-xlsx-icon {
    width: 22px;
    height: 22px;
  }

  .ribbit-xlsx-spinner {
    width: 20px;
    height: 20px;
  }
`;

const dropdownTriggerClass = css`
  padding: 0 10px 0 12px;
  gap: 6px;

  .ribbit-xlsx-icon-slot {
    width: 26px;
    height: 26px;
  }

  .ribbit-xlsx-icon {
    width: 26px;
    height: 26px;
  }

  .ribbit-xlsx-spinner {
    width: 22px;
    height: 22px;
  }
`;

const menuPopoverClass = css`
  padding: 4px;
  border: 1px solid #d4d7d7;
  border-radius: 4px;
  background-color: #ffffff;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  min-width: 200px;
  max-width: min(320px, calc(100vw - 16px));
  max-height: min(360px, 60vh);
  overflow-y: auto;
  box-sizing: border-box;
  z-index: 10000;

  @supports (position-area: block-end) {
    inset: auto;
    margin: 0;
    margin-block-start: 4px;
    position-area: block-end span-inline-end;
    position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
  }

  @supports not (position-area: block-end) {
    position: fixed;
    inset: auto;
    margin: 0;
  }

  @supports selector(:popover-open) {
    @media (prefers-reduced-motion: no-preference) {
      opacity: 0;
      translate: 0 -0.25rem;
      transition: opacity, translate, display, overlay;
      transition-duration: 0.15s;
      transition-behavior: allow-discrete;

      &:popover-open {
        opacity: 1;
        translate: 0 0;
        transition-duration: 0.1s;

        @starting-style {
          opacity: 0;
          translate: 0 -0.25rem;
        }
      }
    }
  }
`;

const menuGroupClass = css`
  display: flex;
  flex-direction: column;
  gap: 2px;

  > button {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 9px 12px;
    border: 0;
    border-radius: 3px;
    background-color: transparent;
    color: #1f2937;
    font-size: 13px;
    font-weight: 400;
    line-height: 1.4;
    text-align: left;
    word-break: break-word;
    cursor: pointer;
    box-sizing: border-box;

    &:hover:not(:disabled) {
      background-color: #eef6fc;
      color: #1d6fa5;

      .ribbit-xlsx-menu-icon {
        fill: #3498db;
      }
    }

    &:focus-visible {
      outline: 2px solid #3498db;
      outline-offset: -2px;
      background-color: #eef6fc;
      color: #1d6fa5;

      .ribbit-xlsx-menu-icon {
        fill: #3498db;
      }
    }

    &:disabled {
      opacity: 0.5;
      cursor: wait;
    }
  }

  .ribbit-xlsx-menu-icon {
    display: block;
    flex: none;
    width: 16px;
    height: 16px;
    fill: #9ca3af;
  }
`;

function createActionButton(options: {
  label: string | null;
  ariaLabel: string;
  title: string;
}): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = options.label ? `${baseButtonClass} ${labeledButtonClass}` : baseButtonClass;
  button.setAttribute('aria-label', options.ariaLabel);
  button.title = options.title;

  const iconSlot = document.createElement('span');
  iconSlot.className = 'ribbit-xlsx-icon-slot';
  iconSlot.innerHTML = `${EXCEL_ICON_SVG}${SPINNER_HTML}`;
  button.append(iconSlot);

  if (options.label) {
    const labelEl = document.createElement('span');
    labelEl.className = 'ribbit-xlsx-label';
    labelEl.textContent = options.label;
    button.append(labelEl);
  }

  return button;
}

function setButtonLoading(button: HTMLButtonElement, loading: boolean) {
  button.disabled = loading;
  if (loading) {
    button.dataset.loading = 'true';
    button.setAttribute('aria-busy', 'true');
  } else {
    delete button.dataset.loading;
    button.removeAttribute('aria-busy');
  }
}

export type PresetWidget = {
  element: HTMLElement;
  cleanup: () => void;
};

/**
 * 単一プリセット用のボタンを作成します。
 */
export function createSingleButtonWidget(params: {
  containerId: string;
  condition: PluginCondition;
  onDownload: (condition: PluginCondition) => Promise<void>;
}): PresetWidget {
  const { containerId, condition, onDownload } = params;
  const container = document.createElement('div');
  container.id = containerId;
  container.className = containerClass;

  const visibleLabel = resolveSingleButtonLabel(condition);
  const accessibleName = visibleLabel
    ? `${visibleLabel}（Excelファイルをダウンロード）`
    : 'Excelファイルをダウンロード';

  const button = createActionButton({
    label: visibleLabel,
    ariaLabel: accessibleName,
    title: visibleLabel ?? 'Excelファイルをダウンロード',
  });

  button.addEventListener('click', async () => {
    setButtonLoading(button, true);
    try {
      await onDownload(condition);
    } finally {
      setButtonLoading(button, false);
    }
  });

  container.append(button);

  return {
    element: container,
    cleanup: () => {
      container.remove();
    },
  };
}

/**
 * 複数プリセットを横並びのボタンとして表示するウィジェットを作成します。
 */
export function createButtonGroupWidget(params: {
  containerId: string;
  conditions: PluginCondition[];
  onDownload: (condition: PluginCondition) => Promise<void>;
}): PresetWidget {
  const { containerId, conditions, onDownload } = params;
  const container = document.createElement('div');
  container.id = containerId;
  container.className = containerClass;

  const buttons: HTMLButtonElement[] = [];

  conditions.forEach((condition, index) => {
    const label = resolvePresetLabel(condition, index);
    const button = createActionButton({
      label,
      ariaLabel: `${label}（Excelファイルをダウンロード）`,
      title: `${label}をExcel出力`,
    });

    button.addEventListener('click', async () => {
      for (const b of buttons) {
        b.disabled = true;
      }
      setButtonLoading(button, true);
      try {
        await onDownload(condition);
      } finally {
        setButtonLoading(button, false);
        for (const b of buttons) {
          b.disabled = false;
        }
      }
    });

    buttons.push(button);
    container.append(button);
  });

  return {
    element: container,
    cleanup: () => {
      container.remove();
    },
  };
}

/**
 * 複数プリセットをドロップダウンメニュー（Popover + Focusgroup）で選択するウィジェットを作成します。
 */
export function createDropdownWidget(params: {
  containerId: string;
  conditions: PluginCondition[];
  onDownload: (condition: PluginCondition) => Promise<void>;
}): PresetWidget {
  const { containerId, conditions, onDownload } = params;
  const abortController = new AbortController();
  const { signal } = abortController;

  const triggerId = `${containerId}-trigger`;
  const popoverId = `${containerId}-menu`;

  const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');
  const supportsInvokerCommands = 'commandForElement' in HTMLButtonElement.prototype;
  const supportsFocusGroup = 'focusGroup' in HTMLElement.prototype;
  const supportsAnchorPositioning =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('position-area: block-end');
  const supportsImplicitToggleSource =
    typeof ToggleEvent !== 'undefined' && 'source' in ToggleEvent.prototype;

  const container = document.createElement('div');
  container.id = containerId;
  container.className = containerClass;

  const trigger = document.createElement('button');
  trigger.id = triggerId;
  trigger.type = 'button';
  trigger.className = `${baseButtonClass} ${dropdownTriggerClass}`;
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-label', 'Excel出力プリセットを選択');
  trigger.title = 'Excel出力プリセットを選択';

  if (supportsInvokerCommands && supportsPopover) {
    trigger.setAttribute('commandfor', popoverId);
    trigger.setAttribute('command', 'toggle-popover');
  } else if (supportsPopover) {
    trigger.setAttribute('popovertarget', popoverId);
  }

  const iconSlot = document.createElement('span');
  iconSlot.className = 'ribbit-xlsx-icon-slot';
  iconSlot.innerHTML = `${EXCEL_ICON_SVG}${SPINNER_HTML}`;

  const chevronWrapper = document.createElement('span');
  chevronWrapper.innerHTML = CHEVRON_DOWN_SVG;
  const chevronSvg = chevronWrapper.firstElementChild;

  trigger.append(iconSlot);
  if (chevronSvg) {
    trigger.append(chevronSvg);
  }

  // Popover は trigger の直後に配置し、ブラウザによる暗黙の aria-details 付与を避ける
  const popover = document.createElement('div');
  popover.id = popoverId;
  popover.className = menuPopoverClass;
  if (supportsPopover) {
    popover.setAttribute('popover', 'auto');
  } else {
    popover.hidden = true;
  }

  if (supportsAnchorPositioning && !supportsImplicitToggleSource) {
    const anchorName = `--${containerId}-trigger`;
    trigger.style.setProperty('anchor-name', anchorName);
    popover.style.setProperty('position-anchor', anchorName);
  }

  // focusgroup は popover 自体ではなく内側の要素に配置する
  const menuGroup = document.createElement('div');
  menuGroup.className = menuGroupClass;
  menuGroup.setAttribute('focusgroup', 'menu nomemory');
  menuGroup.setAttribute('aria-labelledby', triggerId);

  if (!supportsFocusGroup) {
    menuGroup.setAttribute('role', 'menu');
  }

  let isManualOpen = false;
  const enterOnOpen = new WeakSet<HTMLElement>();

  const isMenuOpen = (): boolean => {
    if (supportsPopover) {
      return popover.matches(':popover-open');
    }
    return isManualOpen;
  };

  const getEnabledItems = (): HTMLButtonElement[] =>
    Array.from(menuGroup.querySelectorAll<HTMLButtonElement>('button')).filter(
      (item) => !item.disabled && item.getAttribute('aria-disabled') !== 'true'
    );

  const positionFallback = () => {
    if (supportsAnchorPositioning) {
      return;
    }
    const triggerRect = trigger.getBoundingClientRect();
    const menuRect = popover.getBoundingClientRect();
    const { top, left } = computeFallbackPopoverPosition(
      triggerRect,
      { width: menuRect.width || 220, height: menuRect.height || 160 },
      { width: window.innerWidth, height: window.innerHeight }
    );
    popover.style.top = `${top}px`;
    popover.style.left = `${left}px`;
  };

  const closeMenu = () => {
    if (!isMenuOpen()) {
      return;
    }
    if (supportsPopover) {
      popover.hidePopover();
    } else {
      isManualOpen = false;
      popover.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    }
  };

  const openMenuManual = () => {
    isManualOpen = true;
    popover.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    positionFallback();
    if (enterOnOpen.has(popover)) {
      enterOnOpen.delete(popover);
      getEnabledItems()[0]?.focus({ preventScroll: true });
    } else {
      trigger.focus({ preventScroll: true });
    }
  };

  const runPresetDownload = async (condition: PluginCondition) => {
    setButtonLoading(trigger, true);
    try {
      await onDownload(condition);
    } finally {
      setButtonLoading(trigger, false);
    }
  };

  conditions.forEach((condition, index) => {
    const item = document.createElement('button');
    item.type = 'button';
    if (!supportsFocusGroup) {
      item.setAttribute('role', 'menuitem');
    }

    const itemIconWrapper = document.createElement('span');
    itemIconWrapper.innerHTML = EXCEL_ICON_SVG.replace('ribbit-xlsx-icon', 'ribbit-xlsx-menu-icon');
    const itemIcon = itemIconWrapper.firstElementChild;
    if (itemIcon) {
      item.append(itemIcon);
    }

    const labelSpan = document.createElement('span');
    labelSpan.textContent = resolvePresetLabel(condition, index);
    item.append(labelSpan);

    item.addEventListener(
      'pointermove',
      () => {
        if (!item.disabled && document.activeElement !== item) {
          item.focus({ preventScroll: true });
        }
      },
      { signal }
    );

    item.addEventListener(
      'click',
      () => {
        closeMenu();
        trigger.focus({ preventScroll: true });
        void runPresetDownload(condition);
      },
      { signal }
    );

    menuGroup.append(item);
  });

  popover.append(menuGroup);
  container.append(trigger, popover);

  // ポインター押下で余計なフォーカスリングが出ないよう制御し、toggle 側で trigger にフォーカスを保つ
  trigger.addEventListener(
    'pointerdown',
    (event) => {
      event.preventDefault();
    },
    { signal }
  );

  trigger.addEventListener(
    'keydown',
    (event) => {
      if (trigger.disabled) {
        return;
      }
      if ((event.key === 'Enter' || event.key === ' ') && !isMenuOpen()) {
        enterOnOpen.add(popover);
        return;
      }
      if (event.key === 'Escape' && isMenuOpen()) {
        event.preventDefault();
        closeMenu();
        trigger.focus({ preventScroll: true });
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (isMenuOpen()) {
          getEnabledItems()[0]?.focus({ preventScroll: true });
        } else {
          enterOnOpen.add(popover);
          trigger.click();
        }
      }
    },
    { signal }
  );

  if (supportsPopover) {
    popover.addEventListener(
      'toggle',
      (event) => {
        const toggleEvent = event as ToggleEvent;
        const opened = toggleEvent.newState === 'open';
        trigger.setAttribute('aria-expanded', String(opened));
        if (opened) {
          positionFallback();
          if (enterOnOpen.has(popover)) {
            enterOnOpen.delete(popover);
            getEnabledItems()[0]?.focus({ preventScroll: true });
          } else {
            trigger.focus({ preventScroll: true });
          }
        }
      },
      { signal }
    );
  } else {
    trigger.addEventListener(
      'click',
      () => {
        if (trigger.disabled) {
          return;
        }
        if (isMenuOpen()) {
          closeMenu();
        } else {
          openMenuManual();
        }
      },
      { signal }
    );

    document.addEventListener(
      'pointerdown',
      (event) => {
        if (!isMenuOpen()) {
          return;
        }
        const target = event.target as Node | null;
        if (target && !container.contains(target)) {
          closeMenu();
        }
      },
      { signal }
    );
  }

  // focusgroup 非対応ブラウザ向けの ArrowDown / ArrowUp フォールバック
  if (!supportsFocusGroup) {
    menuGroup.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
          return;
        }
        const items = getEnabledItems();
        if (!items.length) {
          return;
        }
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        if (current < 0) {
          return;
        }
        const next = (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
        event.preventDefault();
        event.stopImmediatePropagation();
        items[next]?.focus({ preventScroll: true });
      },
      { capture: true, signal }
    );
  }

  // Home / End / Escape / Tab はネイティブ focusgroup 環境も含めスクリプトで制御
  menuGroup.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Home' || event.key === 'End') {
        const items = getEnabledItems();
        if (!items.length) {
          return;
        }
        event.preventDefault();
        const target = event.key === 'Home' ? items[0] : items[items.length - 1];
        target?.focus({ preventScroll: true });
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
        trigger.focus({ preventScroll: true });
        return;
      }

      if (event.key === 'Tab') {
        closeMenu();
        trigger.focus({ preventScroll: true });
      }
    },
    { signal }
  );

  // メニュー外へフォーカスが移動したら閉じる
  document.addEventListener(
    'focusin',
    (event) => {
      if (!isMenuOpen()) {
        return;
      }
      const target = event.target as Node | null;
      if (target && !trigger.contains(target) && !popover.contains(target)) {
        closeMenu();
      }
    },
    { signal }
  );

  if (!supportsAnchorPositioning) {
    const repositionIfOpen = () => {
      if (isMenuOpen()) {
        positionFallback();
      }
    };
    window.addEventListener('resize', repositionIfOpen, { passive: true, signal });
    window.addEventListener('scroll', repositionIfOpen, { passive: true, capture: true, signal });
  }

  return {
    element: container,
    cleanup: () => {
      abortController.abort();
      container.remove();
    },
  };
}
