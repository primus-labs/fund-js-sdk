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
function makeSdk(token: any, initial: number) {
  const sdk: any = Object.create(Erc20Contract.prototype);
  sdk.contractInstance = token.contractInstance;
  sdk.getAddress = async () => '0xuser';
  sdk.allowance = async () => BigNumber.from(initial);
  sdk.decimals = async () => 0;
  return sdk;
}
describe('USDT-style approve', () => {
  it('clears partial allowance before approving', async () => {
    const token = makeToken(50);
    await makeSdk(token, 50).approve({ spenderAddress: '0xspender', approveAmount: '100' });
    expect(token.calls).toEqual(['0', '100']);
    expect(token.allowance.toString()).toBe('100');
  });
  it('approves directly from zero allowance', async () => {
    const token = makeToken(0);
    await makeSdk(token, 0).approve({ spenderAddress: '0xspender', approveAmount: '100' });
    expect(token.calls).toEqual(['100']);
  });
});
