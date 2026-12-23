// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { applyDesktopMountSpacing, DESKTOP_MOUNT_HOST_MARGINS } from './mount-spacing';

describe('desktop mount spacing', () => {
  it('詳細画面ヘッダーでは上下・左右の余白と中央揃えを設定する', () => {
    const host = document.createElement('div');
    applyDesktopMountSpacing(host, 'detail-header');
    expect(host.style.margin).toBe(DESKTOP_MOUNT_HOST_MARGINS['detail-header']);
    expect(host.style.verticalAlign).toBe('middle');
  });

  it('詳細画面スペースフィールドでは全周余白を設定する', () => {
    const host = document.createElement('div');
    applyDesktopMountSpacing(host, 'detail-space');
    expect(host.style.margin).toBe(DESKTOP_MOUNT_HOST_MARGINS['detail-space']);
    expect(host.style.verticalAlign).toBe('middle');
  });

  it('一覧画面ヘッダーではツールバー高さを押し広げない左右余白のみ設定する', () => {
    const host = document.createElement('div');
    applyDesktopMountSpacing(host, 'index-header');
    expect(host.style.margin).toBe(DESKTOP_MOUNT_HOST_MARGINS['index-header']);
    expect(host.style.verticalAlign).toBe('middle');
  });
});
