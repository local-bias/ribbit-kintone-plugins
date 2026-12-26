// @vitest-environment happy-dom
import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KanbanCard, KanbanColumnGroup } from '../hooks/use-kanban-layout';
import { collapsedLaneKeysAtom } from '../public-state';
import type { KanbanActions } from './kanban-actions';
import { FlatColumn, GroupedColumn } from './kanban-column';

const createActions = (): KanbanActions => ({
  openRecord: vi.fn(),
  editRecord: vi.fn(),
  deleteRecord: vi.fn(),
  duplicateRecord: vi.fn(),
  changeStatus: vi.fn(),
  addCard: vi.fn(),
  toggleLane: vi.fn(),
  dragStart: vi.fn(),
  dragOver: vi.fn(),
  dragLeave: vi.fn(),
  dragEnd: vi.fn(),
  drop: vi.fn(),
});

const card: KanbanCard = {
  id: '12',
  title: '見積書の送付',
  status: '進行中',
  groupValue: '',
  assignees: [],
  description: '',
  record: {},
  extraFields: [
    { label: '金額', value: '1000' },
    { label: '備考', value: '' },
  ],
  sortValue: Number.NaN,
  deadline: '',
  deadlineBucket: 'none',
  deadlineDaysLeft: null,
  priority: '',
  priorityColor: '',
};

const group: KanbanColumnGroup = {
  key: '進行中',
  label: '進行中',
  color: '#3b82f6',
  subColumns: [{ status: '進行中', statusLabel: '進行中', cards: [card] }],
  totalCards: 1,
};

const laneProps = {
  group,
  statusOptions: [{ key: '進行中', label: '進行中' }],
  isCardMovable: true,
  isStatusMovable: true,
  wipLimit: 3,
};

describe('kanban-column', () => {
  let container: HTMLElement;
  let root: Root;

  const render = (node: React.ReactNode) =>
    act(() => root.render(<Provider store={store}>{node}</Provider>));
  const findButton = (label: string) =>
    container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    store.set(collapsedLaneKeysAtom, []);
    vi.unstubAllGlobals();
  });

  it('カードをレコードへのリンクとして表示し、値のないフィールドは省く', () => {
    render(<FlatColumn {...laneProps} isCollapsed={false} actions={createActions()} />);

    expect(container.querySelector('article a')?.getAttribute('href')).toMatch(/show#record=12$/);
    expect(container.textContent).toContain('金額');
    expect(container.textContent).not.toContain('備考');
  });

  it('WIP 制限があるときは件数と上限を並べて表示する', () => {
    render(<FlatColumn {...laneProps} isCollapsed={false} actions={createActions()} />);
    expect(container.querySelector('header')?.textContent).toContain('1 / 3');
  });

  it('カードのボタンから操作メニューを開ける', () => {
    render(<FlatColumn {...laneProps} isCollapsed={false} actions={createActions()} />);

    act(() => findButton('カード操作メニュー')?.click());

    expect(container.querySelector('[role="menu"]')?.textContent).toContain('レコードを編集');
  });

  it('折りたたむとカードを隠して件数を残し、ドロップは引き続き受け付ける', () => {
    const actions = createActions();
    render(<FlatColumn {...laneProps} isCollapsed actions={actions} />);

    expect(container.querySelector('article')).toBeNull();
    expect(container.querySelector('header')?.textContent).toContain('進行中1');

    act(() => findButton('「進行中」を展開')?.click());
    expect(actions.toggleLane).toHaveBeenCalledWith('進行中');

    act(() => {
      container.querySelector('section')?.dispatchEvent(new Event('drop', { bubbles: true }));
    });
    expect(actions.drop).toHaveBeenCalledWith(expect.anything(), '進行中', '');
  });

  it('折りたたんでも WIP 制限の超過が分かる', () => {
    const exceeded: KanbanColumnGroup = {
      ...group,
      subColumns: [
        { status: '進行中', statusLabel: '進行中', cards: [card, { ...card, id: '13' }] },
      ],
      totalCards: 2,
    };
    const props = { ...laneProps, group: exceeded, wipLimit: 1, actions: createActions() };

    render(<FlatColumn {...props} isCollapsed />);
    expect(container.querySelector('header .text-warning-fg')?.textContent).toBe('2');

    render(<GroupedColumn {...props} isCollapsed />);
    expect(container.querySelector('[aria-label="WIP制限（1）を超えています"]')).not.toBeNull();
  });

  it('2階層ではグループごとに折りたためる', () => {
    const actions = createActions();
    const grouped = { ...group, key: '営業部', label: '営業部' };
    render(<GroupedColumn {...laneProps} group={grouped} isCollapsed={false} actions={actions} />);

    expect(container.querySelectorAll('article')).toHaveLength(1);
    act(() => findButton('「営業部」を折りたたむ')?.click());
    expect(actions.toggleLane).toHaveBeenCalledWith('営業部');

    render(<GroupedColumn {...laneProps} group={grouped} isCollapsed actions={actions} />);
    expect(container.querySelector('article')).toBeNull();
  });
});
