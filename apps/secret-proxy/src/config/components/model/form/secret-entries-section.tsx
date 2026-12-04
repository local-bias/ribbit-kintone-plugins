import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { Button, Chip, IconButton, InputAdornment, TextField, Tooltip } from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtomValue, useSetAtom } from 'jotai';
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
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 12,
        padding: '10px 12px',
        borderRadius: 8,
        border: '1px solid #e5e7eb',
        backgroundColor: '#f9fafb',
      }}
    >
      <TextField
        size='small'
        label={keyLabel}
        placeholder={keyPlaceholder}
        value={entry.key}
        error={hasInvalidHeaderName}
        onChange={(event) =>
          updateEntry({ kind, entryId: entry.id, field: 'key', value: event.target.value })
        }
        sx={{ width: 220, backgroundColor: '#ffffff' }}
        slotProps={{
          htmlInput: {
            autoComplete: 'off',
            spellCheck: false,
          },
        }}
      />

      <TextField
        size='small'
        type={visible ? 'text' : 'password'}
        label={t('config.form.secret.valueLabel')}
        placeholder={
          isSaved
            ? t('config.form.secret.valuePlaceholderSaved')
            : t('config.form.secret.valuePlaceholderNew')
        }
        value={entry.value}
        onChange={(event) =>
          updateEntry({ kind, entryId: entry.id, field: 'value', value: event.target.value })
        }
        sx={{ flex: '1 1 260px', minWidth: 240, backgroundColor: '#ffffff' }}
        slotProps={{
          htmlInput: {
            autoComplete: 'new-password',
            spellCheck: false,
          },
          input: {
            endAdornment: (
              <InputAdornment position='end'>
                <IconButton
                  size='small'
                  aria-label={t('config.form.secret.toggleVisibility')}
                  onClick={() => setVisible((prev) => !prev)}
                  edge='end'
                >
                  {visible ? (
                    <VisibilityOffIcon fontSize='small' />
                  ) : (
                    <VisibilityIcon fontSize='small' />
                  )}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />

      <Chip
        size='small'
        label={isSaved ? t('config.form.secret.savedBadge') : t('config.form.secret.unsavedBadge')}
        color={isSaved ? 'success' : 'warning'}
        variant='outlined'
      />

      <Tooltip title={t('config.form.secret.deleteRow')}>
        <IconButton
          size='small'
          color='error'
          aria-label={t('config.form.secret.deleteRow')}
          onClick={() => removeEntry({ kind, entryId: entry.id })}
        >
          <DeleteOutlineIcon fontSize='small' />
        </IconButton>
      </Tooltip>
    </div>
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
    <PluginFormSection>
      <PluginFormTitle>{title}</PluginFormTitle>
      <PluginFormDescription last>{description}</PluginFormDescription>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 760 }}>
        {entries.length === 0 ? (
          <div style={{ fontSize: 13, color: '#6b7280', padding: '4px 0' }}>{emptyText}</div>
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

        <div>
          <Button
            variant='outlined'
            size='small'
            startIcon={<AddIcon />}
            onClick={() => addEntry(kind)}
          >
            {addLabel}
          </Button>
        </div>
      </div>
    </PluginFormSection>
  );
}
