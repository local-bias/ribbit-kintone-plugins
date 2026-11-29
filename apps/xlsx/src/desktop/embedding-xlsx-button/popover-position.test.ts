import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeFallbackPopoverPosition } from './popover-position';

describe('computeFallbackPopoverPosition', () => {
  const viewport = { width: 1024, height: 768 };

  it('places popover below and aligned to trigger left when space is sufficient', () => {
    const pos = computeFallbackPopoverPosition(
      { top: 100, bottom: 148, left: 200, right: 260 },
      { width: 220, height: 150 },
      viewport
    );
    assert.deepEqual(pos, { top: 152, left: 200 });
  });

  it('flips above trigger when overflowing viewport bottom', () => {
    const pos = computeFallbackPopoverPosition(
      { top: 680, bottom: 728, left: 200, right: 260 },
      { width: 220, height: 150 },
      viewport
    );
    assert.deepEqual(pos, { top: 526, left: 200 });
  });

  it('flips inline to align right edge when overflowing viewport right', () => {
    const pos = computeFallbackPopoverPosition(
      { top: 100, bottom: 148, left: 900, right: 980 },
      { width: 220, height: 150 },
      viewport
    );
    assert.deepEqual(pos, { top: 152, left: 760 });
  });

  it('right-aligns cleanly on narrow viewports when right-aligned fits within margin', () => {
    const pos = computeFallbackPopoverPosition(
      { top: 10, bottom: 58, left: 300, right: 350 },
      { width: 320, height: 200 },
      { width: 375, height: 667 }
    );
    assert.deepEqual(pos, { top: 62, left: 30 });
  });

  it('clamps inside viewport margins when neither side alignment fits', () => {
    const pos = computeFallbackPopoverPosition(
      { top: 10, bottom: 58, left: 200, right: 250 },
      { width: 320, height: 200 },
      { width: 375, height: 667 }
    );
    assert.deepEqual(pos, { top: 62, left: 47 });
  });
});
