import { Autocomplete, Skeleton, TextField } from '@mui/material';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { currentAppSpaceFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const targetSpaceIdAtom = getConditionPropertyAtom('targetSpaceId');

const SpaceSelectInner: FC = () => {
  const spaces = useAtomValue(currentAppSpaceFieldsAtom);
  const [spaceId, setSpaceId] = useAtom(targetSpaceIdAtom);

  const selected = spaces.find((space) => space.elementId === spaceId) ?? null;

  return (
    <Autocomplete
      value={selected}
      options={spaces}
      sx={{ width: 350, maxWidth: '100%' }}
      noOptionsText={t('config.form.targetSpace.empty')}
      isOptionEqualToValue={(option, value) => option.elementId === value.elementId}
      getOptionLabel={(option) => option.elementId}
      onChange={(_, field) => setSpaceId(field?.elementId ?? '')}
      renderInput={(params) => (
        <TextField
          {...params}
          label={t('config.form.targetSpace.label')}
          variant='outlined'
          color='primary'
        />
      )}
    />
  );
};

const TargetSpaceSelectForm: FC = () => (
  <Suspense fallback={<Skeleton variant='rounded' width={350} height={56} />}>
    <SpaceSelectInner />
  </Suspense>
);

export default TargetSpaceSelectForm;
