import { describe, expect, it } from 'vitest';
import {
  assertMarketCode,
  getDividendRecords,
  getKlineBars,
} from '../src/index.js';

describe('assertMarketCode', () => {
  it('accepts A-share and China ETF codes and lowercases them', () => {
    expect(assertMarketCode('sh601398')).toBe('sh601398');
    expect(assertMarketCode('SZ000001')).toBe('sz000001');
    expect(assertMarketCode(' sh515080 ')).toBe('sh515080');
  });

  it('rejects Hong Kong, bare, and malformed codes', () => {
    expect(() => assertMarketCode('hk00700')).toThrow(/unsupported market code/);
    expect(() => assertMarketCode('600519')).toThrow(/unsupported market code/);
    expect(() => assertMarketCode('sh60139')).toThrow(/unsupported market code/);
    expect(() => assertMarketCode('')).toThrow(/unsupported market code/);
  });
});

describe('facade market-code gate', () => {
  it('rejects unsupported codes before calling upstream', async () => {
    const fetcher = async () => {
      throw new Error('fetcher should not be called');
    };

    await expect(getKlineBars('hk00700', { fetcher })).rejects.toThrow(/unsupported market code/);
    await expect(getDividendRecords('600519', { fetcher })).rejects.toThrow(/unsupported market code/);
  });
});
