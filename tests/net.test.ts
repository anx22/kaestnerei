import { describe, expect, it } from 'vitest';
import { isPrivateAddress } from '../server/routes/media.ts';

describe('isPrivateAddress', () => {
  it('sperrt interne und reservierte Bereiche', () => {
    for (const a of ['10.0.0.1', '127.0.0.1', '169.254.169.254', '172.20.1.1', '192.168.1.1', '100.64.0.1', '198.18.0.1', '224.0.0.1', '240.0.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '64:ff9b::a00:1', '::ffff:10.0.0.1'])
      expect(isPrivateAddress(a), a).toBe(true);
  });
  it('lässt öffentliche Adressen durch', () => {
    for (const a of ['31.97.217.227', '140.82.121.4', '2a02:4780:41:6f49::1', '::ffff:8.8.8.8'])
      expect(isPrivateAddress(a), a).toBe(false);
  });
});
