import { useArray } from '@konomi-app/kintone-utilities-jotai';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { IconButton, MenuItem, Skeleton, TextField, Tooltip } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { useAtomCallback } from '@repo/jotai/utils';
import { produce } from 'immer';
import { type FC, Suspense, useCallback } from 'react';
import {
  cybozuGroupsAtom,
  cybozuOrganizationsState,
  cybozuUsersAtom,
} from '@/config/states/cybozu';
import { t } from '@/lib/i18n';
import type { PluginCondition } from '@/schema/plugin-config';
import { getConditionPropertyAtom } from '../../../states/plugin';

type UserType = PluginCondition['editors'][number]['type'];

const USER_TYPE = [
  { label: t('config.form.user.type.user'), value: 'user' },
  { label: t('config.form.user.type.group'), value: 'group' },
  { label: t('config.form.user.type.organization'), value: 'organization' },
];

const state = getConditionPropertyAtom('editors');

const Component: FC = () => {
  const { addItem, deleteItem } = useArray(state);
  const selectedUsers = useAtomValue(state);
  const cybozuUsers = useAtomValue(cybozuUsersAtom);
  const cybozuGroups = useAtomValue(cybozuGroupsAtom);
  const cybozuOrganizations = useAtomValue(cybozuOrganizationsState);

  // React 19 optimized: Simplified dependency arrays
  const onTypeChange = useAtomCallback(
    useCallback((_, set, index: number, type: UserType) => {
      set(
        state,
        produce((draft) => {
          const draftItem = draft[index];
          if (!draftItem) {
            return;
          }
          draftItem.type = type;
        })
      );
    }, [])
  );

  const onCodeChange = useAtomCallback(
    useCallback((_, set, index: number, code: string) => {
      set(
        state,
        produce((draft) => {
          const draftItem = draft[index];
          if (!draftItem) {
            return;
          }
          draftItem.code = code;
        })
      );
    }, [])
  );

  return (
    <div className='flex flex-col gap-4 mt-8'>
      {selectedUsers.map((user, i) => {
        const entities =
          user.type === 'user'
            ? cybozuUsers
            : user.type === 'group'
              ? cybozuGroups
              : cybozuOrganizations;

        const label =
          user.type === 'user'
            ? t('config.form.user.label.user')
            : user.type === 'group'
              ? t('config.form.user.label.group')
              : t('config.form.user.label.organization');

        return (
          <div key={i} className='flex items-center gap-2'>
            <TextField
              select
              value={user.type}
              sx={{ width: '160px' }}
              onChange={(e) => onTypeChange(i, e.target.value as UserType)}
              label={t('config.form.permission.scope')}
            >
              {USER_TYPE.map(({ label, value }) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              value={user.code}
              onChange={(e) => onCodeChange(i, e.target.value)}
              label={label}
              sx={{ minWidth: '400px' }}
            >
              {entities.map((entity) => (
                <MenuItem key={entity.code} value={entity.code}>
                  {entity.name}
                </MenuItem>
              ))}
            </TextField>
            <Tooltip title={t('common.tooltip.add')}>
              <IconButton
                size='small'
                onClick={() => addItem({ index: i + 1, newItem: { type: 'user', code: '' } })}
              >
                <AddIcon fontSize='small' />
              </IconButton>
            </Tooltip>
            {selectedUsers.length > 1 && (
              <Tooltip title={t('common.tooltip.delete')}>
                <IconButton size='small' onClick={() => deleteItem(i)}>
                  <DeleteIcon fontSize='small' />
                </IconButton>
              </Tooltip>
            )}
          </div>
        );
      })}
    </div>
  );
};

const Placeholder: FC = () => {
  // React 19 optimized: Use Array.from with predictable pattern instead of Array.fill
  const skeletonRows = Array.from({ length: 3 }, (_, i) => (
    <div key={i} className='flex items-center gap-2'>
      <Skeleton variant='rounded' width={160} height={56} />
      <Skeleton variant='rounded' width={400} height={56} />
      <Skeleton variant='circular' width={24} height={24} />
      <Skeleton variant='circular' width={24} height={24} />
    </div>
  ));

  return <div className='flex flex-col gap-4 mt-8'>{skeletonRows}</div>;
};

const Container: FC = () => {
  return (
    <Suspense fallback={<Placeholder />}>
      <Component />
    </Suspense>
  );
};

export default Container;
