const textEncoder = new TextEncoder();

export const encodeUtf8 = (text: string): Uint8Array => textEncoder.encode(text);

export const encodeJson = (value: unknown): Uint8Array =>
  encodeUtf8(`${JSON.stringify(value, null, 2)}\n`);

/**
 * Web Crypto API で SHA-256 の小文字 64 桁 hex 文字列を算出する。
 */
export const sha256Hex = async (bytes: Uint8Array): Promise<string> => {
  const copy = new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  const view = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < view.length; i++) {
    hex += view[i]!.toString(16).padStart(2, '0');
  }
  return hex;
};
