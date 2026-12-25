import { describe, expect, it } from 'vitest';
import { cn } from './styles';

describe('cn', () => {
  it('条件クラスを結合し、競合する Tailwind クラスを後勝ちでマージする', () => {
    expect(cn('px-2', 'py-1', false && 'hidden', 'px-4')).toBe('py-1 px-4');
    expect(cn(['text-sm', null, undefined], { 'font-bold': true, italic: false })).toBe(
      'text-sm font-bold'
    );
  });
});
