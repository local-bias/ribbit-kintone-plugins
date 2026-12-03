import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, Chip, Typography } from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { type Atom, atom, useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import {
  dateOrTextFieldsAtom,
  dateTimeOrDateOrTextFieldsAtom,
  selectableOrTextFieldsAtom,
  singleLineTextFieldsAtom,
  textFieldsAtom,
} from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { FieldMappings } from '@/schema/plugin-config';

const mappingsAtom = getConditionPropertyAtom('mappings');

const mappingFieldAtomCache = new Map<
  keyof FieldMappings,
  ReturnType<typeof createMappingFieldAtom>
>();

function createMappingFieldAtom(key: keyof FieldMappings) {
  return atom(
    (get) => get(mappingsAtom)[key],
    (get, set, nextValue: string) => {
      const current = get(mappingsAtom);
      if (current[key] === nextValue) {
        return;
      }
      set(mappingsAtom, { ...current, [key]: nextValue });
    }
  );
}

function getMappingFieldAtom(key: keyof FieldMappings) {
  let cached = mappingFieldAtomCache.get(key);
  if (!cached) {
    cached = createMappingFieldAtom(key);
    mappingFieldAtomCache.set(key, cached);
  }
  return cached;
}

type FieldListAtom = Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;

interface MappingItemDef {
  key: keyof FieldMappings;
  label: string;
  helperText?: string;
  fieldsAtom: FieldListAtom;
}

interface MappingGroupDef {
  id: string;
  title: string;
  defaultExpanded?: boolean;
  items: MappingItemDef[];
}

const MAPPING_GROUPS: MappingGroupDef[] = [
  {
    id: 'basic',
    title: '基本情報（商号・カナ・番号・種別）',
    defaultExpanded: true,
    items: [
      {
        key: 'name',
        label: '商号又は名称（法人名／個人氏名）',
        fieldsAtom: singleLineTextFieldsAtom,
      },
      { key: 'kana', label: 'フリガナ（カナ）', fieldsAtom: singleLineTextFieldsAtom },
      { key: 'tradeName', label: '屋号（個人事業者）', fieldsAtom: singleLineTextFieldsAtom },
      { key: 'corporateNumber', label: '法人番号（13桁）', fieldsAtom: singleLineTextFieldsAtom },
      {
        key: 'invoiceNumber',
        label: 'インボイス登録番号（T+13桁）',
        fieldsAtom: singleLineTextFieldsAtom,
      },
      {
        key: 'corporateKind',
        label: '法人種別（株式会社・合同会社・個人事業者 等）',
        fieldsAtom: selectableOrTextFieldsAtom,
      },
      {
        key: 'entityType',
        label: '人格区分（法人／個人）',
        fieldsAtom: selectableOrTextFieldsAtom,
      },
    ],
  },
  {
    id: 'address',
    title: '所在地情報（郵便番号・住所）',
    defaultExpanded: true,
    items: [
      { key: 'postCode', label: '郵便番号', fieldsAtom: singleLineTextFieldsAtom },
      {
        key: 'fullAddress',
        label: '住所（結合：都道府県＋市区町村＋番地）',
        fieldsAtom: textFieldsAtom,
      },
      { key: 'prefecture', label: '都道府県', fieldsAtom: selectableOrTextFieldsAtom },
      { key: 'city', label: '市区町村', fieldsAtom: singleLineTextFieldsAtom },
      { key: 'street', label: '番地以降（丁目番地等）', fieldsAtom: singleLineTextFieldsAtom },
      { key: 'prefectureCode', label: '都道府県コード', fieldsAtom: singleLineTextFieldsAtom },
      { key: 'cityCode', label: '市区町村コード', fieldsAtom: singleLineTextFieldsAtom },
    ],
  },
  {
    id: 'invoice',
    title: 'インボイス登録情報',
    defaultExpanded: true,
    items: [
      {
        key: 'invoiceStatus',
        label: 'インボイス登録状況（登録済／未登録／取消済 等）',
        fieldsAtom: selectableOrTextFieldsAtom,
      },
      {
        key: 'invoiceRegistrationDate',
        label: 'インボイス登録年月日',
        fieldsAtom: dateOrTextFieldsAtom,
      },
      {
        key: 'invoiceDisposalDate',
        label: 'インボイス登録取消年月日',
        fieldsAtom: dateOrTextFieldsAtom,
      },
      {
        key: 'invoiceExpireDate',
        label: 'インボイス登録失効年月日',
        fieldsAtom: dateOrTextFieldsAtom,
      },
      {
        key: 'invoiceUpdateDate',
        label: 'インボイス公表情報更新年月日',
        fieldsAtom: dateOrTextFieldsAtom,
      },
    ],
  },
  {
    id: 'registry',
    title: '法人登記・閉鎖情報',
    defaultExpanded: false,
    items: [
      {
        key: 'corporationStatus',
        label: '法人ステータス（存続中／閉鎖済）',
        fieldsAtom: selectableOrTextFieldsAtom,
      },
      { key: 'closeDate', label: '登記記録の閉鎖年月日', fieldsAtom: dateOrTextFieldsAtom },
      { key: 'closeCause', label: '登記記録の閉鎖事由', fieldsAtom: singleLineTextFieldsAtom },
      {
        key: 'successorCorporateNumber',
        label: '承継先法人番号',
        fieldsAtom: singleLineTextFieldsAtom,
      },
      { key: 'assignmentDate', label: '法人番号指定年月日', fieldsAtom: dateOrTextFieldsAtom },
      {
        key: 'corporateUpdateDate',
        label: '法人情報最終更新年月日',
        fieldsAtom: dateOrTextFieldsAtom,
      },
    ],
  },
  {
    id: 'english',
    title: '英語表記',
    defaultExpanded: false,
    items: [
      { key: 'enName', label: '英語商号', fieldsAtom: singleLineTextFieldsAtom },
      { key: 'enAddress', label: '英語所在地', fieldsAtom: textFieldsAtom },
    ],
  },
  {
    id: 'meta',
    title: '監査メタ情報',
    defaultExpanded: false,
    items: [
      {
        key: 'checkedAt',
        label: '最終照会日時（確認日時・日付）',
        fieldsAtom: dateTimeOrDateOrTextFieldsAtom,
      },
    ],
  },
];

const MappingFieldRow: FC<{ item: MappingItemDef }> = ({ item }) => {
  const fieldAtom = getMappingFieldAtom(item.key);
  const [fieldCode, setFieldCode] = useAtom(fieldAtom);

  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={item.fieldsAtom}
      fieldCode={fieldCode}
      onChange={setFieldCode}
      label={item.label}
      sx={{ width: '100%' }}
    />
  );
};

const MappingGroupAccordion: FC<{ group: MappingGroupDef }> = ({ group }) => {
  const mappings = useAtomValue(mappingsAtom);
  const configuredCount = group.items.filter((item) => Boolean(mappings[item.key])).length;

  return (
    <Accordion variant='outlined' defaultExpanded={group.defaultExpanded}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <div className='flex items-center gap-2'>
          <Typography fontWeight={600} variant='body2'>
            {group.title}
          </Typography>
          {configuredCount > 0 && (
            <Chip
              label={`${configuredCount}件設定済`}
              size='small'
              color='primary'
              variant='outlined'
            />
          )}
        </div>
      </AccordionSummary>
      <AccordionDetails>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          {group.items.map((item) => (
            <MappingFieldRow key={item.key} item={item} />
          ))}
        </div>
      </AccordionDetails>
    </Accordion>
  );
};

export const MappingSection: FC = () => {
  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.condition.section.mappings')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.condition.description.mappings')}
      </PluginFormDescription>

      <div className='flex flex-col gap-2 max-w-4xl'>
        {MAPPING_GROUPS.map((group) => (
          <MappingGroupAccordion key={group.id} group={group} />
        ))}
      </div>
    </PluginFormSection>
  );
};
