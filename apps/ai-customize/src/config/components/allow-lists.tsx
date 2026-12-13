import { Alert, Autocomplete, TextField } from '@mui/material';
import { loadable } from '@repo/jotai/utils';
import { PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { atom, useAtom, useAtomValue } from 'jotai';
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
type Purpose = 'chat' | 'publish';

function Selection({ purpose, kind }: { purpose: Purpose; kind: keyof typeof directories }) {
  const [selected, setSelected] = useAtom(commonPropertyAtoms[`${purpose}Allowed${kind}`]);
  const result = useAtomValue(directories[kind]);
  const options = result.state === 'hasData' ? result.data : new Map<string, string>();
  return (
    <Autocomplete
      multiple
      freeSolo
      disableCloseOnSelect
      loading={result.state === 'loading'}
      options={Array.from(options.keys())}
      value={selected}
      getOptionLabel={(code) => (options.has(code) ? `${options.get(code)} (${code})` : code)}
      onChange={(_, values) =>
        setSelected([...new Set(values.map((code) => code.trim()).filter(Boolean))])
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label={t(`config.allow.${kind}`)}
          helperText={result.state === 'hasError' ? t('config.allow.fallback') : undefined}
        />
      )}
      sx={{ width: 420, maxWidth: '100%' }}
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
    <fieldset className='grid gap-4 border-0 p-0'>
      <legend className='mb-3'>{t(`config.ai.allowList.${purpose}`, summary)}</legend>
      <div className='flex flex-wrap gap-4'>
        <Selection purpose={purpose} kind='Users' />
        <Selection purpose={purpose} kind='Groups' />
        <Selection purpose={purpose} kind='Organizations' />
      </div>
    </fieldset>
  );
}

export default function AllowLists() {
  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.allow.title')}</PluginFormTitle>
      <div className='grid gap-4'>
        <Alert severity='info'>{t('config.ai.allowList.note')}</Alert>
        <AllowList purpose='chat' />
        <AllowList purpose='publish' />
      </div>
    </PluginFormSection>
  );
}
