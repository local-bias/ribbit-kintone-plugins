import { FormSection, NumberField, SegmentedControl, Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import {
  allFieldsTabPositionAtom,
  collapsesEmptyRowsAtom,
  notifiesMissingRequiredFieldsAtom,
  remembersSelectedTabAtom,
  scrollsToTopOnTabChangeAtom,
  tabWidthAtom,
} from '@/config/states/plugin';
import { DEFAULT_TAB_WIDTH, MAX_TAB_WIDTH, MIN_TAB_WIDTH } from '@/lib/constants';
import { t } from '@/lib/i18n';
import type { AllFieldsTabPosition } from '@/schema/plugin-config';
import { BulkEdit } from './bulk-edit';

const ALL_FIELDS_TAB_OPTIONS: { label: string; value: AllFieldsTabPosition }[] = [
  { label: t('config.common.allFieldsTab.none'), value: 'none' },
  { label: t('config.common.allFieldsTab.first'), value: 'first' },
  { label: t('config.common.allFieldsTab.last'), value: 'last' },
];

/**
 * 共通設定タブの内容です
 *
 * 全てのタブに共通で適用される設定を扱います
 */
export default function CommonSettings() {
  const [tabWidth, setTabWidth] = useAtom(tabWidthAtom);
  const [remembersSelectedTab, setRemembersSelectedTab] = useAtom(remembersSelectedTabAtom);
  const [notifiesMissingRequiredFields, setNotifiesMissingRequiredFields] = useAtom(
    notifiesMissingRequiredFieldsAtom
  );
  const [collapsesEmptyRows, setCollapsesEmptyRows] = useAtom(collapsesEmptyRowsAtom);
  const [allFieldsTabPosition, setAllFieldsTabPosition] = useAtom(allFieldsTabPositionAtom);
  const [scrollsToTopOnTabChange, setScrollsToTopOnTabChange] = useAtom(
    scrollsToTopOnTabChangeAtom
  );

  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.common.bulkEdit.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.common.bulkEdit.description')}</span>
            <span>{t('config.common.bulkEdit.hint')}</span>
          </Stack>
        }
      >
        <BulkEdit />
      </FormSection>

      <FormSection title={t('config.common.title')} description={t('config.common.description')}>
        <NumberField
          label={t('config.common.tabWidth.label')}
          value={tabWidth}
          onValueChange={setTabWidth}
          min={MIN_TAB_WIDTH}
          max={MAX_TAB_WIDTH}
          step={1}
          allowDecimal={false}
          emptyFallback={DEFAULT_TAB_WIDTH}
          endAdornment='px'
          helperText={t(
            'config.common.tabWidth.helper',
            String(MIN_TAB_WIDTH),
            String(MAX_TAB_WIDTH),
            String(DEFAULT_TAB_WIDTH)
          )}
          width='sm'
        />
      </FormSection>

      <FormSection
        title={t('config.common.remembersSelectedTab.title')}
        description={t('config.common.remembersSelectedTab.description')}
      >
        <SwitchRow
          label={t('config.common.remembersSelectedTab.label')}
          checked={remembersSelectedTab}
          onCheckedChange={setRemembersSelectedTab}
        />
      </FormSection>

      <FormSection
        title={t('config.common.notifiesMissingRequiredFields.title')}
        description={t('config.common.notifiesMissingRequiredFields.description')}
      >
        <SwitchRow
          label={t('config.common.notifiesMissingRequiredFields.label')}
          checked={notifiesMissingRequiredFields}
          onCheckedChange={setNotifiesMissingRequiredFields}
        />
      </FormSection>

      <FormSection
        title={t('config.common.collapsesEmptyRows.title')}
        description={t('config.common.collapsesEmptyRows.description')}
      >
        <SwitchRow
          label={t('config.common.collapsesEmptyRows.label')}
          checked={collapsesEmptyRows}
          onCheckedChange={setCollapsesEmptyRows}
        />
      </FormSection>

      <FormSection
        title={t('config.common.allFieldsTab.title')}
        description={t('config.common.allFieldsTab.description')}
      >
        <SegmentedControl
          aria-label={t('config.common.allFieldsTab.title')}
          value={allFieldsTabPosition}
          options={ALL_FIELDS_TAB_OPTIONS}
          onValueChange={setAllFieldsTabPosition}
        />
      </FormSection>

      <FormSection
        title={t('config.common.scrollsToTopOnTabChange.title')}
        description={t('config.common.scrollsToTopOnTabChange.description')}
      >
        <SwitchRow
          label={t('config.common.scrollsToTopOnTabChange.label')}
          checked={scrollsToTopOnTabChange}
          onCheckedChange={setScrollsToTopOnTabChange}
        />
      </FormSection>
    </Stack>
  );
}
