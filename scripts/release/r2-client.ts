import { createHash, createHmac } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, sep } from 'node:path';
import type { ObjectStore, R2ListItem, R2PutMeta } from './types';

const CONTENT_TYPES: ReadonlyMap<string, string> = new Map([
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.zip', 'application/zip'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
]);

export function inferContentType(key: string): string {
  const baseName = key.split('/').pop() ?? '';
  if (baseName === 'version') {
    return 'text/plain; charset=utf-8';
  }
  return CONTENT_TYPES.get(extname(baseName).toLowerCase()) ?? 'application/octet-stream';
}

export function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

export function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeS3Path(bucket: string, key?: string): string {
  const encodedBucket = encodeRfc3986(bucket);
  if (!key) return `/${encodedBucket}`;
  const encodedKey = key.split('/').map(encodeRfc3986).join('/');
  return `/${encodedBucket}/${encodedKey}`;
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

export function signAwsV4Request(params: {
  method: string;
  host: string;
  canonicalUri: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  payload: Buffer;
  accessKeyId: string;
  secretAccessKey: string;
  region?: string;
  service?: string;
  now?: Date;
}): Record<string, string> {
  const region = params.region ?? 'auto';
  const service = params.service ?? 's3';
  const { amzDate, dateStamp } = formatAmzDate(params.now ?? new Date());
  const payloadHash = sha256Hex(params.payload);

  const normalizedHeaders: Record<string, string> = {
    host: params.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  for (const [k, v] of Object.entries(params.headers ?? {})) {
    if (v !== undefined) {
      normalizedHeaders[k.toLowerCase()] = v.trim();
    }
  }

  const sortedHeaderKeys = Object.keys(normalizedHeaders).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${normalizedHeaders[k]}\n`)
    .join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const queryEntries = Object.entries(params.query ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const canonicalQueryString = queryEntries
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&');

  const canonicalRequest = [
    params.method.toUpperCase(),
    params.canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    ...normalizedHeaders,
    authorization,
  };
}

function decodeXmlEntities(text: string): string {
  return text
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'");
}

function parseListObjectsV2Xml(xml: string): {
  items: R2ListItem[];
  nextContinuationToken?: string;
} {
  const items: R2ListItem[] = [];
  const contentsRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
  for (const match of xml.matchAll(contentsRegex)) {
    const block = match[1] ?? '';
    const keyMatch = /<Key>([\s\S]*?)<\/Key>/.exec(block);
    const sizeMatch = /<Size>(\d+)<\/Size>/.exec(block);
    const etagMatch = /<ETag>([\s\S]*?)<\/ETag>/.exec(block);
    if (!keyMatch?.[1]) continue;
    items.push({
      key: decodeXmlEntities(keyMatch[1]),
      size: sizeMatch?.[1] ? Number(sizeMatch[1]) : 0,
      etag: etagMatch?.[1] ? decodeXmlEntities(etagMatch[1]).replace(/^"|"$/g, '') : undefined,
    });
  }
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const tokenMatch = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml);
  return {
    items,
    nextContinuationToken:
      truncated && tokenMatch?.[1] ? decodeXmlEntities(tokenMatch[1]) : undefined,
  };
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxAttempts = 3
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, init);
      if (response.status < 500 || attempt === maxAttempts) {
        return response;
      }
      lastError = new Error(`HTTP ${response.status} ${response.statusText}`);
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) break;
    }
    await new Promise((r) => setTimeout(r, 300 * attempt));
  }
  throw lastError;
}

export function createR2ObjectStore(options?: {
  accountId?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  bucket?: string;
}): ObjectStore {
  const accountId = options?.accountId ?? process.env.R2_ACCOUNT_ID;
  const accessKeyId = options?.accessKeyId ?? process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = options?.secretAccessKey ?? process.env.R2_SECRET_ACCESS_KEY;
  const bucket = options?.bucket ?? process.env.R2_BUCKET ?? 'kintone-plugin-releases';

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'R2 の認証情報が不足しています。R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY を設定してください。'
    );
  }

  const host = `${accountId}.r2.cloudflarestorage.com`;

  return {
    bucket,
    async list(prefix: string): Promise<R2ListItem[]> {
      const results: R2ListItem[] = [];
      let continuationToken: string | undefined;
      do {
        const query: Record<string, string> = {
          'list-type': '2',
          prefix,
          ...(continuationToken ? { 'continuation-token': continuationToken } : {}),
        };
        const canonicalUri = encodeS3Path(bucket);
        const signed = signAwsV4Request({
          method: 'GET',
          host,
          canonicalUri,
          query,
          payload: Buffer.alloc(0),
          accessKeyId,
          secretAccessKey,
        });
        const qs = Object.entries(query)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
          .join('&');
        const res = await fetchWithRetry(`https://${host}${canonicalUri}?${qs}`, {
          method: 'GET',
          headers: signed,
        });
        if (!res.ok) {
          throw new Error(`R2 list 失敗 (${res.status}): ${await res.text()}`);
        }
        const parsed = parseListObjectsV2Xml(await res.text());
        results.push(...parsed.items);
        continuationToken = parsed.nextContinuationToken;
      } while (continuationToken);
      return results;
    },

    async get(key: string): Promise<Buffer | null> {
      const canonicalUri = encodeS3Path(bucket, key);
      const signed = signAwsV4Request({
        method: 'GET',
        host,
        canonicalUri,
        payload: Buffer.alloc(0),
        accessKeyId,
        secretAccessKey,
      });
      const res = await fetchWithRetry(`https://${host}${canonicalUri}`, {
        method: 'GET',
        headers: signed,
      });
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        throw new Error(`R2 get 失敗 (${key}, ${res.status}): ${await res.text()}`);
      }
      return Buffer.from(await res.arrayBuffer());
    },

    async put(key: string, body: Buffer, meta?: R2PutMeta): Promise<void> {
      const canonicalUri = encodeS3Path(bucket, key);
      const extraHeaders: Record<string, string> = {
        'content-type': meta?.contentType ?? inferContentType(key),
      };
      if (meta?.cacheControl) {
        extraHeaders['cache-control'] = meta.cacheControl;
      }
      const signed = signAwsV4Request({
        method: 'PUT',
        host,
        canonicalUri,
        headers: extraHeaders,
        payload: body,
        accessKeyId,
        secretAccessKey,
      });
      const res = await fetchWithRetry(`https://${host}${canonicalUri}`, {
        method: 'PUT',
        headers: signed,
        body: new Uint8Array(body),
      });
      if (!res.ok) {
        throw new Error(`R2 put 失敗 (${key}, ${res.status}): ${await res.text()}`);
      }
    },
  };
}

/**
 * テスト・ローカル検証用のファイルシステムベース ObjectStore。
 */
export function createLocalObjectStore(rootDir: string): ObjectStore {
  async function walk(dir: string): Promise<string[]> {
    let entries: Dirent[];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return [];
      throw error;
    }
    const results: string[] = [];
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...(await walk(fullPath)));
      } else if (entry.isFile()) {
        results.push(fullPath);
      }
    }
    return results;
  }

  return {
    bucket: `local:${rootDir}`,
    async list(prefix: string): Promise<R2ListItem[]> {
      const files = await walk(rootDir);
      const items: R2ListItem[] = [];
      for (const fullPath of files) {
        const key = relative(rootDir, fullPath).split(sep).join('/');
        if (!key.startsWith(prefix)) continue;
        const st = await stat(fullPath);
        items.push({ key, size: st.size });
      }
      items.sort((a, b) => a.key.localeCompare(b.key));
      return items;
    },

    async get(key: string): Promise<Buffer | null> {
      try {
        return await readFile(join(rootDir, key));
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
        throw error;
      }
    },

    async put(key: string, body: Buffer): Promise<void> {
      const dest = join(rootDir, key);
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, body);
    },
  };
}
