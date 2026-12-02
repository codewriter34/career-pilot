import { hashPassword, verifyPassword } from './password';

describe('password hashing', () => {
  it('accepts the original password and rejects a different one', async () => {
    const stored = await hashPassword('careerpilot-dev');
    expect(stored.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('careerpilot-dev', stored)).toBe(true);
    expect(await verifyPassword('wrong-password', stored)).toBe(false);
    expect(await verifyPassword('careerpilot-dev', 'not-a-hash')).toBe(false);
  });
});
