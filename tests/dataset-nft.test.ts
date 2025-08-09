import { describe, it, expect, beforeEach } from "vitest";

interface Dataset {
  ipfsHash: string;
  metadataHash: string;
  creator: string;
  isAvailable: boolean;
  createdAt: bigint;
}

interface MockDatasetNFTContract {
  admin: string;
  paused: boolean;
  nextTokenId: bigint;
  datasets: Map<bigint, Dataset>;
  owners: Map<bigint, string>;
  MAX_IPFS_LENGTH: bigint;
  isAdmin: (caller: string) => boolean;
  validateIpfsHash: (hash: string) => boolean;
  mintDataset: (caller: string, ipfsHash: string, metadataHash: string) => { value: bigint } | { error: number };
  toggleAvailability: (caller: string, tokenId: bigint) => { value: boolean } | { error: number };
  transferDataset: (caller: string, tokenId: bigint, recipient: string) => { value: boolean } | { error: number };
  setPaused: (caller: string, pause: boolean) => { value: boolean } | { error: number };
  transferAdmin: (caller: string, newAdmin: string) => { value: boolean } | { error: number };
  getDataset: (tokenId: bigint) => { value: Dataset | undefined };
  getOwner: (tokenId: bigint) => { value: string | undefined };
}

const mockDatasetNFT: MockDatasetNFTContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  nextTokenId: 1n,
  datasets: new Map<bigint, Dataset>(),
  owners: new Map<bigint, string>(),
  MAX_IPFS_LENGTH: 64n,

  isAdmin(caller: string) {
    return caller === this.admin;
  },

  validateIpfsHash(hash: string) {
    return hash.length > 0 && BigInt(hash.length) <= this.MAX_IPFS_LENGTH;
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

  mintDataset(caller: string, ipfsHash: string, metadataHash: string) {
    if (this.paused) return { error: 103 };
    if (!this.validateIpfsHash(ipfsHash) || !this.validateIpfsHash(metadataHash)) return { error: 102 };
    const tokenId = this.nextTokenId++;
    this.datasets.set(tokenId, { ipfsHash, metadataHash, creator: caller, isAvailable: true, createdAt: BigInt(100) });
    this.owners.set(tokenId, caller);
    return { value: tokenId };
  },

  toggleAvailability(caller: string, tokenId: bigint) {
    const dataset = this.datasets.get(tokenId);
    if (!dataset) return { error: 101 };
    if (caller !== dataset.creator) return { error: 100 };
    this.datasets.set(tokenId, { ...dataset, isAvailable: !dataset.isAvailable });
    return { value: true };
  },

  transferDataset(caller: string, tokenId: bigint, recipient: string) {
    if (this.paused) return { error: 103 };
    if (recipient === "SP000000000000000000002Q6VF78") return { error: 104 };
    const owner = this.owners.get(tokenId);
    if (!owner || caller !== owner) return { error: 100 };
    this.owners.set(tokenId, recipient);
    return { value: true };
  },

  getDataset(tokenId: bigint) {
    return { value: this.datasets.get(tokenId) };
  },

  getOwner(tokenId: bigint) {
    return { value: this.owners.get(tokenId) };
  },
};

describe("DatasetNFT Contract", () => {
  beforeEach(() => {
    mockDatasetNFT.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockDatasetNFT.paused = false;
    mockDatasetNFT.nextTokenId = 1n;
    mockDatasetNFT.datasets = new Map();
    mockDatasetNFT.owners = new Map();
  });

  it("should mint a dataset NFT", () => {
    const result = mockDatasetNFT.mintDataset(
      "ST2CY5V39...",
      "ipfs://QmHash1",
      "ipfs://QmMeta1"
    );
    expect(result).toEqual({ value: 1n });
    expect(mockDatasetNFT.datasets.get(1n)).toEqual({
      ipfsHash: "ipfs://QmHash1",
      metadataHash: "ipfs://QmMeta1",
      creator: "ST2CY5V39...",
      isAvailable: true,
      createdAt: 100n,
    });
    expect(mockDatasetNFT.owners.get(1n)).toBe("ST2CY5V39...");
  });

  it("should fail to mint with invalid IPFS hash", () => {
    const result = mockDatasetNFT.mintDataset(
      "ST2CY5V39...",
      "",
      "ipfs://QmMeta1"
    );
    expect(result).toEqual({ error: 102 });
  });

  it("should fail to mint when paused", () => {
    mockDatasetNFT.setPaused(mockDatasetNFT.admin, true);
    const result = mockDatasetNFT.mintDataset(
      "ST2CY5V39...",
      "ipfs://QmHash1",
      "ipfs://QmMeta1"
    );
    expect(result).toEqual({ error: 103 });
  });

  it("should toggle dataset availability", () => {
    mockDatasetNFT.mintDataset(
      "ST2CY5V39...",
      "ipfs://QmHash1",
      "ipfs://QmMeta1"
    );
    const result = mockDatasetNFT.toggleAvailability("ST2CY5V39...", 1n);
    expect(result).toEqual({ value: true });
    expect(mockDatasetNFT.datasets.get(1n)?.isAvailable).toBe(false);
  });

  it("should fail to toggle availability by non-creator", () => {
    mockDatasetNFT.mintDataset(
      "ST2CY5V39...",
      "ipfs://QmHash1",
      "ipfs://QmMeta1"
    );
    const result = mockDatasetNFT.toggleAvailability("ST3NBRSFK...", 1n);
    expect(result).toEqual({ error: 100 });
  });

  it("should transfer dataset NFT", () => {
    mockDatasetNFT.mintDataset(
      "ST2CY5V39...",
      "ipfs://QmHash1",
      "ipfs://QmMeta1"
    );
    const result = mockDatasetNFT.transferDataset("ST2CY5V39...", 1n, "ST3NBRSFK...");
    expect(result).toEqual({ value: true });
    expect(mockDatasetNFT.owners.get(1n)).toBe("ST3NBRSFK...");
  });

  it("should fail to transfer by non-owner", () => {
    mockDatasetNFT.mintDataset(
      "ST2CY5V39...",
      "ipfs://QmHash1",
      "ipfs://QmMeta1"
    );
    const result = mockDatasetNFT.transferDataset("ST3NBRSFK...", 1n, "ST4J0H...");
    expect(result).toEqual({ error: 100 });
  });

  it("should transfer admin rights", () => {
    const result = mockDatasetNFT.transferAdmin(mockDatasetNFT.admin, "ST3NBRSFK...");
    expect(result).toEqual({ value: true });
    expect(mockDatasetNFT.admin).toBe("ST3NBRSFK...");
  });

  it("should fail to transfer admin by non-admin", () => {
    const result = mockDatasetNFT.transferAdmin("ST2CY5V39...", "ST3NBRSFK...");
    expect(result).toEqual({ error: 100 });
  });
});