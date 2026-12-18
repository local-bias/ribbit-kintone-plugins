import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Inline,
  Loader,
  SearchField,
  SegmentedControl,
  Stack,
} from '@repo/design-system';
import { Check, FilePlus2, RefreshCw } from 'lucide-react';
import { type FC, useMemo, useState } from 'react';
import type { TemplateRecord } from '@/lib/template-repository';
import type { OverwriteMode, TargetScope } from '@/schema/plugin-config';

export type TemplatePickerSelection = {
  template: TemplateRecord;
  overwriteMode: OverwriteMode;
};

type TemplatePickerDialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  actionLabel: string;
  actionKind: 'apply' | 'create';
  templates: readonly TemplateRecord[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
  targetScope: TargetScope;
  targetFieldCount?: number;
  initialOverwriteMode: OverwriteMode;
  showOverwriteToggle?: boolean;
  applyingRecordId?: string | null;
  onSelect: (selection: TemplatePickerSelection) => void | Promise<void>;
};

const OVERWRITE_OPTIONS = [
  { value: 'overwrite', label: '既存値を上書き' },
  { value: 'emptyOnly', label: '空欄のみ反映' },
] as const;

const PickerContent: FC<Omit<TemplatePickerDialogProps, 'open'>> = ({
  onClose,
  title,
  description,
  actionLabel,
  actionKind,
  templates,
  loading,
  error,
  onReload,
  targetScope,
  targetFieldCount,
  initialOverwriteMode,
  showOverwriteToggle = true,
  applyingRecordId = null,
  onSelect,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('__all__');
  const [overwriteMode, setOverwriteMode] = useState<OverwriteMode>(initialOverwriteMode);
  const applying = applyingRecordId !== null;

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of templates) {
      const cat = item.category.trim();
      if (cat) set.add(cat);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ja'));
  }, [templates]);

  const effectiveCategory =
    selectedCategory !== '__all__' && !categories.includes(selectedCategory)
      ? '__all__'
      : selectedCategory;

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLowerCase();
    return templates.filter((item) => {
      if (effectiveCategory !== '__all__' && item.category.trim() !== effectiveCategory) {
        return false;
      }
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.recordId.includes(query)
      );
    });
  }, [templates, search, effectiveCategory]);

  return (
    <>
      <Dialog.Header>
        <Dialog.Title>{title}</Dialog.Title>
        {description && <Dialog.Description>{description}</Dialog.Description>}
      </Dialog.Header>

      <Dialog.Body>
        <Stack gap='md'>
          <Inline gap='sm' align='center' justify='between'>
            <div className='min-w-0 flex-1'>
              <SearchField
                aria-label='テンプレートを検索'
                value={search}
                onValueChange={setSearch}
                placeholder='テンプレート名・カテゴリ・説明で検索...'
                width='full'
              />
            </div>
            <Button
              variant='ghost'
              size='sm'
              disabled={loading || applying}
              startIcon={<RefreshCw size={14} />}
              onClick={onReload}
            >
              更新
            </Button>
          </Inline>

          {categories.length > 0 && (
            <Inline gap='xs'>
              <Button
                variant={effectiveCategory === '__all__' ? 'primary' : 'outline'}
                size='sm'
                onClick={() => setSelectedCategory('__all__')}
              >
                すべて ({templates.length})
              </Button>
              {categories.map((cat) => (
                <Button
                  key={cat}
                  variant={effectiveCategory === cat ? 'primary' : 'outline'}
                  size='sm'
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </Button>
              ))}
            </Inline>
          )}

          <div className='flex flex-wrap items-center justify-between gap-2 rounded-surface border border-border bg-surface-subtle px-3 py-2'>
            <Inline gap='xs'>
              <Badge tone='primary'>
                {targetScope === 'all'
                  ? '全フィールド対象'
                  : `特定フィールド対象 (${targetFieldCount ?? 0}項目)`}
              </Badge>
            </Inline>
            {showOverwriteToggle && (
              <SegmentedControl
                aria-label='上書きモード'
                value={overwriteMode}
                onValueChange={setOverwriteMode}
                options={OVERWRITE_OPTIONS}
                disabled={applying}
              />
            )}
          </div>

          {error && <Alert tone='destructive'>{error}</Alert>}

          {loading ? (
            <div className='py-8'>
              <Loader label='テンプレートを読み込んでいます...' />
            </div>
          ) : filteredTemplates.length === 0 ? (
            <EmptyState
              title='利用可能なテンプレートがありません'
              description={
                templates.length === 0
                  ? 'テンプレート管理アプリにテンプレートを登録するか、レコード画面の「テンプレート保存」から作成してください。'
                  : '検索条件・カテゴリに一致するテンプレートが見つかりませんでした。'
              }
            />
          ) : (
            <div className='max-h-96 space-y-2.5 overflow-y-auto pr-1'>
              {filteredTemplates.map((item) => {
                const isApplyingThis = applyingRecordId === item.recordId;
                return (
                  <Card key={item.recordId} padding='sm'>
                    <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                      <div className='min-w-0 flex-1 space-y-1'>
                        <Inline gap='xs'>
                          <span className='truncate text-sm font-semibold text-fg'>
                            {item.name}
                          </span>
                          <Badge tone='neutral'>#{item.recordId}</Badge>
                          {item.category && <Badge tone='primary'>{item.category}</Badge>}
                          <Badge tone={item.scope === 'all' ? 'neutral' : 'primary'}>
                            {item.scope === 'all' ? '全フィールド' : '特定フィールド'}
                          </Badge>
                          <Badge tone='neutral'>{item.fieldCount}項目</Badge>
                        </Inline>
                        {item.description && (
                          <p className='line-clamp-2 text-xs text-fg-muted'>{item.description}</p>
                        )}
                        {!item.hasValidPayload && (
                          <Alert tone='warning'>
                            テンプレートデータ(JSON)の形式が不正なため適用できません。
                          </Alert>
                        )}
                      </div>

                      <div className='shrink-0'>
                        <Button
                          variant='primary'
                          size='sm'
                          disabled={!item.hasValidPayload || applying}
                          loading={isApplyingThis}
                          startIcon={
                            actionKind === 'create' ? <FilePlus2 size={14} /> : <Check size={14} />
                          }
                          onClick={() => {
                            void onSelect({ template: item, overwriteMode });
                          }}
                        >
                          {actionLabel}
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </Stack>
      </Dialog.Body>

      <Dialog.Footer>
        <Inline gap='sm' justify='end'>
          <Button variant='ghost' disabled={applying} onClick={onClose}>
            閉じる
          </Button>
        </Inline>
      </Dialog.Footer>
    </>
  );
};

export const TemplatePickerDialog: FC<TemplatePickerDialogProps> = (props) => {
  const { open, onClose, applyingRecordId = null, ...rest } = props;
  const applying = applyingRecordId !== null;

  return (
    <Dialog.Root
      open={open}
      onClose={() => {
        if (!applying) onClose();
      }}
      dismissible={!applying}
      size='lg'
    >
      {open && <PickerContent {...rest} onClose={onClose} applyingRecordId={applyingRecordId} />}
    </Dialog.Root>
  );
};
