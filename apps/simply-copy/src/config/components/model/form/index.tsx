import {
  Card,
  FieldCombobox,
  FormSection,
  IconButton,
  Inline,
  Radio,
  RadioGroup,
  Skeleton,
  SpaceCombobox,
  Stack,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { type ChangeEventHandler, type FC, Suspense } from 'react';
import {
  currentAppFieldsAtom,
  currentAppLayoutAtom,
  destinationFieldsAtom,
} from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { EmbeddingMode } from '@/schema/plugin-config';
import DeleteButton from './condition-delete-button';

const embeddingModeAtom = getConditionPropertyAtom('embeddingMode');
const spaceIdAtom = getConditionPropertyAtom('spaceId');
const buttonLabelAtom = getConditionPropertyAtom('buttonLabel');
const copyTargetFieldsAtom = getConditionPropertyAtom('copyTargetFields');

const EmbeddingModeForm: FC = () => {
  const [embeddingMode, setEmbeddingMode] = useAtom(embeddingModeAtom);

  return (
    <RadioGroup
      orientation='horizontal'
      aria-label={t('config.form.embeddingMode.title')}
      value={embeddingMode}
      onValueChange={(value) => setEmbeddingMode(value as EmbeddingMode)}
    >
      <Radio value='header' label={t('config.form.embeddingMode.header')} />
      <Radio value='space' label={t('config.form.embeddingMode.space')} />
    </RadioGroup>
  );
};

const SpaceSelect: FC = () => {
  const layout = useAtomValue(currentAppLayoutAtom);
  const [spaceId, setSpaceId] = useAtom(spaceIdAtom);

  return (
    <SpaceCombobox
      label={t('config.form.spaceId.label')}
      layout={layout}
      value={spaceId}
      onChange={setSpaceId}
      width='lg'
    />
  );
};

const SpaceIdSection: FC = () => {
  const embeddingMode = useAtomValue(embeddingModeAtom);

  if (embeddingMode !== 'space') {
    return null;
  }

  return (
    <FormSection
      title={t('config.form.spaceId.title')}
      description={t('config.form.spaceId.description')}
    >
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <SpaceSelect />
      </Suspense>
    </FormSection>
  );
};

const ButtonLabelInput: FC = () => {
  const [buttonLabel, setButtonLabel] = useAtom(buttonLabelAtom);

  const onChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    setButtonLabel(event.target.value);
  };

  return (
    <TextField
      label={t('config.form.buttonLabel.label')}
      value={buttonLabel}
      onChange={onChange}
      width='md'
    />
  );
};

const CopyTargetFieldsRows: FC = () => {
  const allFields = useAtomValue(currentAppFieldsAtom);
  const dstFields = useAtomValue(destinationFieldsAtom);
  const [rows, setRows] = useAtom(copyTargetFieldsAtom);

  const handleUpdate = (index: number, patch: Partial<{ src: string; dst: string }>) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleAdd = (index: number) => {
    setRows((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, { src: '', dst: '' });
      return next;
    });
  };

  const handleDelete = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <Stack gap='sm'>
      {rows.map((row, index) => (
        <Card key={index} padding='sm'>
          <Inline gap='sm' align='center' wrap>
            <FieldCombobox
              label={t('config.form.copyTargetFields.src')}
              fields={allFields}
              value={row.src}
              onChange={(src) => handleUpdate(index, { src })}
              width='md'
            />
            <ArrowRight className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
            <FieldCombobox
              label={t('config.form.copyTargetFields.dst')}
              fields={dstFields}
              value={row.dst}
              onChange={(dst) => handleUpdate(index, { dst })}
              width='md'
            />
            <Inline gap='xs'>
              <Tooltip content={t('config.form.copyTargetFields.add')}>
                <IconButton
                  aria-label={t('config.form.copyTargetFields.add')}
                  tone='neutral'
                  size='sm'
                  onClick={() => handleAdd(index)}
                >
                  <Plus className='size-4' />
                </IconButton>
              </Tooltip>
              {rows.length > 1 && (
                <Tooltip content={t('config.form.copyTargetFields.delete')}>
                  <IconButton
                    aria-label={t('config.form.copyTargetFields.delete')}
                    tone='destructive'
                    size='sm'
                    onClick={() => handleDelete(index)}
                  >
                    <Trash2 className='size-4' />
                  </IconButton>
                </Tooltip>
              )}
            </Inline>
          </Inline>
        </Card>
      ))}
    </Stack>
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.form.embeddingMode.title')}
        description={t('config.form.embeddingMode.description')}
      >
        <EmbeddingModeForm />
      </FormSection>

      <SpaceIdSection />

      <FormSection
        title={t('config.form.buttonLabel.title')}
        description={t('config.form.buttonLabel.description')}
      >
        <ButtonLabelInput />
      </FormSection>

      <FormSection
        title={t('config.form.copyTargetFields.title')}
        description={t('config.form.copyTargetFields.description')}
      >
        <Suspense fallback={<Skeleton width='full' height='lg' />}>
          <CopyTargetFieldsRows />
        </Suspense>
      </FormSection>

      <DeleteButton />
    </Stack>
  );
}
