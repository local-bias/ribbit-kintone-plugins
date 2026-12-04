import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, it } from 'vitest';
import {
  buildAttachmentUpdatePayload,
  extractRecordRevision,
  getLatestImageAttachment,
  isImageAttachment,
  mergeSignatureFiles,
} from './kintone-signature';

describe('kintone-signature', () => {
  describe('mergeSignatureFiles', () => {
    it('append モードでは既存ファイルの末尾に追加する', () => {
      const merged = mergeSignatureFiles({
        existingFiles: [{ fileKey: 'old-1' }],
        newFiles: [{ fileKey: 'new-1' }],
        saveMode: 'append',
      });
      expect(merged).toEqual([{ fileKey: 'old-1' }, { fileKey: 'new-1' }]);
    });

    it('replace モードでは新規ファイルのみで置き換える', () => {
      const merged = mergeSignatureFiles({
        existingFiles: [{ fileKey: 'old-1' }, { fileKey: 'old-2' }],
        newFiles: [{ fileKey: 'new-1' }],
        saveMode: 'replace',
      });
      expect(merged).toEqual([{ fileKey: 'new-1' }]);
    });
  });

  describe('buildAttachmentUpdatePayload', () => {
    it('同一添付ファイルフィールドへの複数署名を1つのペイロードへ集約する', () => {
      const currentRecord = {
        sign_file: {
          type: 'FILE',
          value: [
            { fileKey: 'existing-1', name: 'prev.png', contentType: 'image/png', size: '10' },
          ],
        },
        text_field: {
          type: 'SINGLE_LINE_TEXT',
          value: 'hello',
        },
      } as unknown as kintoneAPI.RecordData;

      const payload = buildAttachmentUpdatePayload({
        currentRecord,
        uploads: [
          { fieldCode: 'sign_file', saveMode: 'append', file: { fileKey: 'new-a' } },
          { fieldCode: 'sign_file', saveMode: 'append', file: { fileKey: 'new-b' } },
          { fieldCode: 'text_field', saveMode: 'append', file: { fileKey: 'ignored' } },
        ],
      });

      expect(payload).toEqual({
        sign_file: {
          value: [{ fileKey: 'existing-1' }, { fileKey: 'new-a' }, { fileKey: 'new-b' }],
        },
      });
    });

    it('同一フィールドに replace が含まれる場合は既存を置き換えつつ新規分をすべて残す', () => {
      const currentRecord = {
        sign_file: {
          type: 'FILE',
          value: [
            { fileKey: 'existing-1', name: 'prev.png', contentType: 'image/png', size: '10' },
          ],
        },
      } as unknown as kintoneAPI.RecordData;

      const payload = buildAttachmentUpdatePayload({
        currentRecord,
        uploads: [
          { fieldCode: 'sign_file', saveMode: 'append', file: { fileKey: 'new-a' } },
          { fieldCode: 'sign_file', saveMode: 'replace', file: { fileKey: 'new-b' } },
        ],
      });

      expect(payload).toEqual({
        sign_file: {
          value: [{ fileKey: 'new-a' }, { fileKey: 'new-b' }],
        },
      });
    });
  });

  describe('isImageAttachment / getLatestImageAttachment', () => {
    it('MIME タイプまたは拡張子から画像ファイルを判定し最新の画像を返す', () => {
      expect(isImageAttachment({ contentType: 'image/avif' })).toBe(true);
      expect(isImageAttachment({ name: 'sign.webp' })).toBe(true);
      expect(isImageAttachment({ contentType: 'application/pdf', name: 'doc.pdf' })).toBe(false);

      const record = {
        sign_file: {
          type: 'FILE',
          value: [
            { fileKey: 'f1', name: 'first.png', contentType: 'image/png', size: '100' },
            { fileKey: 'f2', name: 'second.webp', contentType: 'image/webp', size: '200' },
            { fileKey: 'f3', name: 'memo.pdf', contentType: 'application/pdf', size: '300' },
          ],
        },
      } as unknown as kintoneAPI.RecordData;

      expect(getLatestImageAttachment(record, 'sign_file')?.fileKey).toBe('f2');
      expect(getLatestImageAttachment(record, 'missing')).toBeNull();
    });
  });

  describe('extractRecordRevision', () => {
    it('レコードの $revision から楽観的ロック用のリビジョン文字列を取り出せる', () => {
      expect(extractRecordRevision({ $revision: { type: '__REVISION__', value: '12' } })).toBe(
        '12'
      );
      expect(extractRecordRevision({ $revision: { type: '__REVISION__', value: 7 } })).toBe('7');
      expect(extractRecordRevision({ $revision: { type: '__REVISION__', value: '' } })).toBe(
        undefined
      );
      expect(extractRecordRevision({})).toBeUndefined();
    });
  });
});
