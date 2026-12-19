import { SearchField, Tabs } from '@repo/design-system';
import { useCallback, useMemo, useState } from 'react';
import type { EmbeddableCandidate, EmbeddableItemType, EmbeddableTab } from './types';

interface CandidateDropdownProps {
  tabs: EmbeddableTab[];
  onSelect: (candidate: EmbeddableCandidate) => void;
}

function getCandidateKey(candidate: EmbeddableCandidate): string {
  return candidate.type === 'fieldCode' ? candidate.code : candidate.key;
}

function getCandidatePrimaryLabel(candidate: EmbeddableCandidate): string {
  return candidate.label;
}

function getCandidateSecondaryLabel(candidate: EmbeddableCandidate): string {
  return candidate.type === 'fieldCode'
    ? `コード: ${candidate.code}`
    : `プロパティ: ${candidate.key}`;
}

export function CandidateDropdown({ tabs, onSelect }: CandidateDropdownProps) {
  const [activeKey, setActiveKey] = useState<EmbeddableItemType>(tabs[0]?.key ?? 'fieldCode');
  const [search, setSearch] = useState('');

  const currentTab = tabs.find((tab) => tab.key === activeKey) ?? tabs[0];

  const filtered = useMemo(() => {
    if (!currentTab) return [];
    const q = search.toLowerCase();
    return currentTab.candidates.filter((c) => {
      if (c.type === 'fieldCode') {
        return c.label.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
      }
      return c.label.toLowerCase().includes(q) || c.key.toLowerCase().includes(q);
    });
  }, [currentTab, search]);

  const handleTabChange = useCallback((value: EmbeddableItemType) => {
    setActiveKey(value);
    setSearch('');
  }, []);

  if (tabs.length === 0 || !currentTab) return null;

  return (
    <div
      className='rb-embeddable-dropdown'
      // Prevent blur on outer elements - search bar overrides via stopPropagation
      onMouseDown={(e) => {
        e.preventDefault();
      }}
    >
      {/* Search bar - stopPropagation so the parent's preventDefault doesn't block focus */}
      <div
        className='px-3 pt-3 pb-1.5'
        onMouseDown={(e) => {
          e.stopPropagation();
        }}
      >
        <SearchField
          size='sm'
          width='full'
          placeholder='検索...'
          aria-label='候補を検索'
          value={search}
          onValueChange={setSearch}
        />
      </div>

      {/* Category tabs */}
      {tabs.length > 1 && (
        <div className='px-2'>
          <Tabs
            value={currentTab.key}
            onValueChange={handleTabChange}
            fullWidth
            size='sm'
            items={tabs.map((tab) => ({ value: tab.key, label: tab.label }))}
          />
        </div>
      )}

      {/* Candidates list */}
      <div role='listbox' className='flex-1 overflow-y-auto py-1'>
        {filtered.length === 0 ? (
          <div className='py-4 text-center text-sm text-fg-muted'>候補が見つかりません</div>
        ) : (
          filtered.map((candidate) => (
            <div
              key={getCandidateKey(candidate)}
              role='option'
              aria-selected={false}
              tabIndex={0}
              onClick={() => onSelect(candidate)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(candidate);
                }
              }}
              className='grid cursor-pointer px-3 py-2 text-left outline-none transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:shadow-focus-inset'
            >
              <span className='text-xs leading-[1.3] text-fg-muted'>
                {getCandidateSecondaryLabel(candidate)}
              </span>
              <span className='text-sm leading-[1.4] text-fg'>
                {getCandidatePrimaryLabel(candidate)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
