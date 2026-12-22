import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tooltip,
} from '@repo/design-system';
import DOMPurify from 'dompurify';
import { type Atom, useAtomValue } from 'jotai';
import { Building2, Paperclip, User, Users } from 'lucide-react';
import { type FC, Suspense } from 'react';
import { t } from '@/lib/i18n';
import { resolveLinkHref } from '@/lib/query';
import type { ReferenceFieldData } from './reference-store';

const EntityRow: FC<{ name: string; kind: 'user' | 'group' | 'organization' }> = ({
  name,
  kind,
}) => {
  const Icon = kind === 'group' ? Users : kind === 'organization' ? Building2 : User;
  return (
    <div className='flex items-center gap-1.5 text-sm leading-6 text-fg'>
      <Icon className='size-3.5 shrink-0 text-fg-muted' aria-hidden='true' />
      <span>{name}</span>
    </div>
  );
};

const FieldValueView: FC<{ field: kintoneAPI.Field | undefined }> = ({ field }) => {
  if (!field || field.value === null || field.value === undefined || field.value === '') {
    return null;
  }

  switch (field.type) {
    case 'CALC':
    case 'SINGLE_LINE_TEXT':
    case 'NUMBER':
    case 'DROP_DOWN':
    case 'CREATED_TIME':
    case 'UPDATED_TIME':
    case 'TIME':
    case '__ID__':
    case '__REVISION__':
    case 'RECORD_NUMBER':
    case 'RADIO_BUTTON':
    case 'DATE':
    case 'DATETIME':
    case 'STATUS':
      return <div className='text-sm leading-6 text-fg'>{field.value}</div>;

    case 'CATEGORY':
    case 'CHECK_BOX':
    case 'MULTI_SELECT':
      return (
        <div className='flex flex-col gap-0.5 text-sm leading-6 text-fg'>
          {field.value.map((item, idx) => (
            <div key={`${item}-${idx}`}>{item}</div>
          ))}
        </div>
      );

    case 'MULTI_LINE_TEXT':
      return <div className='whitespace-pre-wrap text-sm leading-6 text-fg'>{field.value}</div>;

    case 'CREATOR':
    case 'MODIFIER':
      return <EntityRow name={field.value.name} kind='user' />;

    case 'RICH_TEXT': {
      const sanitized = DOMPurify.sanitize(field.value);
      return (
        <div
          className='text-sm leading-6 text-fg'
          // biome-ignore lint/security/noDangerouslySetInnerHtml: DOMPurify.sanitize によりサニタイズ済み
          dangerouslySetInnerHTML={{ __html: sanitized }}
        />
      );
    }

    case 'USER_SELECT':
    case 'STATUS_ASSIGNEE':
      return (
        <div className='flex flex-col gap-0.5'>
          {field.value.map((entity, idx) => (
            <EntityRow key={`${entity.code}-${idx}`} name={entity.name} kind='user' />
          ))}
        </div>
      );

    case 'GROUP_SELECT':
      return (
        <div className='flex flex-col gap-0.5'>
          {field.value.map((entity, idx) => (
            <EntityRow key={`${entity.code}-${idx}`} name={entity.name} kind='group' />
          ))}
        </div>
      );

    case 'ORGANIZATION_SELECT':
      return (
        <div className='flex flex-col gap-0.5'>
          {field.value.map((entity, idx) => (
            <EntityRow key={`${entity.code}-${idx}`} name={entity.name} kind='organization' />
          ))}
        </div>
      );

    case 'LINK': {
      const href = resolveLinkHref(field.value);
      if (!href) {
        return <div className='text-sm leading-6 text-fg'>{field.value}</div>;
      }
      const isExternal = /^https?:\/\//i.test(href);
      return (
        <a
          href={href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className='text-sm leading-6 text-primary underline hover:text-primary-hover'
        >
          {field.value}
        </a>
      );
    }

    case 'FILE':
      return (
        <div className='flex flex-col gap-0.5 text-sm leading-6 text-fg'>
          {field.value.map((file, idx) => (
            <div key={`${file.fileKey}-${idx}`} className='flex items-center gap-1.5'>
              <Paperclip className='size-3.5 shrink-0 text-fg-muted' aria-hidden='true' />
              <span>{file.name}</span>
            </div>
          ))}
        </div>
      );

    default:
      if (typeof field.value === 'string') {
        return <div className='text-sm leading-6 text-fg'>{field.value}</div>;
      }
      return (
        <div className='text-xs text-fg-muted'>{t('desktop.unsupported', String(field.type))}</div>
      );
  }
};

const ReferenceFieldContent: FC<{ dataAtom: Atom<Promise<ReferenceFieldData | null>> }> = ({
  dataAtom,
}) => {
  const data = useAtomValue(dataAtom);
  if (!data || !data.field) {
    return null;
  }

  const tooltipText = data.appName
    ? t('desktop.tooltip.withApp', data.appName)
    : t('desktop.tooltip.default');

  if (data.field.type === 'SUBTABLE') {
    const columns =
      data.subtableColumns.length > 0
        ? data.subtableColumns
        : Object.keys(data.field.value[0]?.value ?? {}).map((code) => ({ code, label: code }));

    return (
      <Tooltip content={tooltipText} block>
        <section className='flex flex-col gap-1.5 px-2 py-1'>
          <div className='text-sm font-medium leading-6 text-fg'>{data.fieldLabel}</div>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  {columns.map((column) => (
                    <TableHeaderCell key={column.code}>{column.label}</TableHeaderCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {data.field.value.map((row, rowIndex) => (
                  <TableRow key={row.id || rowIndex}>
                    {columns.map((column) => (
                      <TableCell key={column.code}>
                        <FieldValueView field={row.value[column.code]} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </section>
      </Tooltip>
    );
  }

  return (
    <Tooltip content={tooltipText} block>
      <section className='flex flex-col gap-1 px-2 py-1'>
        <div className='text-sm font-medium leading-6 text-fg'>{data.fieldLabel}</div>
        <div className='min-h-8 rounded-control border border-border bg-surface-muted px-2.5 py-1.5'>
          <FieldValueView field={data.field} />
        </div>
      </section>
    </Tooltip>
  );
};

const FieldSkeleton: FC = () => (
  <div className='flex flex-col gap-1.5 px-2 py-1'>
    <Skeleton width='sm' height='sm' />
    <Skeleton width='full' height='md' />
  </div>
);

export const ReferenceFieldView: FC<{ dataAtom: Atom<Promise<ReferenceFieldData | null>> }> = ({
  dataAtom,
}) => (
  <Suspense fallback={<FieldSkeleton />}>
    <ReferenceFieldContent dataAtom={dataAtom} />
  </Suspense>
);
