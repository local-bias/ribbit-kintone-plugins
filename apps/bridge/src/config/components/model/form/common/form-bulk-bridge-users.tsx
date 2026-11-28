import { bridgeEdition } from '#edition';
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
  cybozuOrganizationsAtom,
  cybozuUsersAtom,
} from '@/config/states/cybozu';
import { bulkBridgeUsersAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { BulkBridgeUser } from '@/schema/plugin-config';

type UserType = BulkBridgeUser['type'];

const USER_TYPES: { label: string; value: UserType }[] = [
  { label: t('config.common.user.type.user'), value: 'user' },
  { label: t('config.common.user.type.group'), value: 'group' },
  { label: t('config.common.user.type.organization'), value: 'organization' },
];

const Component: FC = () => {
  const { addItem, deleteItem } = useArray(bulkBridgeUsersAtom);
  const selectedUsers = useAtomValue(bulkBridgeUsersAtom);
  const cybozuUsers = useAtomValue(cybozuUsersAtom);
  const cybozuGroups = useAtomValue(cybozuGroupsAtom);
  const cybozuOrganizations = useAtomValue(cybozuOrganizationsAtom);

  const onTypeChange = useAtomCallback(
    useCallback((_, set, index: number, type: UserType) => {
      set(
        bulkBridgeUsersAtom,
        produce((draft: BulkBridgeUser[]) => {
          const target = draft[index];
          if (!target) {
            return;
          }
          target.type = type;
          // 種別が変わるとコードの参照先も変わるため、選択をリセットする
          target.code = '';
        })
      );
    }, [])
  );

  const onCodeChange = useAtomCallback(
    useCallback((_, set, index: number, code: string) => {
      set(
        bulkBridgeUsersAtom,
        produce((draft: BulkBridgeUser[]) => {
          const target = draft[index];
          if (!target) {
            return;
          }
          target.code = code;
        })
      );
    }, [])
  );

  const disabled = !bridgeEdition.features.bulkBridge;

  const list = (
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
            ? t('config.common.user.label.user')
            : user.type === 'group'
              ? t('config.common.user.label.group')
              : t('config.common.user.label.organization');

        return (
          <div key={i} className='flex items-center gap-2'>
            <TextField
              select
              disabled={disabled}
              value={user.type}
              sx={{ width: '160px' }}
              onChange={(e) => onTypeChange(i, e.target.value as UserType)}
              label={t('config.common.user.scope')}
            >
              {USER_TYPES.map(({ label, value }) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              disabled={disabled}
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
            <Tooltip title={disabled ? '' : t('config.common.user.add')}>
              <span>
                <IconButton
                  size='small'
                  disabled={disabled}
                  onClick={() => addItem({ index: i + 1, newItem: { type: 'user', code: '' } })}
                >
                  <AddIcon fontSize='small' />
                </IconButton>
              </span>
            </Tooltip>
            {selectedUsers.length > 1 && (
              <Tooltip title={disabled ? '' : t('config.common.user.delete')}>
                <span>
                  <IconButton size='small' disabled={disabled} onClick={() => deleteItem(i)}>
                    <DeleteIcon fontSize='small' />
                  </IconButton>
                </span>
              </Tooltip>
            )}
          </div>
        );
      })}
    </div>
  );

  return disabled ? <Tooltip title={t('common.config.plusOnly')}>{list}</Tooltip> : list;
};

const Placeholder: FC = () => (
  <div className='flex flex-col gap-4 mt-8'>
    {Array.from({ length: 3 }, (_, i) => (
      <div key={i} className='flex items-center gap-2'>
        <Skeleton variant='rounded' width={160} height={56} />
        <Skeleton variant='rounded' width={400} height={56} />
        <Skeleton variant='circular' width={24} height={24} />
        <Skeleton variant='circular' width={24} height={24} />
      </div>
    ))}
  </div>
);

const Container: FC = () => (
  <Suspense fallback={<Placeholder />}>
    <Component />
  </Suspense>
);

export default Container;
