import { Plus, Trash2 } from 'lucide-react';
import { type FC, useState } from 'react';
import type { KintoneFieldSummary } from '@/lib/ai/mapping-types';
import {
  createDefaultFieldFormat,
  type DateFormatPattern,
  type FieldBinding,
  type FieldFormatKind,
  type ReportTemplateDocument,
  type RoundingMode,
  type SystemBindingKey,
} from '@/schema/report-template';
import { RichFieldSelect } from './rich-field-select';

type BindingsPanelProps = {
  document: ReportTemplateDocument;
  fields: KintoneFieldSummary[];
  primaryFontName: string;
  onUpdateDocument: (next: ReportTemplateDocument, bumpCanvasRevision: boolean) => void;
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  border: '1px solid #d1d5db',
  borderRadius: 6,
  fontSize: 12,
  backgroundColor: '#fff',
  color: '#111827',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 600,
  color: '#4b5563',
  marginBottom: 4,
};

const inferFormatKind = (kintoneType: string): FieldFormatKind => {
  switch (kintoneType) {
    case 'NUMBER':
    case 'CALC':
      return 'number';
    case 'DATE':
      return 'date';
    case 'DATETIME':
    case 'CREATED_TIME':
    case 'UPDATED_TIME':
      return 'datetime';
    case 'FILE':
      return 'image';
    default:
      return 'text';
  }
};

