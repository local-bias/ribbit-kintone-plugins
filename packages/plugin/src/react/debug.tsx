import type { KintoneEventManager, kintoneAPI } from '@konomi-app/kintone-utilities';
import { Button } from '@mui/material';
import { store } from '@repo/jotai';
import { ComponentManager } from '@repo/kintone-react';
import JsonView from '@uiw/react-json-view';
import { type Atom, Provider, useAtomValue } from 'jotai';
import { type CSSProperties, useState } from 'react';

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

function ConditionItem<TCondition extends DebugCondition>({
  condition,
  getConditionLabel,
}: {
  condition: TCondition;
  getConditionLabel?: (condition: TCondition) => string;
}) {
  const label = getConditionLabel ? getConditionLabel(condition) : condition.id;
  return (
    <div>
      <details>
        <summary>
          <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#1f2937' }}>{label}</span>
        </summary>
        <JsonView value={{ ...condition }} />
      </details>
    </div>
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
    <div>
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

function PluginDebugApp<TCondition extends DebugCondition>({
  pluginConfigAtom,
  pluginName,
  getConditionLabel,
}: DebugAppProps<TCondition>) {
  const [shown, setShown] = useState(false);

  const panelStyle: CSSProperties & Record<string, string | number> = {
    transition: 'all 0.3s',
    opacity: shown ? 1 : 0,
    pointerEvents: shown ? 'auto' : 'none',
    position: 'fixed',
    right: 0,
    top: 0,
    zIndex: 40,
    background: 'rgba(255, 255, 255, 0.6)',
    backdropFilter: 'blur(4px)',
    color: '#1f2937',
    padding: '16px',
    overflow: 'auto',
    height: '100vh',
    '--w-rjv-background-color': 'transparent',
  };

  return (
    <Provider store={store}>
      <div>
        <div style={panelStyle}>
          <div style={{ boxSizing: 'border-box', padding: '16px', overflow: 'auto' }}>
            <div
              style={{
                marginBottom: '16px',
                fontSize: '14px',
                color: '#166534',
                fontWeight: 'bold',
              }}
            >
              Plugin Debug Menu
              <span style={{ fontSize: '12px' }}>(Not displayed in production)</span>
            </div>
            <DebugContent
              pluginConfigAtom={pluginConfigAtom}
              getConditionLabel={getConditionLabel}
            />
          </div>
        </div>
        <Button
          variant='contained'
          onClick={() => setShown((prev) => !prev)}
          color='warning'
          size='small'
          sx={{ position: 'fixed', right: 12, bottom: 12, zIndex: 50 }}
        >
          🐛 {pluginName}
        </Button>
      </div>
    </Provider>
  );
}

export type RegisterPluginDebugOptions<TCondition extends DebugCondition> = {
  manager: KintoneEventManager;
  pluginConfigAtom: Atom<{ conditions: TCondition[] }>;
  pluginName: string;
  isProd: boolean;
  getConditionLabel?: (condition: TCondition) => string;
  events?: readonly kintoneAPI.js.EventType[];
};

/**
 * 開発環境でのみ表示されるプラグイン設定デバッグパネルを kintone イベントへ登録する。
 */
export function registerPluginDebug<TCondition extends DebugCondition>(
  options: RegisterPluginDebugOptions<TCondition>
) {
  const {
    manager,
    pluginConfigAtom,
    pluginName,
    isProd,
    getConditionLabel,
    events = DEFAULT_DEBUG_EVENTS,
  } = options;
  if (isProd) {
    return;
  }

  const rootId = `plugin-debug-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;

  manager.add([...events], (event) => {
    ComponentManager.getInstance().renderComponent({
      id: rootId,
      component: (
        <PluginDebugApp
          pluginConfigAtom={pluginConfigAtom}
          pluginName={pluginName}
          getConditionLabel={getConditionLabel}
        />
      ),
    });
    return event;
  });
}
