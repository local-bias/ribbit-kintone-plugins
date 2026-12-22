import { describe, expect, it } from 'vitest';
import { calculateAge } from '@/lib/age';
import {
  type AnyPluginConfig,
  createConfig,
  getNewCondition,
  migrateConfig,
} from './plugin-config';

describe('age plugin-config', () => {
  it('デフォルト設定を生成できる', () => {
    const config = createConfig();
    expect(config.version).toBe(3);
    expect(config.conditions).toHaveLength(1);
    expect(config.conditions[0]?.id).toBeTruthy();
    expect(config.conditions[0]?.isUpdateOnSave).toBe(false);
  });

  it('V1 設定を V3 へマイグレーションできる', () => {
    const v1: AnyPluginConfig = {
      version: 1,
      rows: [{ src: 'birthday', dst: 'age', updates: true }],
    };
    const migrated = migrateConfig(v1);
    expect(migrated.version).toBe(3);
    expect(migrated.conditions).toHaveLength(1);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.srcFieldCode).toBe('birthday');
    expect(migrated.conditions[0]?.dstFieldCode).toBe('age');
    expect(migrated.conditions[0]?.isUpdateOnSave).toBe(true);
  });

  it('V2 設定を V3 へマイグレーションできる', () => {
    const v2: AnyPluginConfig = {
      version: 2,
      conditions: [{ srcFieldCode: 'birth', dstFieldCode: 'years', isUpdateOnSave: false }],
    };
    const migrated = migrateConfig(v2);
    expect(migrated.version).toBe(3);
    expect(migrated.conditions[0]?.id).toBeTruthy();
    expect(migrated.conditions[0]?.srcFieldCode).toBe('birth');
    expect(migrated.conditions[0]?.dstFieldCode).toBe('years');
  });

  it('最新バージョン（V3）の設定をそのまま復元できる', () => {
    const condition = {
      ...getNewCondition(),
      srcFieldCode: 'birthday',
      dstFieldCode: 'age',
      isUpdateOnSave: true,
    };
    const migrated = migrateConfig({ version: 3, conditions: [condition] });
    expect(migrated.conditions[0]).toEqual(condition);
  });
});

describe('calculateAge', () => {
  it('誕生日前と誕生日当日以降で正しく満年齢を計算する', () => {
    const beforeBirthday = new Date(2026, 4, 10); // 2026-05-10
    const onBirthday = new Date(2026, 4, 15); // 2026-05-15
    const afterBirthday = new Date(2026, 4, 20); // 2026-05-20

    expect(calculateAge('2000-05-15', beforeBirthday)).toBe(25);
    expect(calculateAge('2000-05-15', onBirthday)).toBe(26);
    expect(calculateAge('2000-05-15', afterBirthday)).toBe(26);
  });

  it('日時文字列（DATETIME）でも年齢を計算できる', () => {
    const now = new Date(2026, 11, 22);
    expect(calculateAge('1990-06-01T09:00:00Z', now)).toBe(36);
  });

  it('不正な日付や空文字では null を返す', () => {
    const now = new Date(2026, 11, 22);
    expect(calculateAge('', now)).toBeNull();
    expect(calculateAge('invalid-date', now)).toBeNull();
    expect(calculateAge('2026-02-30', now)).toBeNull();
  });
});
