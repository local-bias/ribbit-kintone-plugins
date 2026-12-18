import { X509Certificate } from 'node:crypto';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CERT_FILENAME,
  CERT_KEY_FILENAME,
  ensureCertificates,
  hasCertificates,
  loadCertificates,
} from './cert.mjs';

const tempDirs: string[] = [];

async function makeTempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'repo-k2-cert-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('cert helpers', () => {
  it('指定ディレクトリに localhost 証明書と秘密鍵を生成して再利用する', async () => {
    const base = await makeTempDir();
    const caDir = join(base, 'ca');
    const certDir = join(base, 'certs');

    expect(hasCertificates(certDir)).toBe(false);

    const first = ensureCertificates(certDir, { caDir, skipTrustStore: true });
    expect(hasCertificates(certDir)).toBe(true);
    expect(first.cert.toString('utf8')).toContain('-----BEGIN CERTIFICATE-----');
    expect(first.key.toString('utf8')).toContain('-----BEGIN RSA PRIVATE KEY-----');

    const keyStat = await stat(join(certDir, CERT_KEY_FILENAME));
    expect(keyStat.mode & 0o777).toBe(0o600);

    // ブラウザ上限（825日 / 398日）以内の有効期間と十分なシリアル番号を持つこと
    const x509 = new X509Certificate(first.cert);
    const validityDays =
      (new Date(x509.validTo).getTime() - new Date(x509.validFrom).getTime()) /
      (1000 * 60 * 60 * 24);
    expect(validityDays).toBeGreaterThan(390);
    expect(validityDays).toBeLessThanOrEqual(398);
    expect(x509.serialNumber.length).toBeGreaterThanOrEqual(16);

    const second = ensureCertificates(certDir, { caDir, skipTrustStore: true });
    expect(second.cert.equals(first.cert)).toBe(true);
    expect(second.key.equals(first.key)).toBe(true);

    const loaded = loadCertificates(certDir);
    expect(loaded.cert.toString('utf8')).toBe(await readFile(join(certDir, CERT_FILENAME), 'utf8'));
  });
});
