import { ethers } from 'ethers';
import { FundForRedPacket, validateSendForRedPacketParam } from '../src/classes/FundForRedPacket';

const encode = (checkType: number, params: string) =>
  ethers.utils.defaultAbiCoder.encode(['uint32', 'string'], [checkType, params]);

const base = {
  reType: 1 as const,
  number: BigInt(10),
  amount: '1',
  checkContract: ethers.constants.AddressZero,
  checkParams: encode(1, 'x'),
};

describe('validateSendForRedPacketParam', () => {
  it.each([
    ['x-following screen name', encode(0, 'primus_labs')],
    ['x account', encode(1, 'x')],
    ['google account', encode(1, 'google account')],
    ['tiktok account', encode(1, 'tiktok')],
    ['xiaohongshu account', encode(1, 'xiaohongshu')],
  ])('accepts valid checkParams: %s', (_name, checkParams) => {
    expect(() => validateSendForRedPacketParam({ ...base, checkParams })).not.toThrow();
  });

  it.each([
    ['empty bytes', '0x'],
    ['arbitrary hex', '0x1234'],
    ['non-hex string', 'x'],
    ['odd-length hex', '0x123'],
    ['missing value', undefined],
    ['checkType 2', encode(2, 'x')],
    ['unsupported platform', encode(1, 'myspace')],
    ['platform case typo', encode(1, 'X')],
    ['empty screen name', encode(0, '')],
    ['screen name with @', encode(0, '@primus_labs')],
    ['screen name with whitespace', encode(0, 'primus labs')],
  ])('rejects unclaimable checkParams: %s', (_name, checkParams) => {
    expect(() =>
      validateSendForRedPacketParam({ ...base, checkParams: checkParams as any })
    ).toThrow(/checkParams/);
  });

  it('rejects invalid reType and number before funding', () => {
    expect(() => validateSendForRedPacketParam({ ...base, reType: 2 as any })).toThrow(/reType/);
    expect(() => validateSendForRedPacketParam({ ...base, number: BigInt(0) })).toThrow(/number/);
    expect(() => validateSendForRedPacketParam({ ...base, number: BigInt(-1) })).toThrow(/number/);
  });

  it('fundForRedPacket rejects malformed checkParams before approving', async () => {
    const fund = new FundForRedPacket();
    const approve = jest.fn();
    (fund as any).approveForRedPacket = approve;
    await expect(
      fund.fundForRedPacket(
        { tokenType: 0, tokenAddress: '0x0000000000000000000000000000000000000001' } as any,
        { ...base, checkParams: '0x' }
      )
    ).rejects.toThrow(/checkParams/);
    expect(approve).not.toHaveBeenCalled();
  });

  it('onlyFundForRedPacket rejects malformed checkParams', async () => {
    const fund = new FundForRedPacket();
    await expect(
      fund.onlyFundForRedPacket(
        { tokenType: 1, tokenAddress: ethers.constants.AddressZero } as any,
        { ...base, checkParams: encode(1, 'myspace') }
      )
    ).rejects.toThrow(/checkParams/);
  });
});