export const BindingsPanel: FC<BindingsPanelProps> = ({
  document: doc,
  fields,
  primaryFontName,
  onUpdateDocument,
}) => {
  const [quickFieldCode, setQuickFieldCode] = useState('');

  const normalFields = fields.filter((f) => f.type !== 'SUBTABLE');
  const subtables = fields.filter((f) => f.type === 'SUBTABLE');

  // デザイナー上に存在する全 schema 名と種別を収集
  const schemaTypeMap = new Map<string, string>();
  const schemaNames: string[] = [];
  for (const page of doc.schemas) {
    for (const item of page) {
      if (item.name && !schemaTypeMap.has(item.name)) {
        schemaNames.push(item.name);
        schemaTypeMap.set(item.name, item.type);
      }
    }
  }

  const bindingMap = new Map(doc.bindings.map((b) => [b.schemaName, b]));

  const upsertBinding = (nextBinding: FieldBinding) => {
    const exists = doc.bindings.some((b) => b.schemaName === nextBinding.schemaName);
    const nextBindings = exists
      ? doc.bindings.map((b) => (b.schemaName === nextBinding.schemaName ? nextBinding : b))
      : [...doc.bindings, nextBinding];
    onUpdateDocument({ ...doc, bindings: nextBindings }, false);
  };

  const removeBinding = (schemaName: string) => {
    onUpdateDocument(
      { ...doc, bindings: doc.bindings.filter((b) => b.schemaName !== schemaName) },
      false
    );
  };

  /** 選択した kintone フィールドを即座に1ページ目へ追加＋バインディング作成 */
  const handleQuickAddField = () => {
    if (!quickFieldCode) return;
    const field = normalFields.find((f) => f.code === quickFieldCode);
    if (!field) return;

    const baseName = field.code.replace(/[^A-Za-z0-9_]/g, '_') || 'field';
    let uniqueName = baseName;
    let seq = 2;
    while (schemaNames.includes(uniqueName)) {
      uniqueName = `${baseName}_${seq}`;
      seq += 1;
    }

    const kind = inferFormatKind(field.type);
    const offset = (doc.schemas[0]?.length ?? 0) % 12;
    const newSchema =
      kind === 'image'
        ? {
            name: uniqueName,
            type: 'image',
            position: { x: 20, y: 20 + offset * 12 },
            width: 35,
            height: 35,
            content: '',
          }
        : {
            name: uniqueName,
            type: 'text',
            position: { x: 20, y: 20 + offset * 10 },
            width: 65,
            height: 8,
            fontSize: 10,
            alignment: kind === 'number' ? 'right' : 'left',
            fontName: doc.fontName || primaryFontName,
            content: field.label || field.code,
          };

    const nextPages = (doc.schemas.length > 0 ? doc.schemas : [[]]).map((p, idx) =>
      idx === 0 ? [...p, newSchema] : [...p]
    );
    const newBinding: FieldBinding = {
      schemaName: uniqueName,
      sourceType: 'field',
      fieldCode: field.code,
      subtableCode: '',
      subtableColumnCode: '',
      systemKey: 'pageOfTotal',
      format: createDefaultFieldFormat(kind),
    };

    onUpdateDocument(
      {
        ...doc,
        schemas: nextPages,
        bindings: [...doc.bindings, newBinding],
      },
      true
    );
    setQuickFieldCode('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* ワンクリック配置 */}
      <div
        style={{
          padding: 10,
          border: '1px solid #e5e7eb',
          borderRadius: 8,
          backgroundColor: '#f9fafb',
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 700, color: '#1f2937', marginBottom: 6 }}>
          kintoneフィールドを素早く配置
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <RichFieldSelect
              options={normalFields}
              value={quickFieldCode}
              onChange={setQuickFieldCode}
              placeholder='配置するフィールドを検索...'
            />
          </div>
          <button
            type='button'
            disabled={!quickFieldCode}
            onClick={handleQuickAddField}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '6px 10px',
              borderRadius: 6,
              border: 'none',
              backgroundColor: quickFieldCode ? '#2563eb' : '#9ca3af',
              color: '#fff',
              fontSize: 12,
              fontWeight: 600,
              cursor: quickFieldCode ? 'pointer' : 'not-allowed',
              whiteSpace: 'nowrap',
            }}
          >
            <Plus size={14} /> 追加
          </button>
        </div>
      </div>

      {schemaNames.length === 0 ? (
        <div style={{ fontSize: 12, color: '#6b7280', lineHeight: 1.6 }}>
          キャンバス上にまだ要素がありません。上のクイック追加・左側のデザイナーツールバー・または「AIマッピング」タブから要素を配置してください。
        </div>
      ) : (
        schemaNames.map((schemaName) => {
          const binding: FieldBinding = bindingMap.get(schemaName) ?? {
            schemaName,
            sourceType: 'static',
            fieldCode: '',
            subtableCode: '',
            subtableColumnCode: '',
            systemKey: 'pageOfTotal',
            format: createDefaultFieldFormat('text'),
          };
          const selectedSubtable = subtables.find((st) => st.code === binding.subtableCode);

          return (
            <div
              key={schemaName}
              style={{
                padding: 10,
                border: '1px solid #e5e7eb',
                borderRadius: 8,
                backgroundColor: '#fff',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>
                  {schemaName}
                </span>
                {bindingMap.has(schemaName) && (
                  <button
                    type='button'
                    title='紐付けをクリア'
                    onClick={() => removeBinding(schemaName)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#9ca3af',
                      cursor: 'pointer',
                      padding: 2,
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <label style={{ display: 'block' }}>
                <span style={labelStyle}>データ取得元</span>
                <select
                  style={inputStyle}
                  value={binding.sourceType}
                  onChange={(e) =>
                    upsertBinding({
                      ...binding,
                      sourceType: e.target.value as FieldBinding['sourceType'],
                    })
                  }
                >
                  <option value='static'>固定値（デザイナーの文字・図形をそのまま出力）</option>
                  <option value='field'>kintone 通常フィールド</option>
                  <option value='subtable-column'>サブテーブル列（明細行）</option>
                  <option value='system'>システム値（ページ番号・出力日・レコードID）</option>
                </select>
              </label>

              {binding.sourceType === 'field' && (
                <div>
                  <span style={labelStyle}>フィールド</span>
                  <RichFieldSelect
                    options={normalFields}
                    value={binding.fieldCode}
                    onChange={(code) => {
                      const matched = normalFields.find((f) => f.code === code);
                      upsertBinding({
                        ...binding,
                        fieldCode: code,
                        format: matched
                          ? { ...binding.format, kind: inferFormatKind(matched.type) }
                          : binding.format,
                      });
                    }}
                  />
                </div>
              )}

              {binding.sourceType === 'subtable-column' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div>
                    <span style={labelStyle}>サブテーブル</span>
                    <RichFieldSelect
                      options={subtables}
                      value={binding.subtableCode}
                      onChange={(code) =>
                        upsertBinding({
                          ...binding,
                          subtableCode: code,
                          subtableColumnCode: '',
                        })
                      }
                      placeholder='サブテーブルを検索...'
                    />
                  </div>
                  {schemaTypeMap.get(schemaName) === 'table' ? (
                    <label style={{ display: 'block' }}>
                      <span style={labelStyle}>列フィールドコード（カンマ区切りで複数列指定）</span>
                      <input
                        style={inputStyle}
                        placeholder='例: 品名,数量,単価,金額'
                        value={binding.subtableColumnCode}
                        onChange={(e) =>
                          upsertBinding({
                            ...binding,
                            subtableColumnCode: e.target.value,
                          })
                        }
                      />
                    </label>
                  ) : (
                    <div>
                      <span style={labelStyle}>列フィールド</span>
                      <RichFieldSelect
                        options={selectedSubtable?.subtableColumns ?? []}
                        value={binding.subtableColumnCode}
                        onChange={(colCode) => {
                          const col = selectedSubtable?.subtableColumns?.find(
                            (c) => c.code === colCode
                          );
                          upsertBinding({
                            ...binding,
                            subtableColumnCode: colCode,
                            format: col
                              ? { ...binding.format, kind: inferFormatKind(col.type) }
                              : binding.format,
                          });
                        }}
                        placeholder='列フィールドを検索...'
                      />
                    </div>
                  )}
                </div>
              )}

              {binding.sourceType === 'system' && (
                <label style={{ display: 'block' }}>
                  <span style={labelStyle}>システム項目</span>
                  <select
                    style={inputStyle}
                    value={binding.systemKey}
                    onChange={(e) =>
                      upsertBinding({
                        ...binding,
                        systemKey: e.target.value as SystemBindingKey,
                      })
                    }
                  >
                    <option value='pageOfTotal'>ページ番号 / 総ページ数 (例: 1 / 3)</option>
                    <option value='page'>現在ページ番号</option>
                    <option value='totalPages'>総ページ数</option>
                    <option value='today'>出力日</option>
                    <option value='now'>出力日時</option>
                    <option value='recordId'>レコードID</option>
                    <option value='appId'>アプリID</option>
                    <option value='templateName'>テンプレート名</option>
                  </select>
                </label>
              )}

              {binding.sourceType !== 'static' && (
                <>
                  <label style={{ display: 'block' }}>
                    <span style={labelStyle}>書式タイプ</span>
                    <select
                      style={inputStyle}
                      value={binding.format.kind}
                      onChange={(e) =>
                        upsertBinding({
                          ...binding,
                          format: {
                            ...binding.format,
                            kind: e.target.value as FieldFormatKind,
                          },
                        })
                      }
                    >
                      <option value='text'>テキスト</option>
                      <option value='number'>数値（カンマ・端数処理）</option>
                      <option value='date'>日付（西暦・和暦）</option>
                      <option value='datetime'>日時</option>
                      <option value='image'>添付ファイル画像</option>
                      <option value='page-number'>ページ番号テンプレート</option>
                    </select>
                  </label>

                  {binding.format.kind === 'number' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <label
                        style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}
                      >
                        <input
                          type='checkbox'
                          checked={binding.format.thousandsSeparator}
                          onChange={(e) =>
                            upsertBinding({
                              ...binding,
                              format: {
                                ...binding.format,
                                thousandsSeparator: e.target.checked,
                              },
                            })
                          }
                        />
                        3桁カンマ
                      </label>
                      <select
                        style={inputStyle}
                        value={binding.format.roundingMode}
                        onChange={(e) =>
                          upsertBinding({
                            ...binding,
                            format: {
                              ...binding.format,
                              roundingMode: e.target.value as RoundingMode,
                            },
                          })
                        }
                      >
                        <option value='round'>四捨五入</option>
                        <option value='floor'>切り捨て</option>
                        <option value='ceil'>切り上げ</option>
                      </select>
                      <input
                        style={inputStyle}
                        type='number'
                        min={0}
                        max={6}
                        placeholder='小数桁数(空=そのまま)'
                        value={binding.format.decimalPlaces ?? ''}
                        onChange={(e) => {
                          const rawVal = e.target.value.trim();
                          if (rawVal === '') {
                            upsertBinding({
                              ...binding,
                              format: { ...binding.format, decimalPlaces: null },
                            });
                            return;
                          }
                          const parsed = Number.parseInt(rawVal, 10);
                          if (!Number.isFinite(parsed)) return;
                          upsertBinding({
                            ...binding,
                            format: {
                              ...binding.format,
                              decimalPlaces: Math.min(6, Math.max(0, parsed)),
                            },
                          });
                        }}
                      />
                    </div>
                  )}

                  {binding.format.kind === 'page-number' && (
                    <label style={{ display: 'block' }}>
                      <span style={labelStyle}>ページ番号テンプレート</span>
                      <input
                        style={inputStyle}
                        placeholder='{{page}} / {{totalPages}}'
                        value={binding.format.pageNumberTemplate}
                        onChange={(e) =>
                          upsertBinding({
                            ...binding,
                            format: {
                              ...binding.format,
                              pageNumberTemplate: e.target.value,
                            },
                          })
                        }
                      />
                    </label>
                  )}

                  {(binding.format.kind === 'date' || binding.format.kind === 'datetime') && (
                    <label style={{ display: 'block' }}>
                      <span style={labelStyle}>日付フォーマット</span>
                      <select
                        style={inputStyle}
                        value={binding.format.dateFormat}
                        onChange={(e) =>
                          upsertBinding({
                            ...binding,
                            format: {
                              ...binding.format,
                              dateFormat: e.target.value as DateFormatPattern,
                            },
                          })
                        }
                      >
                        <option value='yyyy/MM/dd'>2026/12/12</option>
                        <option value='yyyy-MM-dd'>2026-12-12</option>
                        <option value='yyyy年M月d日'>2026年12月12日</option>
                        <option value='wareki-long'>令和8年12月12日</option>
                        <option value='wareki-short'>R8.12.12</option>
                        <option value='yyyy/MM/dd HH:mm'>2026/12/12 09:30</option>
                        <option value='yyyy年M月d日 HH:mm'>2026年12月12日 09:30</option>
                      </select>
                    </label>
                  )}

                  {binding.format.kind === 'image' && (
                    <label style={{ display: 'block' }}>
                      <span style={labelStyle}>添付ファイル番号（0＝1枚目）</span>
                      <input
                        style={inputStyle}
                        type='number'
                        min={0}
                        value={binding.format.attachmentIndex}
                        onChange={(e) =>
                          upsertBinding({
                            ...binding,
                            format: {
                              ...binding.format,
                              attachmentIndex: Math.max(
                                0,
                                Number.parseInt(e.target.value, 10) || 0
                              ),
                            },
                          })
                        }
                      />
                    </label>
                  )}

                  {binding.format.kind !== 'image' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <label style={{ display: 'block' }}>
                        <span style={labelStyle}>接頭辞</span>
                        <input
                          style={inputStyle}
                          placeholder='例: ¥'
                          value={binding.format.prefix}
                          onChange={(e) =>
                            upsertBinding({
                              ...binding,
                              format: { ...binding.format, prefix: e.target.value },
                            })
                          }
                        />
                      </label>
                      <label style={{ display: 'block' }}>
                        <span style={labelStyle}>接尾辞</span>
                        <input
                          style={inputStyle}
                          placeholder='例: 円 / 御中'
                          value={binding.format.suffix}
                          onChange={(e) =>
                            upsertBinding({
                              ...binding,
                              format: { ...binding.format, suffix: e.target.value },
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
