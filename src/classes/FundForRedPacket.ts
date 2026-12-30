import { ethers } from 'ethers';

import { FundForRedPacket_CONTRACTS, SUPPORTEDSOCIALPLATFORMS } from "../config/constants";
import { Attestation, TokenInfo, SendForRedPacketParam, RedPacketId, ERC20TokenInfo, ApproveParams } from '../index.d';
import Contract from './Contract';
import Erc20Contract from './Erc20Contract';
import abiJson from '../config/abiForRedPacket.json';

const { parseUnits } = ethers.utils;

/**
 * The red-envelope contract stores `checkParams` at send time without
 * validating it, and only `abi.decode`s it as `(uint32, string)` when a
 * user claims. A malformed value therefore funds successfully but can
 * never be claimed, locking the funds until the sender withdraw delay
 * (30 days) passes. Validate before any approve/send transaction:
 * checkType 0 is an X screen name (exact match, no leading `@`),
 * checkType 1 is a supported social platform name.
 */
export function validateSendForRedPacketParam(sendParam: SendForRedPacketParam): void {
  if (sendParam.reType !== 0 && sendParam.reType !== 1) {
    throw new Error(`Invalid reType: ${sendParam.reType}. Expected 0 (random) or 1 (average).`);
  }
  // `number` is a uint32 in the reSend ABI. BigInt() alone would coerce
  // booleans/arrays (true -> 1, [10] -> 10) that ethers then cannot
  // encode, and values above uint32 max only fail when encoding reSend
  // -- after the ERC-20 approve has already been mined. Reject both
  // here, before any transaction.
  const rawNumber: unknown = sendParam.number;
  let number: bigint;
  try {
    if (typeof rawNumber === 'bigint') {
      number = rawNumber;
    } else if (typeof rawNumber === 'number' && Number.isInteger(rawNumber)) {
      number = BigInt(rawNumber);
    } else if (
      typeof rawNumber === 'string' &&
      /^(?:[0-9]+|0x[0-9a-fA-F]+)$/.test(rawNumber)
    ) {
      number = BigInt(rawNumber);
    } else {
      throw new Error('unsupported number type');
    }
  } catch {
    throw new Error(`Invalid number: ${sendParam.number}. Expected a positive integer.`);
  }
  if (number <= BigInt(0) || number > BigInt(4294967295)) {
    throw new Error(
      `Invalid number: ${sendParam.number}. Expected a positive integer no larger than 4294967295 (uint32).`
    );
  }
  const { checkParams } = sendParam;
  if (typeof checkParams !== 'string' || !/^0x(?:[0-9a-fA-F]{2})+$/.test(checkParams)) {
    throw new Error(
      'Invalid checkParams: expected ABI-encoded (uint32, string) hex, ' +
      'e.g. ethers.utils.defaultAbiCoder.encode(["uint32", "string"], [1, "x"]).'
    );
  }
  let checkType: number;
  let params: string;
  try {
    [checkType, params] = ethers.utils.defaultAbiCoder.decode(['uint32', 'string'], checkParams);
  } catch {
    throw new Error(
      'Invalid checkParams: could not decode as (uint32, string). ' +
      'Encode it with ethers.utils.defaultAbiCoder.encode(["uint32", "string"], [checkType, params]).'
    );
  }
  // ethers' decoder is lenient where Solidity's abi.decode is not: it
  // ignores trailing bytes and dirty high bits in the uint32 word, both
  // of which make the claim-time decode revert. Require the canonical
  // encoding a standard ABI encoder produces.
  const canonical = ethers.utils.defaultAbiCoder.encode(
    ['uint32', 'string'],
    [checkType, params]
  );
  if (canonical.toLowerCase() !== checkParams.toLowerCase()) {
    throw new Error(
      'Invalid checkParams: expected the canonical ABI encoding of (uint32, string). ' +
      'Encode it with ethers.utils.defaultAbiCoder.encode(["uint32", "string"], [checkType, params]).'
    );
  }
  if (checkType === 0) {
    // X screen names are 1-15 letters, digits or underscores; anything
    // else can never exact-match a real screen_name at claim time.
    if (!/^[A-Za-z0-9_]{1,15}$/.test(params)) {
      throw new Error(
        `Invalid checkParams: checkType 0 expects an X screen name (1-15 letters, digits or "_", no "@"), got "${params}".`
      );
    }
  } else if (checkType === 1) {
    if (!SUPPORTEDSOCIALPLATFORMS.includes(params)) {
      throw new Error(
        `Invalid checkParams: checkType 1 expects one of ${SUPPORTEDSOCIALPLATFORMS.join(', ')}, got "${params}".`
      );
    }
  } else {
    throw new Error(`Invalid checkParams: checkType must be 0 or 1, got ${checkType}.`);
  }
}

class FundForRedPacket {
  private fundContract!: any;
  private provider!: ethers.providers.Web3Provider;
  private chainId!: number;
  constructor() {
  }

  async init(provider: any, chainId: number) {
    return new Promise(async (resolve, reject) => {
      try {
        const fundContractAddress = FundForRedPacket_CONTRACTS[chainId];
        if (!fundContractAddress) {
          return reject(`Unsupported chainId:${chainId}`)
        }
        
        this.fundContract = new Contract(provider, fundContractAddress, abiJson);
        this.provider = provider;
        // this.formatProvider = formatProvider
        this.chainId = chainId;
        resolve('success');
      } catch (error) {
        return reject(error);
      }
    });
  }

