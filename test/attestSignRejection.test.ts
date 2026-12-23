jest.mock("@primuslabs/zktls-js-sdk", () => ({
  PrimusZKTLS: jest.fn(),
}));

import { ZktlsSdk } from "../src/classes/ZktlsSdk";

function makeSdk(): ZktlsSdk {
  const sdk = new ZktlsSdk();
  const attRequest = {
    setBackUrl: jest.fn(),
    setAttConditions: jest.fn(),
    setAdditionParams: jest.fn(),
    toJsonString: () => JSON.stringify({ templateId: "t", address: "0xabc" }),
  };
  (sdk as any).zkTlsSdk = {
    generateRequestParams: jest.fn(() => attRequest),
    startAttestation: jest.fn(async () => ({ ok: true })),
  };
  return sdk;
}

// Resolve to "pending" if the promise has not settled within ms, so a hang
// fails the test cleanly instead of timing out the suite.
function settledWithin(p: Promise<unknown>, ms = 500): Promise<string> {
  return Promise.race([
    p.then(
      () => "resolved",
      () => "rejected"
    ),
    new Promise<string>((r) => setTimeout(() => r("pending"), ms)),
  ]);
}

describe("attest signFn rejection", () => {
  it("attest rejects instead of hanging when signFn rejects (user cancels signature)", async () => {
    const sdk = makeSdk();
    const signFn = jest.fn(async () => {
      throw new Error("user rejected signing");
    });
    const p = sdk.attest(
      { socialPlatform: "x", userIdentifier: "alice", address: "0xabc" } as any,
      signFn
    );
    await expect(settledWithin(p)).resolves.toBe("rejected");
    await expect(p).rejects.toThrow("user rejected signing");
  });

  it("attestCommon rejects instead of hanging when signFn rejects", async () => {
    const sdk = makeSdk();
    const p = sdk.attestCommon({
      templateId: "t",
      address: "0xabc",
      signFn: async () => {
        throw new Error("user rejected signing");
      },
    } as any);
    await expect(settledWithin(p)).resolves.toBe("rejected");
    await expect(p).rejects.toThrow("user rejected signing");
  });

  it("attest rejects instead of hanging on unsupported platform", async () => {
    const sdk = makeSdk();
    const p = sdk.attest(
      { socialPlatform: "github", userIdentifier: "alice", address: "0xabc" } as any,
      async () => "sig"
    );
    await expect(settledWithin(p)).resolves.toBe("rejected");
  });
});
