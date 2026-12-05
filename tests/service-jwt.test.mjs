import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify, verify } from 'node:crypto';
import { es256Jwt, rs256Jwt, pkcs8FromPem } from '../lib/service-jwt.ts';

const decode = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
const claims = { iss: 'team', iat: 1700000000, exp: 1700000600 };

test('pkcs8FromPem: real newlines, literal \\n escapes, empty key', () => {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const der = privateKey.export({ type: 'pkcs8', format: 'der' });
  assert.deepEqual(Buffer.from(pkcs8FromPem(pem)), der);
  assert.deepEqual(Buffer.from(pkcs8FromPem(pem.trim().replace(/\n/g, '\\n'))), der);
  assert.throws(() => pkcs8FromPem('-----BEGIN PRIVATE KEY-----\n-----END PRIVATE KEY-----'), /empty/);
});

test('es256Jwt: header, claims and a signature that verifies', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const token = await es256Jwt({ pem, keyId: 'KID1', claims });
  const [h, p, s] = token.split('.');
  assert.deepEqual(decode(h), { alg: 'ES256', kid: 'KID1' });
  assert.deepEqual(decode(p), claims);
  assert.ok(verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
  const typed = await es256Jwt({ pem, keyId: 'KID1', claims, typ: 'JWT' });
  assert.deepEqual(decode(typed.split('.')[0]), { alg: 'ES256', kid: 'KID1', typ: 'JWT' });
});

test('rs256Jwt: header, claims and a signature that verifies', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const token = await rs256Jwt({ pem, claims });
  const [h, p, s] = token.split('.');
  assert.deepEqual(decode(h), { alg: 'RS256', typ: 'JWT' });
  assert.deepEqual(decode(p), claims);
  assert.ok(createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, Buffer.from(s, 'base64url')));
});
