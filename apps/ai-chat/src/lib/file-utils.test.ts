import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatHistory, MessageAttachment } from './constants';

const mockUploadFile = vi.fn();

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...actual,
    uploadFile: (...args: unknown[]) => mockUploadFile(...args),
  };
});

import {
  dataUrlToBlob,
  remapHistoryFileKeys,
  uploadHistoryAttachments,
  uploadMessageBase64Attachments,
} from './file-utils';

describe('ai-chat file-utils', () => {
  beforeEach(() => {
    mockUploadFile.mockReset();
  });

  describe('dataUrlToBlob', () => {
    it('MIMEタイプとBase64本体から Blob を復元できる', async () => {
      const base64 = btoa('Hello kintone');
      const blob = dataUrlToBlob(`data:text/plain;base64,${base64}`);

      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('text/plain');
      expect(blob.size).toBe(13);
      expect(await blob.text()).toBe('Hello kintone');
    });

    it('ヘッダーに MIME が無い場合は application/octet-stream にフォールバックする', () => {
      const blob = dataUrlToBlob(`invalid-header,${btoa('abc')}`);
      expect(blob.type).toBe('application/octet-stream');
      expect(blob.size).toBe(3);
    });
  });

  describe('remapHistoryFileKeys', () => {
    const baseHistory: ChatHistory = {
      version: 10,
      id: 'chat-1',
      assistantId: 'asst-1',
      title: 'テスト',
      messages: [
        { id: 'm1', role: 'user', content: '添付なし' },
        {
          id: 'm2',
          role: 'user',
          content: '添付あり',
          attachments: [
            { type: 'file', fileKey: 'temp-1', mimeType: 'image/png', fileName: 'a.png' },
            { type: 'file', fileKey: 'perm-existing', mimeType: 'text/plain', fileName: 'b.txt' },
          ],
        },
      ],
    };

    it('変換マップが空のときは元のオブジェクト参照をそのまま返す', () => {
      const result = remapHistoryFileKeys(baseHistory, new Map());
      expect(result).toBe(baseHistory);
    });

    it('一致する一時 fileKey のみを永続 fileKey に置換し、他は維持する', () => {
      const remapped = remapHistoryFileKeys(baseHistory, new Map([['temp-1', 'perm-1']]));
      expect(remapped).not.toBe(baseHistory);
      expect(remapped.messages[0]).toBe(baseHistory.messages[0]);
      expect(remapped.messages[1]?.attachments).toEqual([
        { type: 'file', fileKey: 'perm-1', mimeType: 'image/png', fileName: 'a.png' },
        { type: 'file', fileKey: 'perm-existing', mimeType: 'text/plain', fileName: 'b.txt' },
      ]);
    });
  });

  describe('uploadHistoryAttachments', () => {
    it('file-base64 をアップロードして file に変換し、既存 fileKey と併せて収集する', async () => {
      mockUploadFile.mockResolvedValueOnce({ fileKey: 'temp-uploaded-1' });

      const history: ChatHistory = {
        version: 10,
        id: 'chat-1',
        assistantId: 'asst-1',
        title: '履歴',
        messages: [
          { id: 'm0', role: 'user', content: '本文のみ' },
          {
            id: 'm1',
            role: 'user',
            content: '既存ファイルのみ',
            attachments: [
              { type: 'file', fileKey: 'perm-old', mimeType: 'image/png', fileName: 'old.png' },
            ],
          },
          {
            id: 'm2',
            role: 'assistant',
            content: '混在メッセージ',
            attachments: [
              {
                type: 'file-base64',
                dataUrl: `data:image/png;base64,${btoa('pngdata')}`,
                mimeType: 'image/png',
                fileName: 'gen.png',
              },
              { type: 'file', fileKey: 'perm-keep', mimeType: 'text/plain', fileName: 'keep.txt' },
            ],
          },
        ],
      };

      const result = await uploadHistoryAttachments(history, '99');

      expect(mockUploadFile).toHaveBeenCalledTimes(1);
      const uploadArg = mockUploadFile.mock.calls[0]?.[0] as {
        file: { name: string; data: Blob };
        guestSpaceId: string | null;
      };
      expect(uploadArg.file.name).toMatch(/_gen\.png$/);
      expect(uploadArg.file.data).toBeInstanceOf(Blob);
      expect(uploadArg.guestSpaceId).toBe('99');

      expect(result.fileKeys).toHaveLength(3);
      expect(new Set(result.fileKeys)).toEqual(
        new Set(['perm-old', 'temp-uploaded-1', 'perm-keep'])
      );
      expect(result.fileKeyToUploadName.get('temp-uploaded-1')).toBe(uploadArg.file.name);
      expect(result.history.messages[2]?.attachments).toEqual([
        { type: 'file', fileKey: 'temp-uploaded-1', mimeType: 'image/png', fileName: 'gen.png' },
        { type: 'file', fileKey: 'perm-keep', mimeType: 'text/plain', fileName: 'keep.txt' },
      ]);
    });
  });

  describe('uploadMessageBase64Attachments', () => {
    it('空配列は API を呼ばず空配列を返す', async () => {
      expect(await uploadMessageBase64Attachments([])).toEqual([]);
      expect(mockUploadFile).not.toHaveBeenCalled();
    });

    it('file-base64 のみを抽出してアップロードし fileKey 一覧を返す', async () => {
      mockUploadFile.mockResolvedValueOnce({ fileKey: 'fk-1' }).mockResolvedValueOnce({
        fileKey: 'fk-2',
      });

      const attachments: MessageAttachment[] = [
        { type: 'file', fileKey: 'already-uploaded', mimeType: 'text/plain', fileName: 'a.txt' },
        {
          type: 'file-base64',
          dataUrl: `data:text/plain;base64,${btoa('one')}`,
          mimeType: 'text/plain',
          fileName: 'one.txt',
        },
        {
          type: 'file-base64',
          dataUrl: `data:text/plain;base64,${btoa('two')}`,
          mimeType: 'text/plain',
          fileName: 'two.txt',
        },
      ];

      const keys = await uploadMessageBase64Attachments(attachments, '42');
      expect(keys).toEqual(['fk-1', 'fk-2']);
      expect(mockUploadFile).toHaveBeenCalledTimes(2);
    });
  });
});
