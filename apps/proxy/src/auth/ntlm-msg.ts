/**
 * Minimal NTLM v1 / v2 message builder. Just enough to do the
 * Type-1 → Type-2 → Type-3 handshake. NTLMv2 response is preferred.
 *
 * Protocol reference: https://davenport.sourceforge.net/ntlm.html
 */
import { createHash, createHmac, randomBytes, createCipheriv } from 'node:crypto';

const NTLMSSP_SIGNATURE = Buffer.from('NTLMSSP\0', 'binary');

const FLAGS = {
  NEGOTIATE_UNICODE: 0x00000001,
  NEGOTIATE_OEM: 0x00000002,
  REQUEST_TARGET: 0x00000004,
  NEGOTIATE_NTLM: 0x00000200,
  NEGOTIATE_ALWAYS_SIGN: 0x00008000,
  NEGOTIATE_NTLM2_KEY: 0x00080000,
  NEGOTIATE_TARGET_INFO: 0x00800000,
  NEGOTIATE_VERSION: 0x02000000,
  NEGOTIATE_128: 0x20000000,
  NEGOTIATE_KEY_EXCH: 0x40000000,
  NEGOTIATE_56: 0x80000000,
};

export function buildType1(domain = '', workstation = ''): Buffer {
  const flags =
    FLAGS.NEGOTIATE_UNICODE |
    FLAGS.NEGOTIATE_OEM |
    FLAGS.REQUEST_TARGET |
    FLAGS.NEGOTIATE_NTLM |
    FLAGS.NEGOTIATE_ALWAYS_SIGN |
    FLAGS.NEGOTIATE_NTLM2_KEY |
    FLAGS.NEGOTIATE_TARGET_INFO |
    FLAGS.NEGOTIATE_128;

  const dom = Buffer.from(domain, 'ascii');
  const ws = Buffer.from(workstation, 'ascii');
  const buf = Buffer.alloc(32 + dom.length + ws.length);
  let o = 0;
  NTLMSSP_SIGNATURE.copy(buf, o);
  o += 8;
  buf.writeUInt32LE(1, o); o += 4; // Type 1
  buf.writeUInt32LE(flags, o); o += 4;
  // Domain security buffer
  buf.writeUInt16LE(dom.length, o); o += 2;
  buf.writeUInt16LE(dom.length, o); o += 2;
  buf.writeUInt32LE(32 + ws.length, o); o += 4;
  // Workstation security buffer
  buf.writeUInt16LE(ws.length, o); o += 2;
  buf.writeUInt16LE(ws.length, o); o += 2;
  buf.writeUInt32LE(32, o); o += 4;
  ws.copy(buf, 32);
  dom.copy(buf, 32 + ws.length);
  return buf;
}

export interface Type2 {
  challenge: Buffer; // 8 bytes server challenge
  flags: number;
  targetName?: string;
  targetInfo?: Buffer;
}

export function parseType2(b: Buffer): Type2 {
  if (!b.subarray(0, 8).equals(NTLMSSP_SIGNATURE)) throw new Error('not NTLMSSP');
  if (b.readUInt32LE(8) !== 2) throw new Error('not type 2');
  const targetNameLen = b.readUInt16LE(12);
  const targetNameOffset = b.readUInt32LE(16);
  const flags = b.readUInt32LE(20);
  const challenge = b.subarray(24, 32);
  let targetInfo: Buffer | undefined;
  if (b.length >= 48) {
    const tiLen = b.readUInt16LE(40);
    const tiOff = b.readUInt32LE(44);
    if (tiLen > 0 && tiOff + tiLen <= b.length) targetInfo = b.subarray(tiOff, tiOff + tiLen);
  }
  let targetName: string | undefined;
  if (targetNameLen > 0 && targetNameOffset + targetNameLen <= b.length) {
    targetName = b.subarray(targetNameOffset, targetNameOffset + targetNameLen).toString('utf16le');
  }
  return { challenge, flags, targetName, targetInfo };
}

