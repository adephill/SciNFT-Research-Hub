import { describe, it, expect, beforeEach } from "vitest";

interface Royalty {
  datasetId: bigint;
  recipient: string;
  amount: bigint;
  paidAt: bigint;
}

interface MockDatasetNFTContract {
  datasets: Map<bigint, { creator: string }>;
  getDataset: (tokenId: bigint) => { value: { creator: string } | undefined };
}

interface MockRoyaltyDistributorContract {
  admin: string;
  paused: boolean;
  royaltyCount: bigint;
  royalties: Map<bigint, Royalty>;
  datasetNFT: MockDatasetNFTContract;
  isAdmin: (caller: string) => boolean;
  calculateRoyalty: (amount: bigint) => bigint;
  distributeRoyalty: (datasetId: bigint, amount: bigint) => { value: bigint } | { error: number };
  batchDistributeRoyalties: (datasetIds: bigint[], amounts: bigint[]) => { value: bigint } | { error: number };
  setPaused: (caller: string, pause: boolean) => { value: boolean } | { error: number };
  transferAdmin: (caller: string, newAdmin: string) => { value: boolean } | { error: number };
  getRoyalty: (royaltyId: bigint) => { value: Royalty | undefined };
}

const mockDatasetNFT: MockDatasetNFTContract = {
  datasets: new Map<bigint, { creator: string }>(),
  getDataset(tokenId: bigint) {
    return { value: this.datasets.get(tokenId) };
  },
};

const mockRoyaltyDistributor: MockRoyaltyDistributorContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  royaltyCount: 1n,
  royalties: new Map<bigint, Royalty>(),
  datasetNFT: mockDatasetNFT,

  isAdmin(caller: string) {
    return caller === this.admin;
  },

  calculateRoyalty(amount: bigint) {
    return (amount * 10n) / 100n;
  },

  setPaused(caller: string, pause: boolean) {
    if (!this.isAdmin(caller)) return { error: 100 };
    this.paused = pause;
    return { value: pause };
  },

  transferAdmin(caller: string, newAdmin: string) {
    if (!this.isAdmin(caller)) return { error: 100 };
    if (newAdmin === "SP000000000000000000002Q6VF78") return { error: 104 };
    this.admin = newAdmin;
    return { value: true };
  },

  distributeRoyalty(datasetId: bigint, amount: bigint) {
    if (this.paused) return { error: 103 };
    if (amount <= 0n) return { error: 107 };
    const dataset = this.datasetNFT.getDataset(datasetId).value;
    if (!dataset) return { error: 101 };
    const royaltyAmount = this.calculateRoyalty(amount);
    const royaltyId = this.royaltyCount++;
    this.royalties.set(royaltyId, {
      datasetId,
      recipient: dataset.creator,
      amount: royaltyAmount,
      paidAt: BigInt(100),
    });
    return { value: royaltyId };
  },

  batchDistributeRoyalties(datasetIds: bigint[], amounts: bigint[]) {
    if (this.paused) return { error: 103 };
    let lastRoyaltyId = 0n;
    for (let i = 0; i < datasetIds.length; i++) {
      const result = this.distributeRoyalty(datasetIds[i], amounts[i]);
      if ("error" in result) return result;
      lastRoyaltyId = result.value;
    }
    return { value: lastRoyaltyId };
  },

  getRoyalty(royaltyId: bigint) {
    return { value: this.royalties.get(royaltyId) };
  },
};

describe("RoyaltyDistributor Contract", () => {
  beforeEach(() => {
    mockRoyaltyDistributor.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockRoyaltyDistributor.paused = false;
    mockRoyaltyDistributor.royaltyCount = 1n;
    mockRoyaltyDistributor.royalties = new Map();
    mockDatasetNFT.datasets = new Map();
  });

  it("should distribute royalty", () => {
    mockDatasetNFT.datasets.set(1n, { creator: "ST2CY5V39..." });
    const result = mockRoyaltyDistributor.distributeRoyalty(1n, 1000n);
    expect(result).toEqual({ value: 1n });
    expect(mockRoyaltyDistributor.royalties.get(1n)).toEqual({
      datasetId: 1n,
      recipient: "ST2CY5V39...",
      amount: 100n,
      paidAt: 100n,
    });
  });

  it("should fail to distribute royalty with invalid amount", () => {
    mockDatasetNFT.datasets.set(1n, { creator: "ST2CY5V39..." });
    const result = mockRoyaltyDistributor.distributeRoyalty(1n, 0n);
    expect(result).toEqual({ error: 107 });
  });

  it("should fail to distribute royalty for non-existent dataset", () => {
    const result = mockRoyaltyDistributor.distributeRoyalty(1n, 1000n);
    expect(result).toEqual({ error: 101 });
  });

  it("should fail to distribute royalty when paused", () => {
    mockRoyaltyDistributor.setPaused(mockRoyaltyDistributor.admin, true);
    const result = mockRoyaltyDistributor.distributeRoyalty(1n, 1000n);
    expect(result).toEqual({ error: 103 });
  });

  it("should batch distribute royalties", () => {
    mockDatasetNFT.datasets.set(1n, { creator: "ST2CY5V39..." });
    mockDatasetNFT.datasets.set(2n, { creator: "ST3NBRSFK..." });
    const result = mockRoyaltyDistributor.batchDistributeRoyalties(
      [1n, 2n],
      [1000n, 2000n]
    );
    expect(result).toEqual({ value: 2n });
    expect(mockRoyaltyDistributor.royalties.get(1n)?.amount).toBe(100n);
    expect(mockRoyaltyDistributor.royalties.get(2n)?.amount).toBe(200n);
  });

  it("should transfer admin rights", () => {
    const result = mockRoyaltyDistributor.transferAdmin(mockRoyaltyDistributor.admin, "ST3NBRSFK...");
    expect(result).toEqual({ value: true });
    expect(mockRoyaltyDistributor.admin).toBe("ST3NBRSFK...");
  });

  it("should fail to transfer admin by non-admin", () => {
    const result = mockRoyaltyDistributor.transferAdmin("ST2CY5V39...", "ST3NBRSFK...");
    expect(result).toEqual({ error: 100 });
  });
});