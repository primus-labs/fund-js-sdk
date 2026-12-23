jest.mock("@coral-xyz/anchor", () => ({ web3: { PublicKey: { default: null } } }));
jest.mock("@solana/web3.js", () => ({ PublicKey: jest.fn() }));
jest.mock("../src/classes/solana/program", () => ({
  getProgram: jest.fn(() => ({})),
  toTokenAmount: jest.fn(),
  getTokenDecimals: jest.fn(),
  formatAttestation: jest.fn(),
  hexToUint8Array: jest.fn(),
  decodeReSendEvent: jest.fn(),
  decodeClaimEvent: jest.fn(),
}));
jest.mock("../src/classes/solana/sdk", () => ({
  reSend: jest.fn(),
  getREInfo: jest.fn(),
  reClaim: jest.fn(),
  reSenderWithdraw: jest.fn(),
}));

import { FundOnSolanaForRedPacket } from "../src/classes/FundOnSolanaForRedPacket";

const DEVNET = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
const MAINNET = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";

function fakeProvider(genesisHash: string) {
  return {
    publicKey: null,
    connection: { getGenesisHash: jest.fn(async () => genesisHash) },
  };
}

describe("FundOnSolanaForRedPacket.init chainId check", () => {
  it("rejects when provider cluster does not match chainId (devnet provider, mainnet chainId)", async () => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(fund.init(fakeProvider(DEVNET), MAINNET)).rejects.toContain(
      MAINNET
    );
  });

  it("rejects mainnet provider with devnet chainId (would spend real funds)", async () => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(fund.init(fakeProvider(MAINNET), DEVNET)).rejects.toContain(
      DEVNET
    );
  });

  it("resolves success when provider cluster matches chainId", async () => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(fund.init(fakeProvider(DEVNET), DEVNET)).resolves.toBe(
      "success"
    );
  });
});