export function buildType3(
  type2: Type2,
  username: string,
  password: string,
  domain = '',
  workstation = '',
): Buffer {
  const u16 = (s: string) => Buffer.from(s, 'utf16le');

  // NTLMv2 response.
  const ntlmHash = ntowfV2(username, password, domain || type2.targetName || '');
  const clientChallenge = randomBytes(8);
  const ts = ntlmTimestamp();
  const blob = Buffer.concat([
    Buffer.from([0x01, 0x01, 0, 0]),
    Buffer.alloc(4),
    ts,
    clientChallenge,
    Buffer.alloc(4),
    type2.targetInfo ?? Buffer.alloc(0),
    Buffer.alloc(4),
  ]);
  const ntProofStr = createHmac('md5', ntlmHash)
    .update(Buffer.concat([type2.challenge, blob]))
    .digest();
  const ntResponse = Buffer.concat([ntProofStr, blob]);

  // LMv2 response.
  const lmResponse = Buffer.concat([
    createHmac('md5', ntlmHash).update(Buffer.concat([type2.challenge, clientChallenge])).digest(),
    clientChallenge,
  ]);

  const userU16 = u16(username);
  const domU16 = u16(domain);
  const wsU16 = u16(workstation);

  // No session key for v1 of this implementation.
  const sessionKey = Buffer.alloc(0);

  const offsets = {
    lm: 64,
    nt: 64 + lmResponse.length,
    domain: 64 + lmResponse.length + ntResponse.length,
    user: 64 + lmResponse.length + ntResponse.length + domU16.length,
    ws: 64 + lmResponse.length + ntResponse.length + domU16.length + userU16.length,
    sessionKey:
      64 + lmResponse.length + ntResponse.length + domU16.length + userU16.length + wsU16.length,
  };

  const total = offsets.sessionKey + sessionKey.length;
  const buf = Buffer.alloc(total);
  let o = 0;
  NTLMSSP_SIGNATURE.copy(buf, o); o += 8;
  buf.writeUInt32LE(3, o); o += 4; // Type 3
  // LM response sec buf
  buf.writeUInt16LE(lmResponse.length, o); o += 2;
  buf.writeUInt16LE(lmResponse.length, o); o += 2;
  buf.writeUInt32LE(offsets.lm, o); o += 4;
  // NT response sec buf
  buf.writeUInt16LE(ntResponse.length, o); o += 2;
  buf.writeUInt16LE(ntResponse.length, o); o += 2;
  buf.writeUInt32LE(offsets.nt, o); o += 4;
  // Domain
  buf.writeUInt16LE(domU16.length, o); o += 2;
  buf.writeUInt16LE(domU16.length, o); o += 2;
  buf.writeUInt32LE(offsets.domain, o); o += 4;
  // User
  buf.writeUInt16LE(userU16.length, o); o += 2;
  buf.writeUInt16LE(userU16.length, o); o += 2;
  buf.writeUInt32LE(offsets.user, o); o += 4;
  // Workstation
  buf.writeUInt16LE(wsU16.length, o); o += 2;
  buf.writeUInt16LE(wsU16.length, o); o += 2;
  buf.writeUInt32LE(offsets.ws, o); o += 4;
  // Session key
  buf.writeUInt16LE(sessionKey.length, o); o += 2;
  buf.writeUInt16LE(sessionKey.length, o); o += 2;
  buf.writeUInt32LE(offsets.sessionKey, o); o += 4;
  // Flags (echo of negotiated)
  buf.writeUInt32LE(type2.flags, o); o += 4;

  lmResponse.copy(buf, offsets.lm);
  ntResponse.copy(buf, offsets.nt);
  domU16.copy(buf, offsets.domain);
  userU16.copy(buf, offsets.user);
  wsU16.copy(buf, offsets.ws);
  sessionKey.copy(buf, offsets.sessionKey);
  return buf;
}

function ntowfV2(user: string, password: string, domain: string): Buffer {
  // NT password hash: MD4 of UTF-16LE password.
  // Node's crypto removed MD4 in some builds; provide fallback.
  let md4: Buffer;
  try {
    md4 = createHash('md4').update(Buffer.from(password, 'utf16le')).digest();
  } catch {
    md4 = md4Fallback(Buffer.from(password, 'utf16le'));
  }
  return createHmac('md5', md4)
    .update(Buffer.from(user.toUpperCase() + domain, 'utf16le'))
    .digest();
}

function ntlmTimestamp(): Buffer {
  // 100-nanosecond intervals since 1601-01-01 in little-endian uint64.
  const epoch = 11644473600000n;
  const ms = BigInt(Date.now()) + epoch;
  const ticks = ms * 10000n;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(ticks);
  return buf;
}

/* ------- MD4 fallback (RFC 1320). Keeps proxy independent of OpenSSL legacy. */
function md4Fallback(input: Buffer): Buffer {
  const F = (x: number, y: number, z: number) => (x & y) | (~x & z);
  const G = (x: number, y: number, z: number) => (x & y) | (x & z) | (y & z);
  const H = (x: number, y: number, z: number) => x ^ y ^ z;
  const rotl = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0;
  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476;
  // Pad
  const len = input.length;
  const padded = Buffer.alloc(((len + 8) >> 6 << 6) + 64);
  input.copy(padded);
  padded[len] = 0x80;
  padded.writeUInt32LE(len * 8, padded.length - 8);
  // Process
  for (let i = 0; i < padded.length; i += 64) {
    const x: number[] = [];
    for (let j = 0; j < 16; j++) x.push(padded.readUInt32LE(i + j * 4));
    let a = h0, b = h1, c = h2, d = h3;
    for (const k of [0, 4, 8, 12]) {
      a = rotl((a + F(b, c, d) + x[k]) >>> 0, 3);
      d = rotl((d + F(a, b, c) + x[k + 1]) >>> 0, 7);
      c = rotl((c + F(d, a, b) + x[k + 2]) >>> 0, 11);
      b = rotl((b + F(c, d, a) + x[k + 3]) >>> 0, 19);
    }
    for (const k of [0, 1, 2, 3]) {
      a = rotl((a + G(b, c, d) + x[k] + 0x5a827999) >>> 0, 3);
      d = rotl((d + G(a, b, c) + x[k + 4] + 0x5a827999) >>> 0, 5);
      c = rotl((c + G(d, a, b) + x[k + 8] + 0x5a827999) >>> 0, 9);
      b = rotl((b + G(c, d, a) + x[k + 12] + 0x5a827999) >>> 0, 13);
    }
    for (const k of [0, 2, 1, 3]) {
      a = rotl((a + H(b, c, d) + x[k] + 0x6ed9eba1) >>> 0, 3);
      d = rotl((d + H(a, b, c) + x[k + 8] + 0x6ed9eba1) >>> 0, 9);
      c = rotl((c + H(d, a, b) + x[k + 4] + 0x6ed9eba1) >>> 0, 11);
      b = rotl((b + H(c, d, a) + x[k + 12] + 0x6ed9eba1) >>> 0, 15);
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
  }
  const out = Buffer.alloc(16);
  out.writeUInt32LE(h0, 0);
  out.writeUInt32LE(h1, 4);
  out.writeUInt32LE(h2, 8);
  out.writeUInt32LE(h3, 12);
  return out;
}
