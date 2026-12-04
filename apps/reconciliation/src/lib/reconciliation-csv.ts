import type { DiscrepancyStatus, ReconciliationRow } from './reconciliation-engine';

const getCsvStatusLabel = (
  status: DiscrepancyStatus,
  sourceLabel: string,
  targetLabel: string
): string => {
  switch (status) {
    case 'matched':
      return '一致';
    case 'within_tolerance':
      return '許容誤差内';
    case 'value_mismatch':
      return '値不一致';
    case 'source_only':
      return `${sourceLabel}のみ`;
    case 'target_only':
      return `${targetLabel}のみ`;
    case 'duplicate_key':
      return 'キー重複';
  }
};

const PURE_NUMBER_REGEX = /^[+-]?\d+(\.\d+)?$/;

/**
 * CSV セル値を安全にエスケープする（RFC 4180 + 数式インジェクション対策）。
 */
export const escapeCsvCell = (raw: string | number | null | undefined): string => {
  if (raw === null || raw === undefined) {
    return '';
  }
  const str = String(raw);
  const needsFormulaGuard =
    str.length > 0 &&
    !PURE_NUMBER_REGEX.test(str) &&
    (str.startsWith('=') ||
      str.startsWith('+') ||
      str.startsWith('-') ||
      str.startsWith('@') ||
      str.startsWith('\t') ||
      str.startsWith('\r') ||
      str.startsWith('\n'));

  const safe = needsFormulaGuard ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
};

export interface BuildCsvParams {
  rows: ReconciliationRow[];
  sourceLabel: string;
  targetLabel: string;
  sourceDisplayFieldCodes: string[];
  targetDisplayFieldCodes: string[];
  sourceFieldLabels?: Record<string, string>;
  targetFieldLabels?: Record<string, string>;
}

/**
 * 照合結果行を BOM 付き UTF-8 CSV 文字列へ変換する。
 */
export const buildReconciliationCsv = ({
  rows,
  sourceLabel,
  targetLabel,
  sourceDisplayFieldCodes,
  targetDisplayFieldCodes,
  sourceFieldLabels = {},
  targetFieldLabels = {},
}: BuildCsvParams): string => {
  const firstRow = rows[0];
  const keyHeaders = firstRow ? firstRow.displayKeys.map((k) => `キー:${k.label}`) : ['照合キー'];
  const compareHeaders = firstRow
    ? firstRow.fieldDiffs.flatMap((d) => [
        `${d.label}(${sourceLabel})`,
        `${d.label}(${targetLabel})`,
        `${d.label}(差異)`,
      ])
    : [];
  const srcDispHeaders = sourceDisplayFieldCodes
    .filter(Boolean)
    .map((code) => `${sourceLabel}:${sourceFieldLabels[code] || code}`);
  const tgtDispHeaders = targetDisplayFieldCodes
    .filter(Boolean)
    .map((code) => `${targetLabel}:${targetFieldLabels[code] || code}`);

  const headers = [
    'ステータス',
    ...keyHeaders,
    `${sourceLabel}件数`,
    `${targetLabel}件数`,
    ...compareHeaders,
    ...srcDispHeaders,
    ...tgtDispHeaders,
    `${sourceLabel}レコードID`,
    `${targetLabel}レコードID`,
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const keyValues = row.displayKeys.map((k) => k.value || (row.hasEmptyKey ? '(未入力)' : ''));
    const compareValues = row.fieldDiffs.flatMap((d) => {
      let diffText = '';
      if (d.compareType === 'number' && d.diffNumber !== null) {
        diffText = String(d.diffNumber);
      } else if (d.compareType === 'date' && d.diffDays !== null) {
        diffText = `${d.diffDays}日`;
      } else if (d.status === 'mismatch') {
        diffText = '不一致';
      } else if (d.status === 'within_tolerance') {
        diffText = '許容誤差内';
      } else if (d.status === 'matched') {
        diffText = '一致';
      }
      return [d.sourceRaw, d.targetRaw, diffText];
    });

    const srcDispValues = sourceDisplayFieldCodes.filter(Boolean).map((code) =>
      row.sourceRecords
        .map((r) => r.displayValues[code] ?? '')
        .filter(Boolean)
        .join(' / ')
    );
    const tgtDispValues = targetDisplayFieldCodes.filter(Boolean).map((code) =>
      row.targetRecords
        .map((r) => r.displayValues[code] ?? '')
        .filter(Boolean)
        .join(' / ')
    );

    const cells = [
      getCsvStatusLabel(row.status, sourceLabel, targetLabel),
      ...keyValues,
      row.sourceRecords.length,
      row.targetRecords.length,
      ...compareValues,
      ...srcDispValues,
      ...tgtDispValues,
      row.sourceRecords.map((r) => r.id).join(', '),
      row.targetRecords.map((r) => r.id).join(', '),
    ];

    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
};

export const triggerCsvDownload = (csvContent: string, filename: string): void => {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
