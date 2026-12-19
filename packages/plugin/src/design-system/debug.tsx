import type { KintoneEventManager, kintoneAPI } from '@konomi-app/kintone-utilities';
import { Button, Drawer } from '@repo/design-system';
import { lazyStyleSheet, renderShadowDesktop } from '@repo/design-system/shadow';
import { store } from '@repo/jotai/store';
import JsonView from '@uiw/react-json-view';
import { type Atom, Provider, useAtomValue } from 'jotai';
import { useState } from 'react';

const BugIcon = () => (
  <svg
    className='h-4 w-4'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth={1.75}
    strokeLinecap='round'
    strokeLinejoin='round'
    aria-hidden='true'
  >
    <path d='m8 2 1.88 1.88' />
    <path d='M14.12 3.88 16 2' />
    <path d='M9 7.13v-1a3.003 3.003 0 1 1 6 0v1' />
    <path d='M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6' />
    <path d='M12 20v-9' />
    <path d='M6.53 9C4.6 8.8 3 7.1 3 5' />
    <path d='M6 13H2' />
    <path d='M3 21c0-2.1 1.7-3.9 3.8-4' />
    <path d='M20.97 5c0 2.1-1.6 3.8-3.5 4' />
    <path d='M22 13h-4' />
    <path d='M17.2 17c2.1.1 3.8 1.9 3.8 4' />
  </svg>
);

type DebugCondition = { id: string } & Record<string, unknown>;

type DebugAppProps<TCondition extends DebugCondition> = {
  pluginConfigAtom: Atom<{ conditions: TCondition[] }>;
  pluginName: string;
  getConditionLabel?: (condition: TCondition) => string;
};

const DEFAULT_DEBUG_EVENTS = [
  'app.record.index.show',
  'app.record.detail.show',
  'app.record.create.show',
  'app.record.edit.show',
] as const;

const DEBUG_FALLBACK_CSS = `
  .rb-debug-fab { position: fixed; right: 12px; bottom: 12px; z-index: 9999; }
`;

function ConditionItem<TCondition extends DebugCondition>({
  condition,
  getConditionLabel,
}: {
  condition: TCondition;
  getConditionLabel?: (condition: TCondition) => string;
}) {
  const label = getConditionLabel ? getConditionLabel(condition) : condition.id;
  return (
    <details className='rounded-control border border-hairline bg-surface p-3'>
      <summary className='cursor-pointer text-sm font-semibold text-fg'>{label}</summary>
      <div className='mt-2 overflow-auto text-xs'>
        <JsonView value={{ ...condition }} />
      </div>
    </details>
  );
}

function DebugContent<TCondition extends DebugCondition>({
  pluginConfigAtom,
  getConditionLabel,
}: {
  pluginConfigAtom: Atom<{ conditions: TCondition[] }>;
  getConditionLabel?: (condition: TCondition) => string;
}) {
  const pluginConfig = useAtomValue(pluginConfigAtom);
  return (
    <div className='flex flex-col gap-3'>
      {pluginConfig.conditions.map((condition) => (
        <ConditionItem
          key={condition.id}
          condition={condition}
          getConditionLabel={getConditionLabel}
        />
      ))}
    </div>
  );
}

function DesignSystemDebugApp<TCondition extends DebugCondition>({
  pluginConfigAtom,
  pluginName,
  getConditionLabel,
}: DebugAppProps<TCondition>) {
  const [open, setOpen] = useState(false);

  return (
    <Provider store={store}>
      <div className='rb-debug-fab'>
        <Button variant='outline' size='sm' startIcon={<BugIcon />} onClick={() => setOpen(true)}>
          {pluginName}
        </Button>
      </div>
      <Drawer.Root open={open} onClose={() => setOpen(false)} side='right' size='md'>
        <Drawer.Header>
          <Drawer.Title>Plugin Debug Menu</Drawer.Title>
          <Drawer.Description>Not displayed in production ({pluginName})</Drawer.Description>
        </Drawer.Header>
        <Drawer.Body>
          <DebugContent pluginConfigAtom={pluginConfigAtom} getConditionLabel={getConditionLabel} />
        </Drawer.Body>
      </Drawer.Root>
    </Provider>
  );
}

export type RegisterDesignSystemPluginDebugOptions<TCondition extends DebugCondition> = {
  manager: KintoneEventManager;
  pluginConfigAtom: Atom<{ conditions: TCondition[] }>;
  pluginName: string;
  isProd: boolean;
  /** Shadow Root へ適用する CSS（通常はアプリ側の `?inline` CSS）。省略時は最小限の FAB 配置スタイルのみ適用され、Button / Drawer のスタイルは含まれない */
  css?: string;
  getConditionLabel?: (condition: TCondition) => string;
  events?: readonly kintoneAPI.js.EventType[];
};

/**
 * 開発環境でのみ表示される MUI/Emotion 非依存のプラグイン設定デバッグパネルを
 * Shadow Root + `@repo/design-system` で kintone イベントへ登録します。
 */
export function registerDesignSystemPluginDebug<TCondition extends DebugCondition>(
  options: RegisterDesignSystemPluginDebugOptions<TCondition>
) {
  const {
    manager,
    pluginConfigAtom,
    pluginName,
    isProd,
    css,
    getConditionLabel,
    events = DEFAULT_DEBUG_EVENTS,
  } = options;
  if (isProd) {
    return;
  }

  const rootId = `plugin-debug-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
  const getSheet = lazyStyleSheet(css ? `${css}\n${DEBUG_FALLBACK_CSS}` : DEBUG_FALLBACK_CSS);

  manager.add([...events], (event) => {
    const container =
      document.getElementById(rootId) ??
      (() => {
        const el = document.createElement('div');
        el.id = rootId;
        document.body.appendChild(el);
        return el;
      })();

    renderShadowDesktop(
      <DesignSystemDebugApp
        pluginConfigAtom={pluginConfigAtom}
        pluginName={pluginName}
        getConditionLabel={getConditionLabel}
      />,
      {
        container,
        key: rootId,
        styleSheets: [getSheet()],
        inlineHost: true,
      }
    );
    return event;
  });
}