  async fundForRedPacket(tokenInfo: TokenInfo, sendParam: SendForRedPacketParam) {
    return new Promise(async (resolve, reject) => {
      try {
        validateSendForRedPacketParam(sendParam);
        let decimals = 18
        let params: any[] = []
        if (tokenInfo.tokenType === 0) {
          await this.approveForRedPacket(tokenInfo, sendParam.amount)
          console.log('after approve in fund fn')
          const tokenContract = new Erc20Contract(this.provider, tokenInfo.tokenAddress);
          decimals = await tokenContract.decimals();
        }
        if (tokenInfo.tokenType === 1) {
          tokenInfo.tokenAddress = ethers.constants.AddressZero
        }
        const formatSendAmount = parseUnits(sendParam.amount.toString(), decimals);
        const formatSendParam = {
          ...sendParam,
          amount: formatSendAmount,
        }

        if (tokenInfo.tokenType === 1) {
          params = [tokenInfo, formatSendParam, { value: formatSendAmount }]
        } else {
          params = [tokenInfo, formatSendParam]
        }
        if ([97, 56].includes(this.chainId)) {
          const gasPrice = await this.provider.getGasPrice();
          params[2] = params[2] ? { ...params[2], gasPrice } :
            { gasPrice }
        }
        console.log('tipForRedPacket-params', params, this.chainId)
        const result = await this.fundContract.sendTransaction('reSend', params)
        resolve(result);
      } catch (error) {
        return reject(error);
      }
    });
  }

  async onlyFundForRedPacket(tokenInfo: TokenInfo, sendParam: SendForRedPacketParam) {
    return new Promise(async (resolve, reject) => {
      try {
        validateSendForRedPacketParam(sendParam);
        let decimals = 18
        let params: any[] = []
        if (tokenInfo.tokenType === 0) {
          const tokenContract = new Erc20Contract(this.provider, tokenInfo.tokenAddress);
          decimals = await tokenContract.decimals();
        }
        if (tokenInfo.tokenType === 1) {
          tokenInfo.tokenAddress = ethers.constants.AddressZero
        }
        const formatSendAmount = parseUnits(sendParam.amount.toString(), decimals);
        const formatSendParam = {
          ...sendParam,
          amount: formatSendAmount,
        }

        if (tokenInfo.tokenType === 1) {
          params = [tokenInfo, formatSendParam, { value: formatSendAmount }]
        } else {
          params = [tokenInfo, formatSendParam]
        }
        if ([97, 56].includes(this.chainId)) {
          const gasPrice = await this.provider.getGasPrice();
          params[2] = params[2] ? { ...params[2], gasPrice } :
            { gasPrice }
        }
        console.log('onlytipForRedPacket-params', params, this.chainId)
        const result = await this.fundContract.sendTransaction('reSend', params)
        resolve(result);
      } catch (error) {
        return reject(error);
      }
    });
  }


  async withdrawForRedPacket(redPacketId: RedPacketId) {
    return new Promise(async (resolve, reject) => {
      try {
        let params: any[] = [redPacketId]
        if ([97, 56].includes(this.chainId)) {
          const gasPrice = await this.provider.getGasPrice();
          params.push({
            gasPrice
          })
        }
        const result = await this.fundContract.sendTransaction('reSenderWithdraw', params)
        return resolve(result);
      } catch (error) {
        return reject(error);
      }
    });
  }


  async approveForRedPacket(tokenInfo: ERC20TokenInfo, approveAmount: string) {
    return new Promise(async (resolve, reject) => {
      try {

        let approveParams: ApproveParams = {
          spenderAddress: this.fundContract.address,
          approveAmount
        }
        if ([97, 56].includes(this.chainId)) {
          const gasPrice = await this.provider.getGasPrice();
          approveParams.otherParams = { gasPrice }
        }
        const tokenContract = new Erc20Contract(this.provider, tokenInfo.tokenAddress);
        await tokenContract.approve(approveParams)
        resolve('Approved');
      } catch (error: any) {
        return reject(error);
      }
    });
  }

  async claimForRedPacket(redPacketId: RedPacketId, attestation: Attestation) {
    return new Promise(async (resolve, reject) => {
      try {
        const claimFee = await this.fundContract.callMethod('claimFee', [])
        let params: any[] = [redPacketId, attestation, { value: claimFee }]
        if ([97, 56].includes(this.chainId)) {
          const gasPrice = await this.provider.getGasPrice();
          params[2].gasPrice = gasPrice
        }
        const txreceipt = await this.fundContract.sendTransaction('reClaim', params)

        return resolve(txreceipt)
      } catch (error) {
        // console.log('claimBySource', error)
        return reject(error)
      }
    });
  }

  async getRedPacketInfo(redPacketId: RedPacketId) {
    return new Promise(async (resolve, reject) => {
      try {
        const redpacketInfo = await this.fundContract.callMethod('getREInfo', [redPacketId])
        return resolve(redpacketInfo)
      } catch (error) {
        // console.log('getREInfo', error)
        return reject(error)
      }
    });
  }

}

export { FundForRedPacket };
