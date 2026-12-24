import Erc20Contract from '../src/classes/Erc20Contract';
import { BigNumber } from 'ethers';
// USDT rule: approve reverts when current allowance and new amount are both non-zero.
function makeToken(initial: number) {
  let allowance = BigNumber.from(initial);
  const calls: string[] = [];
  return { calls, get allowance() { return allowance; },
    contractInstance: { approve: async (_s: string, amt: any) => {
      const a = BigNumber.from(amt);
      if (!allowance.isZero() && !a.isZero()) throw new Error('approve from non-zero to non-zero');
      calls.push(a.toString()); allowance = a;
      return { wait: async () => {} };
    } } };
}
function makeSdk(token: any) {
  const sdk: any = Object.create(Erc20Contract.prototype);
  sdk.contractInstance = token.contractInstance;
  sdk.getAddress = async () => '0xuser';
  sdk.allowance = async () => token.allowance;
  sdk.decimals = async () => 0;
  return sdk;
}
describe('USDT-style approve', () => {
  it('clears partial allowance before approving', async () => {
    const token = makeToken(50);
    await makeSdk(token).approve({ spenderAddress: '0xspender', approveAmount: '100' });
    expect(token.calls).toEqual(['0', '100']);
    expect(token.allowance.toString()).toBe('100');
  });
  it('approves directly from zero allowance', async () => {
    const token = makeToken(0);
    await makeSdk(token).approve({ spenderAddress: '0xspender', approveAmount: '100' });
    expect(token.calls).toEqual(['100']);
  });
});

describe('approve edge cases', () => {
  it('sends no transaction when allowance already covers the amount', async () => {
    const token = makeToken(100);
    await makeSdk(token).approve({ spenderAddress: '0xspender', approveAmount: '100' });
    expect(token.calls).toEqual([]);
    const token2 = makeToken(150);
    await makeSdk(token2).approve({ spenderAddress: '0xspender', approveAmount: '100' });
    expect(token2.calls).toEqual([]);
  });

  it('forwards otherParams (e.g. BSC gasPrice) to the reset approve too', async () => {
    const seen: any[] = [];
    let allowance = BigNumber.from(50);
    const token = { get allowance() { return allowance; },
      contractInstance: { approve: async (_s: string, amt: any, overrides?: any) => {
        seen.push([BigNumber.from(amt).toString(), overrides]);
        allowance = BigNumber.from(amt);
        return { wait: async () => {} };
      } } };
    const gasPrice = BigNumber.from(3000000000);
    await makeSdk(token).approve({
      spenderAddress: '0xspender', approveAmount: '100', otherParams: { gasPrice },
    });
    expect(seen).toEqual([['0', { gasPrice }], ['100', { gasPrice }]]);
  });

  it('rejects when the token returns false instead of reverting (allowance unchanged)', async () => {
    // Mined tx, but allowance never changes: must not report success.
    const token = { allowance: BigNumber.from(50),
      contractInstance: { approve: async () => ({ wait: async () => {} }) } };
    await expect(
      makeSdk(token).approve({ spenderAddress: '0xspender', approveAmount: '100' })
    ).rejects.toThrow('did not take effect');
  });

  it('rejects and does not attempt the main approve when the reset fails', async () => {
    const calls: string[] = [];
    const token = { allowance: BigNumber.from(50),
      contractInstance: { approve: async (_s: string, amt: any) => {
        calls.push(BigNumber.from(amt).toString());
        throw new Error('user rejected reset');
      } } };
    await expect(
      makeSdk(token).approve({ spenderAddress: '0xspender', approveAmount: '100' })
    ).rejects.toThrow('user rejected reset');
    expect(calls).toEqual(['0']);
  });

  it('rejects when the main approve fails after a successful reset (retry starts from zero)', async () => {
    let allowance = BigNumber.from(50);
    const token = { get allowance() { return allowance; },
      contractInstance: { approve: async (_s: string, amt: any) => {
        const a = BigNumber.from(amt);
        if (!a.isZero()) throw new Error('user rejected approve');
        allowance = a;
        return { wait: async () => {} };
      } } };
    await expect(
      makeSdk(token).approve({ spenderAddress: '0xspender', approveAmount: '100' })
    ).rejects.toThrow('user rejected approve');
    expect(token.allowance.toString()).toBe('0');
  });
});
