import { describe, expect, it } from 'vitest';

import { buildAgentAddress, isValidAgentLocalPart, splitEmailAddress } from '../email';

describe('email helpers', () => {
  it('splits email address into local/domain parts', () => {
    expect(splitEmailAddress('Alice@OFOS.LIMIT.CODES')).toEqual({
      localPart: 'alice',
      domain: 'ofos.limit.codes',
    });
  });

  it('validates local parts', () => {
    expect(isValidAgentLocalPart('lefos')).toBe(true);
    expect(isValidAgentLocalPart('lf')).toBe(false);
    expect(isValidAgentLocalPart('invalid_name')).toBe(false);
  });

  it('builds agent address', () => {
    expect(buildAgentAddress('atlas', 'ofos.limit.codes')).toBe('atlas@ofos.limit.codes');
  });
});
