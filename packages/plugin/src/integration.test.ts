import { describe, expect, it, vi } from 'vitest';
import {
  dispatchPluginIntegrationEvent,
  getPluginIntegrationApi,
  getPluginIntegrationEventName,
  isSafeKintoneFileKey,
  normalizeKintoneFileParams,
  normalizeKintoneFileTargetParams,
  type PluginIntegrationReadyEventDetail,
  registerPluginIntegration,
  subscribePluginIntegration,
} from './integration';

type SampleApi = Readonly<{
  version: 1;
  ping: (value: string) => boolean;
}>;

describe('@repo/plugin integration infrastructure', () => {
  describe('getPluginIntegrationEventName', () => {
    it('標準プレフィックス付きイベント名を組み立てる', () => {
      expect(getPluginIntegrationEventName('zip-preview', 'open')).toBe(
        'ribbit-kintone-plugin-zip-preview:open'
      );
      expect(getPluginIntegrationEventName('attachment-preview', 'ready')).toBe(
        'ribbit-kintone-plugin-attachment-preview:ready'
      );
    });
  });

  describe('ファイル連携バリデータ', () => {
    it('isSafeKintoneFileKey が安全な fileKey のみ許可する', () => {
      expect(isSafeKintoneFileKey('20261203090000-abc_123')).toBe(true);
      expect(isSafeKintoneFileKey('')).toBe(false);
      expect(isSafeKintoneFileKey(' abc')).toBe(false);
      expect(isSafeKintoneFileKey('abc&x=1')).toBe(false);
      expect(isSafeKintoneFileKey('abc#frag')).toBe(false);
      expect(isSafeKintoneFileKey('abc?q=1')).toBe(false);
      expect(isSafeKintoneFileKey('../etc')).toBe(false);
      expect(isSafeKintoneFileKey('a\\b')).toBe(false);
      expect(isSafeKintoneFileKey('a\x00b')).toBe(false);
      expect(isSafeKintoneFileKey(42)).toBe(false);
    });

    it('normalizeKintoneFileParams が正常入力をトリムし不正入力を null にする', () => {
      expect(
        normalizeKintoneFileParams({
          fileKey: 'fk-1',
          fileName: '  archive.zip  ',
          contentType: '  application/zip  ',
        })
      ).toEqual({
        fileKey: 'fk-1',
        fileName: 'archive.zip',
        contentType: 'application/zip',
      });

      expect(
        normalizeKintoneFileParams({ fileKey: 'fk-1', fileName: 'a.zip', contentType: '  ' })
      ).toEqual({
        fileKey: 'fk-1',
        fileName: 'a.zip',
      });

      expect(normalizeKintoneFileParams(null)).toBeNull();
      expect(normalizeKintoneFileParams({ fileKey: '', fileName: 'a.zip' })).toBeNull();
      expect(normalizeKintoneFileParams({ fileKey: 'fk-1', fileName: '   ' })).toBeNull();
      expect(
        normalizeKintoneFileParams({ fileKey: 'fk-1', fileName: 'a.zip', contentType: 123 })
      ).toBeNull();
    });

    it('normalizeKintoneFileTargetParams が正常入力をトリムし不正入力を null にする', () => {
      expect(normalizeKintoneFileTargetParams({ fileName: ' test.zip ' })).toEqual({
        fileName: 'test.zip',
      });
      expect(normalizeKintoneFileTargetParams(null)).toBeNull();
      expect(normalizeKintoneFileTargetParams({ fileName: '' })).toBeNull();
      expect(normalizeKintoneFileTargetParams({ fileName: 'a.zip', contentType: true })).toBeNull();
    });
  });

  describe('registerPluginIntegration / dispatch / subscribe', () => {
    it('API を freeze 保護して公開し、ready イベント発火・CustomEvent 受理・unregister まで動作する', () => {
      const target = new EventTarget();
      const readyDetails: PluginIntegrationReadyEventDetail<SampleApi>[] = [];
      target.addEventListener(getPluginIntegrationEventName('sample', 'ready'), (event) => {
        readyDetails.push(
          (event as CustomEvent<PluginIntegrationReadyEventDetail<SampleApi>>).detail
        );
      });

      const received: string[] = [];
      const ping = (value: string) => {
        if (!value) return false;
        received.push(value);
        return true;
      };
      const handle = registerPluginIntegration<SampleApi>({
        pluginKey: 'sample',
        globalKey: 'ribbitKintoneSample',
        targetWindow: target,
        api: {
          version: 1,
          ping,
        },
        events: {
          ping: (detail) => {
            const value =
              typeof detail === 'object' && detail !== null && 'value' in detail
                ? (detail as { value: unknown }).value
                : '';
            return typeof value === 'string' && ping(value);
          },
        },
      });

      const resolved = getPluginIntegrationApi<SampleApi>('ribbitKintoneSample', target);
      expect(resolved).toBe(handle.api);
      expect(Object.isFrozen(resolved)).toBe(true);
      expect(Object.getOwnPropertyDescriptor(target, 'ribbitKintoneSample')?.writable).toBe(false);
      expect(readyDetails).toEqual([{ version: 1, api: handle.api }]);

      // 受理されるイベントは true を返す
      expect(
        dispatchPluginIntegrationEvent({
          pluginKey: 'sample',
          action: 'ping',
          detail: { value: 'hello' },
          targetWindow: target,
        })
      ).toBe(true);
      expect(received).toEqual(['hello']);

      // 拒否されるイベントは false を返す
      expect(
        dispatchPluginIntegrationEvent({
          pluginKey: 'sample',
          action: 'ping',
          detail: { value: '' },
          targetWindow: target,
        })
      ).toBe(false);

      // unregister でグローバルとリスナーが解除される
      handle.unregister();
      expect(getPluginIntegrationApi<SampleApi>('ribbitKintoneSample', target)).toBeUndefined();
      expect(
        dispatchPluginIntegrationEvent({
          pluginKey: 'sample',
          action: 'ping',
          detail: { value: 'after' },
          targetWindow: target,
        })
      ).toBe(false);
    });

    it('同一 targetWindow への重複登録は既存ハンドルを返し二重発火しない', () => {
      const target = new EventTarget();
      const handler1 = vi.fn(() => true);
      const handler2 = vi.fn(() => true);

      const handle1 = registerPluginIntegration({
        pluginKey: 'dup-test',
        globalKey: 'ribbitKintoneDupTest',
        targetWindow: target,
        api: { version: 1 },
        events: { run: handler1 },
      });
      const handle2 = registerPluginIntegration({
        pluginKey: 'dup-test',
        globalKey: 'ribbitKintoneDupTest',
        targetWindow: target,
        api: { version: 1 },
        events: { run: handler2 },
      });

      expect(handle2).toBe(handle1);

      dispatchPluginIntegrationEvent({
        pluginKey: 'dup-test',
        action: 'run',
        targetWindow: target,
      });

      expect(handler1).toHaveBeenCalledTimes(1);
      expect(handler2).not.toHaveBeenCalled();

      handle1.unregister();
    });

    it('subscribePluginIntegration は既登録なら即時、未登録なら ready 発火時に 1 回通知する', () => {
      const target = new EventTarget();
      const onReadyBefore = vi.fn();
      const unsubscribeBefore = subscribePluginIntegration<SampleApi>({
        pluginKey: 'late-plugin',
        globalKey: 'ribbitKintoneLatePlugin',
        targetWindow: target,
        onReady: onReadyBefore,
      });
      expect(onReadyBefore).not.toHaveBeenCalled();

      const handle = registerPluginIntegration<SampleApi>({
        pluginKey: 'late-plugin',
        globalKey: 'ribbitKintoneLatePlugin',
        targetWindow: target,
        api: { version: 1, ping: () => true },
      });

      expect(onReadyBefore).toHaveBeenCalledTimes(1);
      expect(onReadyBefore).toHaveBeenCalledWith(handle.api);
      unsubscribeBefore();

      // 既登録後の subscribe は同期で呼ばれる
      const onReadyAfter = vi.fn();
      subscribePluginIntegration<SampleApi>({
        pluginKey: 'late-plugin',
        globalKey: 'ribbitKintoneLatePlugin',
        targetWindow: target,
        onReady: onReadyAfter,
      });
      expect(onReadyAfter).toHaveBeenCalledTimes(1);
      expect(onReadyAfter).toHaveBeenCalledWith(handle.api);

      handle.unregister();
    });

    it('subscribePluginIntegration の解除後は ready が発火しても通知されない', () => {
      const target = new EventTarget();
      const onReady = vi.fn();
      const unsubscribe = subscribePluginIntegration<SampleApi>({
        pluginKey: 'cancel-sub',
        globalKey: 'ribbitKintoneCancelSub',
        targetWindow: target,
        onReady,
      });
      unsubscribe();

      const handle = registerPluginIntegration<SampleApi>({
        pluginKey: 'cancel-sub',
        globalKey: 'ribbitKintoneCancelSub',
        targetWindow: target,
        api: { version: 1, ping: () => true },
      });
      expect(onReady).not.toHaveBeenCalled();

      handle.unregister();
    });

    it('不正な ready イベントを無視し、後続の正規登録時に 1 回だけ通知する', () => {
      const target = new EventTarget();
      const onReady = vi.fn();
      const readyEventName = getPluginIntegrationEventName('malformed-ready', 'ready');

      subscribePluginIntegration<SampleApi>({
        pluginKey: 'malformed-ready',
        globalKey: 'ribbitKintoneMalformedReady',
        targetWindow: target,
        onReady,
      });

      // 不正な detail や version 欠落 api では通知されず購読も維持される
      target.dispatchEvent(new CustomEvent(readyEventName, { detail: null }));
      target.dispatchEvent(new CustomEvent(readyEventName, { detail: { api: {} } }));
      expect(onReady).not.toHaveBeenCalled();

      const handle = registerPluginIntegration<SampleApi>({
        pluginKey: 'malformed-ready',
        globalKey: 'ribbitKintoneMalformedReady',
        targetWindow: target,
        api: { version: 1, ping: () => true },
      });
      expect(onReady).toHaveBeenCalledTimes(1);
      expect(onReady).toHaveBeenCalledWith(handle.api);

      // 一度通知された後は追加の ready イベントに反応しない
      target.dispatchEvent(new CustomEvent(readyEventName, { detail: { api: handle.api } }));
      expect(onReady).toHaveBeenCalledTimes(1);

      handle.unregister();
    });
  });
});
