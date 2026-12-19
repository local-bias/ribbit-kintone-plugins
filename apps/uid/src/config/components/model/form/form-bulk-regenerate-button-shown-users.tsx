import {
  EntityCombobox,
  IconButton,
  SelectField,
  Skeleton,
  Stack,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense } from 'react';
import { cybozuGroupsAtom, cybozuOrganizationsAtom, cybozuUsersAtom } from '@/config/states/cybozu';
import { LANGUAGE } from '@/lib/global';
import type { PluginCondition } from '@/lib/plugin';
import { getConditionPropertyAtom } from '../../../states/plugin';

type UserType = PluginCondition['bulkRegenerateButtonShownUsers'][0]['type'];

const USER_TYPE_OPTIONS = [
  { label: 'ユーザー', value: 'user' },
  { label: 'グループ', value: 'group' },
  { label: '組織', value: 'organization' },
];

const conditionPropertyAtom = getConditionPropertyAtom('bulkRegenerateButtonShownUsers');

const UserSelect: FC = () => {
  const users = useAtomValue(conditionPropertyAtom);
  const { addItem, deleteItem, updateItem } = useArray(conditionPropertyAtom);
  const cybozuUsers = useAtomValue(cybozuUsersAtom);
  const cybozuGroups = useAtomValue(cybozuGroupsAtom);
  const cybozuOrganizations = useAtomValue(cybozuOrganizationsAtom);

  const onTypeChange = (index: number, type: UserType) => {
    const current = users[index];
    if (!current) return;
    updateItem({ index, newItem: { ...current, type, code: '' } });
  };

  const onCodeChange = (index: number, code: string) => {
    const current = users[index];
    if (!current) return;
    updateItem({ index, newItem: { ...current, code } });
  };

  return (
    <Stack gap='md'>
      {users.map((user, i) => {
        const entities =
          user.type === 'user'
            ? cybozuUsers
            : user.type === 'group'
              ? cybozuGroups
              : cybozuOrganizations;

        const label =
          user.type === 'user' ? 'ユーザー名' : user.type === 'group' ? 'グループ名' : '組織名';

        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: ユーザー配列スキーマに id がないため index を使用する
          <div key={i} className='flex flex-wrap items-center gap-2'>
            <SelectField
              label='許可の範囲'
              options={USER_TYPE_OPTIONS}
              value={user.type}
              width='xs'
              onChange={(e) => onTypeChange(i, e.target.value as UserType)}
            />
            <EntityCombobox
              entities={entities}
              entityType={user.type}
              value={user.code}
              lang={LANGUAGE === 'en' ? 'en' : 'ja'}
              label={label}
              width='md'
              onChange={(code) => onCodeChange(i, code)}
            />
            <Tooltip content='追加'>
              <IconButton
                size='sm'
                aria-label='追加'
                onClick={() => addItem({ index: i + 1, newItem: { type: 'user', code: '' } })}
              >
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </Tooltip>
            {users.length > 1 && (
              <Tooltip content='削除'>
                <IconButton
                  size='sm'
                  tone='destructive'
                  aria-label='削除'
                  onClick={() => deleteItem(i)}
                >
                  <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </Tooltip>
            )}
          </div>
        );
      })}
    </Stack>
  );
};

const BulkRegenerateButtonShownUsersPlaceholder: FC = () => (
  <Stack gap='md'>
    {[0, 1, 2].map((i) => (
      <div key={i} className='flex items-center gap-2'>
        <Skeleton width='sm' height='input' />
        <Skeleton width='lg' height='input' />
      </div>
    ))}
  </Stack>
);

const BulkRegenerateButtonShownUsersForm: FC = () => {
  return (
    <Suspense fallback={<BulkRegenerateButtonShownUsersPlaceholder />}>
      <UserSelect />
    </Suspense>
  );
};

export default BulkRegenerateButtonShownUsersForm;
