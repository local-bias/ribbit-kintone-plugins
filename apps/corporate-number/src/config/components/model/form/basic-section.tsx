import {
  Alert,
  FieldCombobox,
  FormSection,
  Skeleton,
  SpaceCombobox,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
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
    <SpaceCombobox
      spaceIds={spaceIds}
      value={spaceId}
      onChange={setSpaceId}
      freeSolo
      width='lg'
      label={t('config.condition.buttonSpaceId.label')}
      placeholder='例: nta_lookup_button'
      helperText={
        spaceIds.length === 0
          ? 'アプリに要素ID付きのスペースフィールドが見つかりませんでした（直接入力も可能）'
          : undefined
      }
    />
  );
};

const CorporateFieldSelect: FC = () => {
  const fields = useAtomValue(singleLineTextFieldsAtom);
  const [value, setValue] = useAtom(corporateNumberFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={value}
      onChange={(nextCode) => setValue(nextCode)}
      label={t('config.condition.corporateField.label')}
      width='lg'
    />
  );
};

const InvoiceFieldSelect: FC = () => {
  const fields = useAtomValue(singleLineTextFieldsAtom);
  const [value, setValue] = useAtom(invoiceNumberFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={value}
      onChange={(nextCode) => setValue(nextCode)}
      label={t('config.condition.invoiceField.label')}
      width='lg'
    />
  );
};

export const BasicSection: FC = () => {
  const [memo, setMemo] = useAtom(memoAtom);
  const corporateFieldCode = useAtomValue(corporateNumberFieldCodeAtom);
  const invoiceFieldCode = useAtomValue(invoiceNumberFieldCodeAtom);
  const [triggerOnChange, setTriggerOnChange] = useAtom(triggerOnChangeAtom);
  const [triggerOnButton, setTriggerOnButton] = useAtom(triggerOnButtonAtom);
  const [buttonLabel, setButtonLabel] = useAtom(buttonLabelAtom);
  const [crossLookupInvoice, setCrossLookupInvoice] = useAtom(crossLookupInvoiceAtom);
  const [crossLookupCorporate, setCrossLookupCorporate] = useAtom(crossLookupCorporateAtom);

  const isSingleFieldMode = Boolean(corporateFieldCode) && corporateFieldCode === invoiceFieldCode;

  return (
    <FormSection
      title={t('config.condition.section.basic')}
      description={t('config.condition.description.basic')}
    >
      <Stack gap='md'>
        <TextField
          label={t('config.condition.memo.label')}
          placeholder={t('config.condition.memo.placeholder')}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          width='lg'
        />

        <div className='flex flex-wrap gap-4'>
          <Suspense fallback={<Skeleton width='lg' height='input' />}>
            <CorporateFieldSelect />
          </Suspense>
          <Suspense fallback={<Skeleton width='lg' height='input' />}>
            <InvoiceFieldSelect />
          </Suspense>
        </div>

        {isSingleFieldMode && (
          <div className='max-w-2xl'>
            <Alert tone='info'>
              法人番号・インボイス登録番号に同一フィールドが指定されています。先頭「T」の有無で自動判別する兼用モードとして動作します。
            </Alert>
          </div>
        )}

        <Stack gap='xs'>
          <SwitchRow
            checked={triggerOnChange}
            onCheckedChange={setTriggerOnChange}
            label={t('config.condition.triggerOnChange.label')}
          />
          <SwitchRow
            checked={triggerOnButton}
            onCheckedChange={setTriggerOnButton}
            label={t('config.condition.triggerOnButton.label')}
          />
        </Stack>

        {triggerOnButton && (
          <div className='flex flex-wrap items-start gap-4 pl-6'>
            <Suspense fallback={<Skeleton width='lg' height='input' />}>
              <SpaceIdSelector />
            </Suspense>
            <TextField
              label={t('config.condition.buttonLabel.label')}
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              width='md'
            />
          </div>
        )}

        <Stack gap='xs'>
          <SwitchRow
            checked={crossLookupInvoice}
            onCheckedChange={setCrossLookupInvoice}
            label={t('config.condition.crossLookupInvoice.label')}
          />
          <SwitchRow
            checked={crossLookupCorporate}
            onCheckedChange={setCrossLookupCorporate}
            label={t('config.condition.crossLookupCorporate.label')}
          />
        </Stack>
      </Stack>
    </FormSection>
  );
};
