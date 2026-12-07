import {
  Button,
  FormDescription,
  FormSection,
  IconButton,
  Inline,
  SelectField,
  Skeleton,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import { Suspense } from 'react';
import { cybozuGroupsAtom, cybozuOrganizationsAtom, cybozuUsersAtom } from '@/config/states/cybozu';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { AllowedEntityRuleConfig, AllowedEntityType } from '@/schema/plugin-config';

const allowedEntitiesAtom = getConditionPropertyAtom('allowedEntities');

const ENTITY_TYPES: Array<{ value: AllowedEntityType; label: string }> = [
  { value: 'USER', label: t('config.form.access.type.user') },
  { value: 'GROUP', label: t('config.form.access.type.group') },
  { value: 'ORGANIZATION', label: t('config.form.access.type.organization') },
];

const getEntityAtomByType = (type: AllowedEntityType) => {
  if (type === 'USER') return cybozuUsersAtom;
  if (type === 'GROUP') return cybozuGroupsAtom;
  return cybozuOrganizationsAtom;
};

const getEntityLabelByType = (type: AllowedEntityType) => {
  if (type === 'USER') return t('config.form.access.label.user');
  if (type === 'GROUP') return t('config.form.access.label.group');
  return t('config.form.access.label.organization');
};

function EntityCodeSelect({
  rule,
  onCodeChange,
}: {
  rule: AllowedEntityRuleConfig;
  onCodeChange: (code: string) => void;
}) {
  const directory = useAtomValue(getEntityAtomByType(rule.type));
  const entityLabel = getEntityLabelByType(rule.type);

  if (directory.failed) {
    return (
      <TextField
        label={t('config.form.access.code')}
        value={rule.code}
        onChange={(e) => onCodeChange(e.target.value)}
        helperText={t('config.form.access.fetchFailed')}
        width='lg'
      />
    );
  }

  const normalizedCode = rule.code.trim();
  const hasMatchingOption =
    normalizedCode.length === 0 || directory.items.some((item) => item.code === normalizedCode);

  return (
    <SelectField
      label={entityLabel}
      value={normalizedCode}
      onChange={(e) => onCodeChange(e.target.value)}
      width='lg'
    >
      <option value=''>
        {directory.items.length === 0 ? t('config.form.access.noOptions') : ''}
      </option>
      {!hasMatchingOption && (
        <option value={normalizedCode}>
          {`${normalizedCode}${t('config.form.access.unknownCodeSuffix')}`}
        </option>
      )}
      {directory.items.map((entity) => (
        <option key={entity.code} value={entity.code}>
          {entity.code !== entity.name ? `${entity.name} (${entity.code})` : entity.name}
        </option>
      ))}
    </SelectField>
  );
}

export default function AccessSection() {
  const [allowedEntities, setAllowedEntities] = useAtom(allowedEntitiesAtom);

  const handleAdd = () => {
    setAllowedEntities((prev) => [...prev, { id: nanoid(), type: 'USER', code: '' }]);
  };

  const handleTypeChange = (id: string, type: AllowedEntityType) => {
    setAllowedEntities((prev) =>
      prev.map((item) => (item.id === id ? { ...item, type, code: '' } : item))
    );
  };

  const handleCodeChange = (id: string, code: string) => {
    setAllowedEntities((prev) => prev.map((item) => (item.id === id ? { ...item, code } : item)));
  };

  const handleDelete = (id: string) => {
    setAllowedEntities((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <FormSection
      title={t('config.form.section.access')}
      description={t('config.form.description.access')}
    >
      <Stack gap='md'>
        {allowedEntities.length === 0 ? (
          <FormDescription>{t('config.form.access.empty')}</FormDescription>
        ) : (
          <Stack gap='sm'>
            {allowedEntities.map((rule) => (
              <Inline key={rule.id} gap='sm' align='start'>
                <SelectField
                  label={t('config.form.access.type')}
                  value={rule.type}
                  onChange={(e) => handleTypeChange(rule.id, e.target.value as AllowedEntityType)}
                  options={ENTITY_TYPES}
                  width='sm'
                />

                <Suspense fallback={<Skeleton width='lg' height='input' />}>
                  <EntityCodeSelect
                    rule={rule}
                    onCodeChange={(code) => handleCodeChange(rule.id, code)}
                  />
                </Suspense>

                <div className='flex h-[var(--rb-input-h)] items-center'>
                  <IconButton
                    tone='destructive'
                    aria-label={t('config.form.access.deleteTooltip')}
                    title={t('config.form.access.deleteTooltip')}
                    onClick={() => handleDelete(rule.id)}
                  >
                    <Trash2 className='h-4 w-4' strokeWidth={1.6} />
                  </IconButton>
                </div>
              </Inline>
            ))}
          </Stack>
        )}

        <div>
          <Button
            variant='primary-outline'
            size='sm'
            startIcon={<Plus className='h-4 w-4' strokeWidth={1.75} />}
            onClick={handleAdd}
          >
            {t('config.form.access.add')}
          </Button>
        </div>
      </Stack>
    </FormSection>
  );
}
