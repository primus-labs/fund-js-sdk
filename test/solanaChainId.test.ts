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

describe("FundOnSolanaForRedPacket.init edge cases", () => {
  it.each([
    ["null provider", null],
    ["undefined provider", undefined],
    ["provider without connection", {}],
    ["connection without getGenesisHash", { connection: {} }],
    ["getGenesisHash not a function", { connection: { getGenesisHash: "x" } }],
  ])("rejects with a clear error for %s", async (_name, provider) => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(fund.init(provider as any, DEVNET)).rejects.toContain(
      "getGenesisHash"
    );
  });

  it("rejects when the genesis-hash RPC fails", async () => {
    const fund = new FundOnSolanaForRedPacket();
    const provider = {
      connection: {
        getGenesisHash: jest.fn(async () => {
          throw new Error("rpc down");
        }),
      },
    };
    await expect(fund.init(provider, DEVNET)).rejects.toThrow("rpc down");
  });

  it.each([
    ["null genesis hash", null],
    ["undefined genesis hash", undefined],
    ["empty genesis hash", ""],
  ])("rejects on %s instead of treating it as a match", async (_name, hash) => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(
      fund.init(fakeProvider(hash as any), DEVNET)
    ).rejects.toContain(DEVNET);
  });

  it.each([
    ["numeric chainId", 123],
    ["null chainId", null],
    ["whitespace-padded chainId", ` ${DEVNET} `],
    ["lowercased chainId (base58 is case-sensitive)", DEVNET.toLowerCase()],
  ])("rejects mismatched %s", async (_name, chainId) => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(
      fund.init(fakeProvider(DEVNET), chainId as any)
    ).rejects.toBeDefined();
  });

  it("clears stale provider/program when a re-init fails", async () => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(fund.init(fakeProvider(DEVNET), DEVNET)).resolves.toBe(
      "success"
    );
    expect((fund as any).provider).toBeDefined();
    await expect(fund.init(fakeProvider(MAINNET), DEVNET)).rejects.toContain(
      DEVNET
    );
    expect((fund as any).provider).toBeUndefined();
    expect((fund as any).fundContract).toBeUndefined();
  });
});
