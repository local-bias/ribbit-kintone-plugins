import { Alert, Autocomplete, TextField } from '@mui/material';
import { JotaiFieldSelect, JotaiSwitch } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { currentAppSpaceElementIdsAtom, singleLineTextFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const memoAtom = getConditionPropertyAtom('memo');
const corporateNumberFieldCodeAtom = getConditionPropertyAtom('corporateNumberFieldCode');
const invoiceNumberFieldCodeAtom = getConditionPropertyAtom('invoiceNumberFieldCode');
const triggerOnChangeAtom = getConditionPropertyAtom('triggerOnChange');
const triggerOnButtonAtom = getConditionPropertyAtom('triggerOnButton');
const buttonSpaceIdAtom = getConditionPropertyAtom('buttonSpaceId');
const buttonLabelAtom = getConditionPropertyAtom('buttonLabel');
const crossLookupInvoiceAtom = getConditionPropertyAtom('crossLookupInvoiceFromCorporate');
const crossLookupCorporateAtom = getConditionPropertyAtom('crossLookupCorporateFromInvoice');

const SpaceIdSelector: FC = () => {
  const spaceIds = useAtomValue(currentAppSpaceElementIdsAtom);
  const [spaceId, setSpaceId] = useAtom(buttonSpaceIdAtom);

  return (
    <Autocomplete
      freeSolo
      options={spaceIds}
      value={spaceId}
      onInputChange={(_, next) => setSpaceId(next)}
      onChange={(_, next) => setSpaceId(next ?? '')}
      sx={{ width: 400 }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={t('config.condition.buttonSpaceId.label')}
          placeholder='例: nta_lookup_button'
          helperText={
            spaceIds.length === 0
              ? 'アプリに要素ID付きのスペースフィールドが見つかりませんでした（直接入力も可能）'
              : undefined
          }
        />
      )}
    />
  );
};

export const BasicSection: FC = () => {
  const [memo, setMemo] = useAtom(memoAtom);
  const [corporateFieldCode, setCorporateFieldCode] = useAtom(corporateNumberFieldCodeAtom);
  const [invoiceFieldCode, setInvoiceFieldCode] = useAtom(invoiceNumberFieldCodeAtom);
  const triggerOnButton = useAtomValue(triggerOnButtonAtom);
  const [buttonLabel, setButtonLabel] = useAtom(buttonLabelAtom);

  const isSingleFieldMode = Boolean(corporateFieldCode) && corporateFieldCode === invoiceFieldCode;

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.condition.section.basic')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.condition.description.basic')}</PluginFormDescription>

      <div className='flex flex-col gap-4'>
        <TextField
          label={t('config.condition.memo.label')}
          placeholder={t('config.condition.memo.placeholder')}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          sx={{ width: 400 }}
        />

        <div className='flex flex-wrap gap-4'>
          <JotaiFieldSelect
            fieldPropertiesAtom={singleLineTextFieldsAtom}
            fieldCode={corporateFieldCode}
            onChange={setCorporateFieldCode}
            label={t('config.condition.corporateField.label')}
            sx={{ width: 340 }}
          />
          <JotaiFieldSelect
            fieldPropertiesAtom={singleLineTextFieldsAtom}
            fieldCode={invoiceFieldCode}
            onChange={setInvoiceFieldCode}
            label={t('config.condition.invoiceField.label')}
            sx={{ width: 340 }}
          />
        </div>

        {isSingleFieldMode && (
          <Alert severity='info' sx={{ maxWidth: 696 }}>
            法人番号・インボイス登録番号に同一フィールドが指定されています。先頭「T」の有無で自動判別する兼用モードとして動作します。
          </Alert>
        )}

        <div className='flex flex-col gap-1 mt-1'>
          <JotaiSwitch
            atom={triggerOnChangeAtom}
            label={t('config.condition.triggerOnChange.label')}
          />
          <JotaiSwitch
            atom={triggerOnButtonAtom}
            label={t('config.condition.triggerOnButton.label')}
          />
        </div>

        {triggerOnButton && (
          <div className='flex flex-wrap gap-4 pl-6'>
            <Suspense
              fallback={
                <TextField
                  label={t('config.condition.buttonSpaceId.label')}
                  disabled
                  sx={{ width: 400 }}
                />
              }
            >
              <SpaceIdSelector />
            </Suspense>
            <TextField
              label={t('config.condition.buttonLabel.label')}
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              sx={{ width: 260 }}
            />
          </div>
        )}

        <div className='flex flex-col gap-1 mt-2'>
          <JotaiSwitch
            atom={crossLookupInvoiceAtom}
            label={t('config.condition.crossLookupInvoice.label')}
          />
          <JotaiSwitch
            atom={crossLookupCorporateAtom}
            label={t('config.condition.crossLookupCorporate.label')}
          />
        </div>
      </div>
    </PluginFormSection>
  );
};
