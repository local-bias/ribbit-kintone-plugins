import { EntityCombobox, IconButton, SelectField, Skeleton, Tooltip } from '@repo/design-system';
import { useArray } from '@repo/jotai/hooks';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense, useCallback } from 'react';
import { bridgeEdition } from '#edition';
import { cybozuGroupsAtom, cybozuOrganizationsAtom, cybozuUsersAtom } from '@/config/states/cybozu';
import { bulkBridgeUsersAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { BulkBridgeUser } from '@/schema/plugin-config';

type UserType = BulkBridgeUser['type'];

const USER_TYPES: { label: string; value: UserType }[] = [
  { label: t('config.common.user.type.user'), value: 'user' },
  { label: t('config.common.user.type.group'), value: 'group' },
  { label: t('config.common.user.type.organization'), value: 'organization' },
];

const entityLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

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
    <div className='mt-2 flex flex-col gap-3'>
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
          <div key={i} className='flex flex-wrap items-center gap-3'>
            <SelectField
              disabled={disabled}
              value={user.type}
              width='sm'
              options={USER_TYPES}
              onChange={(event) => onTypeChange(i, event.currentTarget.value as UserType)}
              label={t('config.common.user.scope')}
            />
            <EntityCombobox
              entities={entities}
              entityType={user.type}
              value={user.code}
              onChange={(code) => onCodeChange(i, code)}
              label={label}
              lang={entityLang}
              width='lg'
              disabled={disabled}
            />
            <div className='flex shrink-0 items-center gap-1'>
              <Tooltip content={disabled ? '' : t('config.common.user.add')}>
                <span className='inline-flex'>
                  <IconButton
                    size='sm'
                    disabled={disabled}
                    aria-label={t('config.common.user.add')}
                    onClick={() => addItem({ index: i + 1, newItem: { type: 'user', code: '' } })}
                  >
                    <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                  </IconButton>
                </span>
              </Tooltip>
              {selectedUsers.length > 1 && (
                <Tooltip content={disabled ? '' : t('config.common.user.delete')}>
                  <span className='inline-flex'>
                    <IconButton
                      size='sm'
                      tone='destructive'
                      disabled={disabled}
                      aria-label={t('config.common.user.delete')}
                      onClick={() => deleteItem(i)}
                    >
                      <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                    </IconButton>
                  </span>
                </Tooltip>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  return disabled ? (
    <Tooltip content={t('common.config.plusOnly')} block>
      <span className='block w-full'>{list}</span>
    </Tooltip>
  ) : (
    list
  );
};

const Placeholder: FC = () => (
  <div className='mt-2 flex flex-col gap-3'>
    {[0, 1, 2].map((i) => (
      <div key={i} className='flex items-center gap-3'>
        <Skeleton width='sm' height='input' />
        <Skeleton width='lg' height='input' />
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
