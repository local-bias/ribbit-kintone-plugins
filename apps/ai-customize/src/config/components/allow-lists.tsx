import {
  Alert,
  Card,
  type ComboboxOption,
  FormSection,
  MultiCombobox,
  Stack,
} from '@repo/design-system';
import { loadable } from '@repo/jotai/utils';
import { atom, useAtom, useAtomValue } from 'jotai';
import { Building2, User, Users } from 'lucide-react';
import { useMemo } from 'react';
import { commonPropertyAtoms } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

type Directory = 'users' | 'groups' | 'organizations';
type Entity = { code: string; name: string };

// User APIの一括取得ヘルパーは先頭100件のみ。必要になった種類だけページ送りする。
const directory = (name: Directory) =>
  loadable(
    atom(async () => {
      const options = new Map<string, string>();
      for (let offset = 0; ; offset += 100) {
        const response = (await kintone.api(kintone.api.url(`/v1/${name}`), 'GET', {
          offset,
          size: 100,
        })) as Record<Directory, Entity[]>;
        const before = options.size;
        for (const { code, name: label } of response[name]) options.set(code, label);
        if (response[name].length < 100) return options;
        if (options.size === before) throw new Error('Invalid directory response');
      }
    })
  );

const directories = {
  Users: directory('users'),
  Groups: directory('groups'),
  Organizations: directory('organizations'),
};
type DirectoryKind = keyof typeof directories;
type Purpose = 'chat' | 'publish';

const DIRECTORY_ICONS: Record<DirectoryKind, typeof User> = {
  Users: User,
  Groups: Users,
  Organizations: Building2,
};

function Selection({ purpose, kind }: { purpose: Purpose; kind: DirectoryKind }) {
  const [selected, setSelected] = useAtom(commonPropertyAtoms[`${purpose}Allowed${kind}`]);
  const result = useAtomValue(directories[kind]);
  const Icon = DIRECTORY_ICONS[kind];

  const options = useMemo<ComboboxOption[]>(() => {
    if (result.state !== 'hasData') {
      return [];
    }
    return Array.from(result.data.entries()).map(([code, name]) => ({
      value: code,
      label: name,
      meta: code,
      icon: <Icon className='size-3.5' strokeWidth={1.75} />,
    }));
  }, [Icon, result]);

  return (
    <MultiCombobox
      freeSolo
      disableCloseOnSelect
      loading={result.state === 'loading'}
      options={options}
      values={selected}
      label={t(`config.allow.${kind}`)}
      helperText={result.state === 'hasError' ? t('config.allow.fallback') : undefined}
      onChange={(values) =>
        setSelected([...new Set(values.map((code) => code.trim()).filter(Boolean))])
      }
      width='full'
    />
  );
}

function AllowList({ purpose }: { purpose: Purpose }) {
  const users = useAtomValue(commonPropertyAtoms[`${purpose}AllowedUsers`]);
  const groups = useAtomValue(commonPropertyAtoms[`${purpose}AllowedGroups`]);
  const organizations = useAtomValue(commonPropertyAtoms[`${purpose}AllowedOrganizations`]);
  const summary =
    users.length + groups.length + organizations.length === 0
      ? t('config.ai.allowList.adminsOnly')
      : t(
          'config.ai.allowList.configured',
          String(users.length),
          String(groups.length),
          String(organizations.length)
        );
  return (
    <Card padding='md' subtle>
      <fieldset className='m-0 border-0 p-0'>
        <legend className='mb-4 text-sm font-semibold text-fg'>
          {t(`config.ai.allowList.${purpose}`, summary)}
        </legend>
        <div className='grid grid-cols-1 gap-4 lg:grid-cols-3'>
          <Selection purpose={purpose} kind='Users' />
          <Selection purpose={purpose} kind='Groups' />
          <Selection purpose={purpose} kind='Organizations' />
        </div>
      </fieldset>
    </Card>
  );
}

export default function AllowLists() {
  return (
    <FormSection title={t('config.allow.title')}>
      <Stack gap='md'>
        <Alert tone='info'>{t('config.ai.allowList.note')}</Alert>
        <AllowList purpose='chat' />
        <AllowList purpose='publish' />
      </Stack>
    </FormSection>
  );
}
