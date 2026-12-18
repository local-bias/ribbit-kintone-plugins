import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import forge from 'node-forge';
import { resolvePath } from './cli-utils.mjs';

const { md, pki } = forge;

const ALT_NAME_TYPE_DNS = 2;
const ALT_NAME_TYPE_IP = 7;
const KEY_SIZE = 2048;
const PKG_NAME = 'k2';
const DEFAULT_CA_VALIDITY_DAYS = 7300;
const DEFAULT_CERT_VALIDITY_DAYS = 397;

export const CERT_KEY_FILENAME = 'localhost-key.pem';
export const CERT_FILENAME = 'localhost-cert.pem';

const LOCAL_DOMAINS = ['localhost', 'localhost.localdomain', '127.0.0.1', '0.0.0.0', '::1'];

const isSupported =
  process.platform === 'darwin' || process.platform === 'linux' || process.platform === 'win32';

function getApplicationConfigPath(name) {
  const home = homedir();
  switch (process.platform) {
    case 'darwin':
      return join(home, 'Library', 'Application Support', name);
    case 'win32':
      return join(process.env.LOCALAPPDATA ?? join(home, 'AppData', 'Local'), name);
    default:
      return join(process.env.XDG_CONFIG_HOME ?? join(home, '.config'), name);
  }
}

function getDefaultCaDir() {
  return getApplicationConfigPath(PKG_NAME);
}

function writeFileEnsuringDir(filePath, content, options) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content, options);
}

function generateSerialNumber() {
  const bytes = randomBytes(16);
  // X.509 シリアル番号は正の整数である必要があるため、最上位ビットを 0 にし、0 のみを避ける
  bytes[0] = bytes[0] & 0x7f || 0x01;
  return bytes.toString('hex');
}

function createCertificate(params) {
  const { serialHex, publicKey, subject, issuer, extensions, validity, signWith } = params;
  const cert = pki.createCertificate();
  cert.serialNumber = serialHex;
  cert.publicKey = publicKey;
  cert.setSubject(subject);
  cert.setIssuer(issuer);
  cert.setExtensions(extensions);
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setDate(cert.validity.notAfter.getDate() + validity);
  cert.sign(signWith, md.sha256.create());
  return cert;
}

function generateCertInternal(params) {
  const { subject, issuer, extensions, validity, signWith } = params;
  const serialHex = generateSerialNumber();
  const keyPair = pki.rsa.generateKeyPair(KEY_SIZE);
  const cert = createCertificate({
    serialHex,
    publicKey: keyPair.publicKey,
    subject,
    issuer,
    extensions,
    validity,
    signWith: signWith ? pki.privateKeyFromPem(signWith) : keyPair.privateKey,
  });
  return {
    key: pki.privateKeyToPem(keyPair.privateKey),
    cert: pki.certificateToPem(cert),
  };
}

export function createCA(params = {}) {
  const {
    organization = 'K2 Development CA',
    countryCode = 'JP',
    state = 'Tokyo',
    locality = 'Tokyo',
    validity = DEFAULT_CA_VALIDITY_DAYS,
  } = params;
  const attributes = [
    { name: 'commonName', value: organization },
    { name: 'countryName', value: countryCode },
    { name: 'stateOrProvinceName', value: state },
    { name: 'localityName', value: locality },
    { name: 'organizationName', value: organization },
  ];
  const extensions = [
    { name: 'basicConstraints', cA: true, critical: true },
    { name: 'keyUsage', keyCertSign: true, critical: true },
  ];
  return generateCertInternal({
    subject: attributes,
    issuer: attributes,
    extensions,
    validity,
  });
}

export function createCert(params) {
  const { ca, domains, validity = DEFAULT_CERT_VALIDITY_DAYS } = params;
  const commonName = domains[0];
  if (!commonName) {
    throw new Error('At least one domain is required to create a certificate.');
  }
  const attributes = [{ name: 'commonName', value: commonName }];
  const extensions = [
    { name: 'basicConstraints', cA: false, critical: true },
    {
      name: 'keyUsage',
      digitalSignature: true,
      keyEncipherment: true,
      critical: true,
    },
    { name: 'extKeyUsage', serverAuth: true, clientAuth: true },
    {
      name: 'subjectAltName',
      altNames: domains.map((domain) =>
        isIP(domain)
          ? { type: ALT_NAME_TYPE_IP, ip: domain }
          : { type: ALT_NAME_TYPE_DNS, value: domain }
      ),
    },
  ];
  const caCert = pki.certificateFromPem(ca.cert.toString());
  return generateCertInternal({
    subject: attributes,
    issuer: caCert.subject.attributes,
    extensions,
    validity,
    signWith: ca.key.toString(),
  });
}

