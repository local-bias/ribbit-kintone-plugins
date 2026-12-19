import {
  EntityCombobox,
  IconButton,
  Inline,
  SelectField,
  Skeleton,
  Stack,
  Tooltip,
} from '@repo/design-system';
import { useArray } from '@repo/jotai';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense, useCallback } from 'react';
import {
  cybozuGroupsAtom,
  cybozuOrganizationsState,
  cybozuUsersAtom,
} from '@/config/states/cybozu';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { PluginCondition } from '@/schema/plugin-config';

type PermissionPropertyKey = 'editors' | 'deleters' | 'bulkUpdaters' | 'csvDownloaders';
type EntityType = PluginCondition['editors'][number]['type'];

const ENTITY_TYPE_OPTIONS: { label: string; value: EntityType }[] = [
  { label: t('config.form.user.type.user'), value: 'user' },
  { label: t('config.form.user.type.group'), value: 'group' },
  { label: t('config.form.user.type.organization'), value: 'organization' },
];

const PermissionEntitiesInner: FC<{ propertyKey: PermissionPropertyKey }> = ({ propertyKey }) => {
  const stateAtom = getConditionPropertyAtom(propertyKey);
  const { addItem, deleteItem } = useArray(stateAtom);
  const selectedEntities = useAtomValue(stateAtom);
  const cybozuUsers = useAtomValue(cybozuUsersAtom);
  const cybozuGroups = useAtomValue(cybozuGroupsAtom);
  const cybozuOrganizations = useAtomValue(cybozuOrganizationsState);

  const onTypeChange = useAtomCallback(
    useCallback(
      (_, set, index: number, type: EntityType) => {
        set(
          stateAtom,
          produce((draft) => {
            const draftItem = draft[index];
            if (!draftItem || draftItem.type === type) {
              return;
            }
            draftItem.type = type;
            draftItem.code = '';
          })
        );
      },
      [stateAtom]
    )
  );

  const onCodeChange = useAtomCallback(
    useCallback(
      (_, set, index: number, code: string) => {
        set(
          stateAtom,
          produce((draft) => {
            const draftItem = draft[index];
            if (!draftItem) {
              return;
            }
            draftItem.code = code;
          })
        );
      },
      [stateAtom]
    )
  );

  return (
    <div className='mt-2'>
      <Stack gap='sm'>
        {selectedEntities.map((entity, i) => {
          const entities =
            entity.type === 'user'
              ? cybozuUsers
              : entity.type === 'group'
                ? cybozuGroups
                : cybozuOrganizations;

          const label =
            entity.type === 'user'
              ? t('config.form.user.label.user')
              : entity.type === 'group'
                ? t('config.form.user.label.group')
                : t('config.form.user.label.organization');

          return (
            <Inline key={`${propertyKey}-${i}`} gap='xs' align='center'>
              <SelectField
                label={t('config.form.permission.scope')}
                value={entity.type}
                options={ENTITY_TYPE_OPTIONS}
                width='sm'
                onChange={(e) => onTypeChange(i, e.target.value as EntityType)}
              />
              <EntityCombobox
                label={label}
                entities={entities}
                entityType={entity.type}
                value={entity.code}
                width='lg'
                onChange={(code) => onCodeChange(i, code)}
              />
              <Tooltip content={t('common.tooltip.add')}>
                <IconButton
                  size='sm'
                  aria-label={t('common.tooltip.add')}
                  onClick={() => addItem({ index: i + 1, newItem: { type: 'user', code: '' } })}
                >
                  <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </Tooltip>
              {selectedEntities.length > 1 && (
                <Tooltip content={t('common.tooltip.delete')}>
                  <IconButton
                    size='sm'
                    aria-label={t('common.tooltip.delete')}
                    onClick={() => deleteItem(i)}
                  >
                    <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                  </IconButton>
                </Tooltip>
              )}
            </Inline>
          );
        })}
      </Stack>
    </div>
  );
};

const Placeholder: FC = () => (
  <div className='mt-2'>
    <Stack gap='sm'>
      {Array.from({ length: 3 }, (_, i) => (
        <Inline key={i} gap='xs' align='center'>
          <Skeleton width='sm' height='input' />
          <Skeleton width='lg' height='input' />
        </Inline>
      ))}
    </Stack>
  </div>
);

export const PermissionEntitiesForm: FC<{ propertyKey: PermissionPropertyKey }> = ({
  propertyKey,
}) => (
  <Suspense fallback={<Placeholder />}>
    <PermissionEntitiesInner propertyKey={propertyKey} />
  </Suspense>
);
