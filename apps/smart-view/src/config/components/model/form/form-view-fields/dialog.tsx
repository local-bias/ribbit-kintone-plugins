import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Switch,
  TextField,
  Tooltip,
} from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { useAtomCallback } from '@repo/jotai/utils';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { produce } from 'immer';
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
    useCallback((_, set, index: number, value: boolean) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
          if (!draftItem) {
            return;
          }
          draftItem.isEditable = value;
        })
      );
    }, [])
  );

  const onEditOnlyChange = useAtomCallback(
    useCallback((_, set, index: number, value: boolean) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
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
    useCallback((_, set, index: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
          if (!draftItem) {
            return;
          }
          draftItem.displayName = value || null;
        })
      );
    }, [])
  );

  const onNowrapChange = useAtomCallback(
    useCallback((_, set, index: number, value: boolean) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
          if (!draftItem) {
            return;
          }
          draftItem.nowrap = value;
        })
      );
    }, [])
  );

  const onMaxHeightChange = useAtomCallback(
    useCallback((_, set, index: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
          if (!draftItem) {
            return;
          }
          const numValue = value === '' ? null : Number(value);
          draftItem.maxHeight = numValue;
        })
      );
    }, [])
  );

  return (
    <Dialog open={open} onClose={onClose} scroll='paper'>
      <DialogTitle>
        {t('config.app.form.view-fields.detailSetting.title', viewField?.fieldCode ?? '')}
      </DialogTitle>
      <DialogContent>
        <PluginFormSection>
          <PluginFormTitle>{t('config.app.form.view-fields.isEditable.title')}</PluginFormTitle>
          <PluginFormDescription last>
            {t('config.app.form.view-fields.isEditable.description')}
          </PluginFormDescription>
          {smartViewEdition.features.edit ? (
            <FormControlLabel
              control={
                <Switch
                  checked={viewField?.isEditable ?? false}
                  onChange={(_, checked) => onEditableChange(index, checked)}
                />
              }
              label={t('config.app.form.view-fields.isEditable.label')}
            />
          ) : (
            <Tooltip title={t('common.config.plusOnly')}>
              <div>
                <FormControlLabel
                  control={<Switch checked={true} disabled />}
                  label={t('config.app.form.view-fields.isEditable.label')}
                />
              </div>
            </Tooltip>
          )}
        </PluginFormSection>
        <PluginFormSection>
          <PluginFormTitle>{t('config.app.form.view-fields.isEditOnly.title')}</PluginFormTitle>
          <PluginFormDescription last>
            {t('config.app.form.view-fields.isEditOnly.description')}
          </PluginFormDescription>
          {smartViewEdition.features.edit ? (
            <FormControlLabel
              control={
                <Switch
                  checked={viewField?.isEditOnly ?? false}
                  onChange={(_, checked) => onEditOnlyChange(index, checked)}
                />
              }
              label={t('config.app.form.view-fields.isEditOnly.label')}
            />
          ) : (
            <Tooltip title={t('common.config.plusOnly')}>
              <div>
                <FormControlLabel
                  control={<Switch checked={false} disabled />}
                  label={t('config.app.form.view-fields.isEditOnly.label')}
                />
              </div>
            </Tooltip>
          )}
        </PluginFormSection>
        <PluginFormSection>
          <PluginFormTitle>{t('config.app.form.view-fields.displayName.title')}</PluginFormTitle>
          <PluginFormDescription last>
            {t('config.app.form.view-fields.displayName.description')}
          </PluginFormDescription>
          <TextField
            label={t('config.app.form.view-fields.displayName.label')}
            value={viewField?.displayName ?? ''}
            onChange={(e) => onDisplayNameChange(index, e.target.value)}
          />
        </PluginFormSection>
        <PluginFormSection>
          <PluginFormTitle>{t('config.app.form.view-fields.nowrap.title')}</PluginFormTitle>
          <PluginFormDescription last>
            {t('config.app.form.view-fields.nowrap.description')}
          </PluginFormDescription>
          <FormControlLabel
            control={
              <Switch
                checked={viewField?.nowrap ?? false}
                onChange={(_, checked) => onNowrapChange(index, checked)}
              />
            }
            label={t('config.app.form.view-fields.nowrap.label')}
          />
        </PluginFormSection>
        <PluginFormSection>
          <PluginFormTitle>{t('config.app.form.view-fields.maxHeight.title')}</PluginFormTitle>
          <PluginFormDescription last>
            {t('config.app.form.view-fields.maxHeight.description')}
          </PluginFormDescription>
          <TextField
            type='number'
            label={t('config.app.form.view-fields.maxHeight.label')}
            value={viewField?.maxHeight ?? ''}
            onChange={(e) => onMaxHeightChange(index, e.target.value)}
            inputProps={{ min: 0 }}
          />
        </PluginFormSection>
        <ViewFieldDetailDialogMinigraphForm />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.close')}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default Component;