function runTrustStoreCommand(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Command failed (${command} exited with status ${result.status})`);
  }
}

function addToTrustStores(certPath) {
  switch (process.platform) {
    case 'darwin':
      console.log('[@repo/k2] Adding certificate to trusted store. Admin rights may be required.');
      runTrustStoreCommand('sudo', [
        'security',
        'add-trusted-cert',
        '-d',
        '-r',
        'trustRoot',
        '-k',
        '/Library/Keychains/System.keychain',
        '-p',
        'ssl',
        '-p',
        'basic',
        certPath,
      ]);
      break;
    case 'linux':
      console.log('[@repo/k2] Adding certificate to trusted store. Admin rights may be required.');
      runTrustStoreCommand('sudo', [
        'cp',
        certPath,
        `/usr/local/share/ca-certificates/${PKG_NAME}.crt`,
      ]);
      runTrustStoreCommand('sudo', ['update-ca-certificates']);
      break;
    case 'win32':
      runTrustStoreCommand('certutil', ['-addstore', '-user', 'root', certPath]);
      break;
  }
}

function ensureCA(options = {}) {
  const {
    caValidity = DEFAULT_CA_VALIDITY_DAYS,
    caDir = getDefaultCaDir(),
    skipTrustStore = false,
  } = options;
  if (!isSupported) {
    throw new Error(`Platform not supported: "${process.platform}"`);
  }
  const rootCAPath = resolve(caDir, 'rootCA.pem');
  const rootCAKeyPath = resolve(caDir, 'rootCA-key.pem');
  if (existsSync(rootCAPath) && existsSync(rootCAKeyPath)) {
    return { rootCAPath, rootCAKeyPath };
  }
  const ca = createCA({ validity: caValidity });
  writeFileEnsuringDir(rootCAPath, ca.cert);
  writeFileEnsuringDir(rootCAKeyPath, ca.key, { mode: 0o600 });
  if (!skipTrustStore) {
    try {
      addToTrustStores(rootCAPath);
    } catch {
      console.warn(
        '⚠ Failed to add CA to system trust store. You may need to trust the certificate manually.'
      );
    }
  }
  return { rootCAPath, rootCAKeyPath };
}

export function certificateFor(requestedDomains = [], options = {}) {
  const validity = options.validity ?? DEFAULT_CERT_VALIDITY_DAYS;
  const { rootCAPath, rootCAKeyPath } = ensureCA(options);
  const requests = Array.isArray(requestedDomains) ? requestedDomains : [requestedDomains];
  const domains = [...new Set([...LOCAL_DOMAINS, ...requests])];
  const ca = {
    cert: readFileSync(rootCAPath),
    key: readFileSync(rootCAKeyPath),
  };
  return createCert({ ca, domains, validity });
}

export function generateCert(outDir, options = {}) {
  const resolvedOutDir = resolvePath(outDir, options.cwd);
  const result = certificateFor([], options);
  writeFileEnsuringDir(join(resolvedOutDir, CERT_FILENAME), result.cert);
  writeFileEnsuringDir(join(resolvedOutDir, CERT_KEY_FILENAME), result.key, { mode: 0o600 });
  return result;
}

export function hasCertificates(certDir, cwd = process.cwd()) {
  const resolvedDir = resolvePath(certDir, cwd);
  return (
    existsSync(join(resolvedDir, CERT_KEY_FILENAME)) && existsSync(join(resolvedDir, CERT_FILENAME))
  );
}

export function loadCertificates(certDir, cwd = process.cwd()) {
  const resolvedDir = resolvePath(certDir, cwd);
  return {
    key: readFileSync(join(resolvedDir, CERT_KEY_FILENAME)),
    cert: readFileSync(join(resolvedDir, CERT_FILENAME)),
  };
}

export function ensureCertificates(certDir, options = {}) {
  if (!hasCertificates(certDir, options.cwd)) {
    generateCert(certDir, options);
  }
  return loadCertificates(certDir, options.cwd);
}
