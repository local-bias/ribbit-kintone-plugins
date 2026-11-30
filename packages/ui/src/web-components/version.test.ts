import { describe, expect, it } from 'vitest';
import { DIALOG_TAG, MAJOR, TOAST_TAG, VERSION } from './version';

describe('version', () => {
  it('VERSION が semver 形式で MAJOR と一致する', () => {
    const major = Number(VERSION.split('.')[0]);
    expect(major).toBe(MAJOR);
  });

  // major を上げたのにタグを据え置くと、旧 major のコピーと同じタグを奪い合う。
  it('タグ名と MAJOR が一致する', () => {
    expect(DIALOG_TAG).toBe(`konomi-dialog-v${MAJOR}`);
    expect(TOAST_TAG).toBe(`konomi-toast-v${MAJOR}`);
  });
});
