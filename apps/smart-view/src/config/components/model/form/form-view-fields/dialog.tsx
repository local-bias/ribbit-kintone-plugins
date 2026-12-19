import {
  Button,
  Dialog,
  FormSection,
  NullableNumberField,
  Stack,
  Switch,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { type FC, useCallback } from 'react';
import { smartViewEdition } from '#edition';
import {
  selectedConditionAtom,
  selectedViewFieldDetailSettingIndexAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import ViewFieldDetailDialogMinigraphForm from './dialog-minigraph';

const Component: FC = () => {
  const selectedIndex = useAtomValue(selectedViewFieldDetailSettingIndexAtom);
  const condition = useAtomValue(selectedConditionAtom);
  const open = selectedIndex !== null;
  const viewField = selectedIndex !== null ? condition.viewFields[selectedIndex] : null;
  const index = selectedIndex ?? 0;

  const onClose = useAtomCallback(
    useCallback((_, set) => {
      set(selectedViewFieldDetailSettingIndexAtom, null);
    }, [])
  );

  const onEditableChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: boolean) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.isEditable = value;
        })
      );
    }, [])
  );

  const onEditOnlyChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: boolean) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.isEditOnly = value;
          // 編集画面のみ表示をONにした場合、編集画面への表示も自動的にONにする
          if (value) {
            draftItem.isEditable = true;
          }
        })
      );
    }, [])
  );

  const onDisplayNameChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.displayName = value || null;
        })
      );
    }, [])
  );

  const onNowrapChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: boolean) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.nowrap = value;
        })
      );
    }, [])
  );

  const onMaxHeightChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: number | null) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.maxHeight = value;
        })
      );
    }, [])
  );

  return (
    <Dialog.Root open={open} onClose={onClose} size='md'>
      <Dialog.Header>
        <Dialog.Title>
          {t('config.app.form.view-fields.detailSetting.title', viewField?.fieldCode ?? '')}
        </Dialog.Title>
      </Dialog.Header>
      <Dialog.Body>
        <Stack gap='md'>
          <FormSection
            title={t('config.app.form.view-fields.isEditable.title')}
            description={t('config.app.form.view-fields.isEditable.description')}
          >
            {smartViewEdition.features.edit ? (
              <Switch
                checked={viewField?.isEditable ?? false}
                onCheckedChange={(checked) => onEditableChange(index, checked)}
                label={t('config.app.form.view-fields.isEditable.label')}
              />
            ) : (
              <Tooltip content={t('common.config.plusOnly')}>
                <span>
                  <Switch
                    checked={true}
                    onCheckedChange={() => {}}
                    disabled
                    label={t('config.app.form.view-fields.isEditable.label')}
                  />
                </span>
              </Tooltip>
            )}
          </FormSection>

          <FormSection
            title={t('config.app.form.view-fields.isEditOnly.title')}
            description={t('config.app.form.view-fields.isEditOnly.description')}
          >
            {smartViewEdition.features.edit ? (
              <Switch
                checked={viewField?.isEditOnly ?? false}
                onCheckedChange={(checked) => onEditOnlyChange(index, checked)}
                label={t('config.app.form.view-fields.isEditOnly.label')}
              />
            ) : (
              <Tooltip content={t('common.config.plusOnly')}>
                <span>
                  <Switch
                    checked={false}
                    onCheckedChange={() => {}}
                    disabled
                    label={t('config.app.form.view-fields.isEditOnly.label')}
                  />
                </span>
              </Tooltip>
            )}
          </FormSection>

          <FormSection
            title={t('config.app.form.view-fields.displayName.title')}
            description={t('config.app.form.view-fields.displayName.description')}
          >
            <TextField
              label={t('config.app.form.view-fields.displayName.label')}
              value={viewField?.displayName ?? ''}
              width='md'
              onChange={(e) => onDisplayNameChange(index, e.target.value)}
            />
          </FormSection>

          <FormSection
            title={t('config.app.form.view-fields.nowrap.title')}
            description={t('config.app.form.view-fields.nowrap.description')}
          >
            <Switch
              checked={viewField?.nowrap ?? false}
              onCheckedChange={(checked) => onNowrapChange(index, checked)}
              label={t('config.app.form.view-fields.nowrap.label')}
            />
          </FormSection>

          <FormSection
            title={t('config.app.form.view-fields.maxHeight.title')}
            description={t('config.app.form.view-fields.maxHeight.description')}
          >
            <NullableNumberField
              label={t('config.app.form.view-fields.maxHeight.label')}
              value={viewField?.maxHeight ?? null}
              min={0}
              width='sm'
              endAdornment='px'
              onValueChange={(value) => onMaxHeightChange(index, value)}
            />
          </FormSection>

          <ViewFieldDetailDialogMinigraphForm />
        </Stack>
      </Dialog.Body>
      <Dialog.Footer>
        <Button variant='primary' onClick={onClose}>
          {t('common.close')}
        </Button>
      </Dialog.Footer>
    </Dialog.Root>
  );
};

export default Component;
