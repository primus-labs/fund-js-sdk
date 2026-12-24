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

describe("attest/attestCommon edge cases", () => {
  it.each(["constructor", "toString", "__proto__", "hasOwnProperty"])(
    "attest rejects inherited-object-key platform %s without prompting to sign",
    async (socialPlatform) => {
      const sdk = makeSdk();
      const signFn = jest.fn(async () => "sig");
      const p = sdk.attest(
        { socialPlatform, userIdentifier: "alice", address: "0xabc" } as any,
        signFn
      );
      await expect(settledWithin(p)).resolves.toBe("rejected");
      await expect(p).rejects.toContain("not supported");
      expect(signFn).not.toHaveBeenCalled();
    }
  );

  it("attest rejects when signFn throws synchronously", async () => {
    const sdk = makeSdk();
    const p = sdk.attest(
      { socialPlatform: "x", userIdentifier: "alice", address: "0xabc" } as any,
      (() => {
        throw new Error("sync sign failure");
      }) as any
    );
    await expect(settledWithin(p)).resolves.toBe("rejected");
    await expect(p).rejects.toThrow("sync sign failure");
  });

  it("attest rejects with the original non-Error rejection value", async () => {
    const sdk = makeSdk();
    const p = sdk.attest(
      { socialPlatform: "x", userIdentifier: "alice", address: "0xabc" } as any,
      async () => {
        // Wallets commonly reject with plain objects/strings, not Errors.
        throw { code: 4001, message: "user rejected" };
      }
    );
    await expect(settledWithin(p)).resolves.toBe("rejected");
    await expect(p).rejects.toEqual({ code: 4001, message: "user rejected" });
  });

  it("attest rejects instead of hanging when signFn is missing", async () => {
    const sdk = makeSdk();
    const p = sdk.attest(
      { socialPlatform: "x", userIdentifier: "alice", address: "0xabc" } as any,
      undefined as any
    );
    await expect(settledWithin(p)).resolves.toBe("rejected");
  });

  it("attest rejects when startAttestation rejects", async () => {
    const sdk = makeSdk();
    (sdk as any).zkTlsSdk.startAttestation = jest.fn(async () => {
      throw new Error("attestation failed");
    });
    const p = sdk.attest(
      { socialPlatform: "x", userIdentifier: "alice", address: "0xabc" } as any,
      async () => "sig"
    );
    await expect(settledWithin(p)).resolves.toBe("rejected");
    await expect(p).rejects.toThrow("attestation failed");
  });

  it("attestCommon rejects instead of hanging when signFn is missing", async () => {
    const sdk = makeSdk();
    const p = sdk.attestCommon({
      templateId: "t",
      address: "0xabc",
    } as any);
    await expect(settledWithin(p)).resolves.toBe("rejected");
  });

  it("attestCommon rejects instead of hanging on null params", async () => {
    const sdk = makeSdk();
    const p = sdk.attestCommon(null as any);
    await expect(settledWithin(p)).resolves.toBe("rejected");
  });
});
