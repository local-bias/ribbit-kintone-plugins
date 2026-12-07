import {
  Badge,
  Button,
  Card,
  FormDescription,
  FormSection,
  IconButton,
  Inline,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { type FC, useState } from 'react';
import {
  addSecretEntryAtom,
  removeSecretEntryAtom,
  type SecretEntryKind,
  selectedSecretDataAtom,
  selectedSecretHeadersAtom,
  updateSecretEntryAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { SecretEntryDraft } from '@/lib/proxy-config';
import { isValidHttpHeaderName } from '@/lib/url-matcher';

const SecretEntryRow: FC<{
  kind: SecretEntryKind;
  entry: SecretEntryDraft;
  keyLabel: string;
  keyPlaceholder: string;
}> = ({ kind, entry, keyLabel, keyPlaceholder }) => {
  const updateEntry = useSetAtom(updateSecretEntryAtom);
  const removeEntry = useSetAtom(removeSecretEntryAtom);
  const [visible, setVisible] = useState(false);

  const isSaved = entry.persistedKey !== null;
  const hasInvalidHeaderName =
    kind === 'headers' && entry.key.trim().length > 0 && !isValidHttpHeaderName(entry.key);

  return (
    <Card elevation={1} padding='sm' subtle>
      <div className='flex flex-wrap items-start gap-3'>
        <TextField
          size='sm'
          width='md'
          label={keyLabel}
          placeholder={keyPlaceholder}
          value={entry.key}
          error={hasInvalidHeaderName ? t('config.form.secretHeaders.invalidKey') : undefined}
          onChange={(event) =>
            updateEntry({ kind, entryId: entry.id, field: 'key', value: event.target.value })
          }
          autoComplete='off'
          spellCheck={false}
        />

        <div className='min-w-[240px] flex-1'>
          <TextField
            size='sm'
            width='full'
            type={visible ? 'text' : 'password'}
            label={t('config.form.secret.valueLabel')}
            placeholder={
              isSaved
                ? t('config.form.secret.valuePlaceholderSaved')
                : t('config.form.secret.valuePlaceholderNew')
            }
            shrinkLabel={isSaved}
            value={entry.value}
            onChange={(event) =>
              updateEntry({ kind, entryId: entry.id, field: 'value', value: event.target.value })
            }
            autoComplete='new-password'
            spellCheck={false}
            endAdornment={
              <IconButton
                size='sm'
                aria-label={t('config.form.secret.toggleVisibility')}
                title={t('config.form.secret.toggleVisibility')}
                onClick={() => setVisible((prev) => !prev)}
              >
                {visible ? (
                  <EyeOff className='h-4 w-4' strokeWidth={1.6} />
                ) : (
                  <Eye className='h-4 w-4' strokeWidth={1.6} />
                )}
              </IconButton>
            }
          />
        </div>

        <div className='flex h-[44px] items-center'>
          <Inline gap='xs'>
            <Badge tone={isSaved ? 'success' : 'warning'}>
              {isSaved ? t('config.form.secret.savedBadge') : t('config.form.secret.unsavedBadge')}
            </Badge>
            <IconButton
              size='sm'
              tone='destructive'
              aria-label={t('config.form.secret.deleteRow')}
              title={t('config.form.secret.deleteRow')}
              onClick={() => removeEntry({ kind, entryId: entry.id })}
            >
              <Trash2 className='h-4 w-4' strokeWidth={1.6} />
            </IconButton>
          </Inline>
        </div>
      </div>
    </Card>
  );
};

export default function SecretEntriesSection(props: { kind: SecretEntryKind }) {
  const { kind } = props;
  const entries = useAtomValue(
    kind === 'headers' ? selectedSecretHeadersAtom : selectedSecretDataAtom
  );
  const addEntry = useSetAtom(addSecretEntryAtom);

  const isHeader = kind === 'headers';
  const title = isHeader
    ? t('config.form.section.secretHeaders')
    : t('config.form.section.secretData');
  const description = isHeader
    ? t('config.form.description.secretHeaders')
    : t('config.form.description.secretData');
  const addLabel = isHeader ? t('config.form.secretHeaders.add') : t('config.form.secretData.add');
  const emptyText = isHeader
    ? t('config.form.secretHeaders.empty')
    : t('config.form.secretData.empty');
  const keyLabel = isHeader
    ? t('config.form.secretHeaders.keyLabel')
    : t('config.form.secretData.keyLabel');
  const keyPlaceholder = isHeader
    ? t('config.form.secretHeaders.keyPlaceholder')
    : t('config.form.secretData.keyPlaceholder');

  return (
    <FormSection title={title} description={description}>
      <Stack gap='sm'>
        {entries.length === 0 ? (
          <FormDescription>{emptyText}</FormDescription>
        ) : (
          entries.map((entry) => (
            <SecretEntryRow
              key={entry.id}
              kind={kind}
              entry={entry}
              keyLabel={keyLabel}
              keyPlaceholder={keyPlaceholder}
            />
          ))
        )}

        <div className='pt-1'>
          <Button
            variant='primary-outline'
            size='sm'
            startIcon={<Plus className='h-4 w-4' strokeWidth={1.75} />}
            onClick={() => addEntry(kind)}
          >
            {addLabel}
          </Button>
        </div>
      </Stack>
    </FormSection>
  );
}
