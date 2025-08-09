import { describe, it, expect, beforeEach } from "vitest";

interface License {
  datasetId: bigint;
  licensee: string | null;
  licenseType: bigint;
  price: bigint;
  expiry: bigint;
  createdAt: bigint;
}

interface MockDatasetNFTContract {
  datasets: Map<bigint, { creator: string; isAvailable: boolean }>;
  getDataset: (tokenId: bigint) => { value: { creator: string; isAvailable: boolean } | undefined };
}

interface MockLicenseManagerContract {
  admin: string;
  paused: boolean;
  licenseCount: bigint;
  licenses: Map<bigint, License>;
  datasetNFT: MockDatasetNFTContract;
  isAdmin: (caller: string) => boolean;
  createLicense: (caller: string, datasetId: bigint, licenseType: bigint, price: bigint) => { value: bigint } | { error: number };
  purchaseLicense: (caller: string, licenseId: bigint) => { value: boolean } | { error: number };
  setPaused: (caller: string, pause: boolean) => { value: boolean } | { error: number };
  transferAdmin: (caller: string, newAdmin: string) => { value: boolean } | { error: number };
  getLicense: (licenseId: bigint) => { value: License | undefined };
}

const mockDatasetNFT: MockDatasetNFTContract = {
  datasets: new Map<bigint, { creator: string; isAvailable: boolean }>(),
  getDataset(tokenId: bigint) {
    return { value: this.datasets.get(tokenId) };
  },
};

const mockLicenseManager: MockLicenseManagerContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  licenseCount: 1n,
  licenses: new Map<bigint, License>(),
  datasetNFT: mockDatasetNFT,

  isAdmin(caller: string) {
    return caller === this.admin;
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

  createLicense(caller: string, datasetId: bigint, licenseType: bigint, price: bigint) {
    if (this.paused) return { error: 103 };
    const dataset = this.datasetNFT.getDataset(datasetId).value;
    if (!dataset) return { error: 101 };
    if (caller !== dataset.creator) return { error: 100 };
    if (!dataset.isAvailable) return { error: 101 };
    if (licenseType !== 0n && licenseType !== 1n && licenseType !== 2n) return { error: 102 };
    if (price <= 0n) return { error: 107 };
    const licenseId = this.licenseCount++;
    this.licenses.set(licenseId, {
      datasetId,
      licensee: null,
      licenseType,
      price,
      expiry: 0n,
      createdAt: BigInt(100),
    });
    return { value: licenseId };
  },

  purchaseLicense(caller: string, licenseId: bigint) {
    if (this.paused) return { error: 103 };
    const license = this.licenses.get(licenseId);
    if (!license) return { error: 101 };
    if (license.licensee) return { error: 102 };
    const dataset = this.datasetNFT.getDataset(license.datasetId).value;
    if (!dataset || !dataset.isAvailable) return { error: 101 };
    this.licenses.set(licenseId, {
      ...license,
      licensee: caller,
      expiry: license.licenseType === 1n ? BigInt(100 + 52560) : 0n,
    });
    return { value: true };
  },

  getLicense(licenseId: bigint) {
    return { value: this.licenses.get(licenseId) };
  },
};

describe("LicenseManager Contract", () => {
  beforeEach(() => {
    mockLicenseManager.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockLicenseManager.paused = false;
    mockLicenseManager.licenseCount = 1n;
    mockLicenseManager.licenses = new Map();
    mockDatasetNFT.datasets = new Map();
  });

  it("should create a license", () => {
    mockDatasetNFT.datasets.set(1n, { creator: "ST2CY5V39...", isAvailable: true });
    const result = mockLicenseManager.createLicense("ST2CY5V39...", 1n, 0n, 1000n);
    expect(result).toEqual({ value: 1n });
    expect(mockLicenseManager.licenses.get(1n)).toEqual({
      datasetId: 1n,
      licensee: null,
      licenseType: 0n,
      price: 1000n,
      expiry: 0n,
      createdAt: 100n,
    });
  });

  it("should fail to create license by non-creator", () => {
    mockDatasetNFT.datasets.set(1n, { creator: "ST2CY5V39...", isAvailable: true });
    const result = mockLicenseManager.createLicense("ST3NBRSFK...", 1n, 0n, 1000n);
    expect(result).toEqual({ error: 100 });
  });

  it("should fail to create license for unavailable dataset", () => {
    mockDatasetNFT.datasets.set(1n, { creator: "ST2CY5V39...", isAvailable: false });
    const result = mockLicenseManager.createLicense("ST2CY5V39...", 1n, 0n, 1000n);
    expect(result).toEqual({ error: 101 });
  });

  it("should purchase a license", () => {
    mockDatasetNFT.datasets.set(1n, { creator: "ST2CY5V39...", isAvailable: true });
    mockLicenseManager.createLicense("ST2CY5V39...", 1n, 0n, 1000n);
    const result = mockLicenseManager.purchaseLicense("ST3NBRSFK...", 1n);
    expect(result).toEqual({ value: true });
    expect(mockLicenseManager.licenses.get(1n)?.licensee).toBe("ST3NBRSFK...");
  });

  it("should fail to purchase already purchased license", () => {
    mockDatasetNFT.datasets.set(1n, { creator: "ST2CY5V39...", isAvailable: true });
    mockLicenseManager.createLicense("ST2CY5V39...", 1n, 0n, 1000n);
    mockLicenseManager.purchaseLicense("ST3NBRSFK...", 1n);
    const result = mockLicenseManager.purchaseLicense("ST4J0H...", 1n);
    expect(result).toEqual({ error: 102 });
  });

  it("should fail to purchase when paused", () => {
    mockLicenseManager.setPaused(mockLicenseManager.admin, true);
    const result = mockLicenseManager.purchaseLicense("ST3NBRSFK...", 1n);
    expect(result).toEqual({ error: 103 });
  });

  it("should transfer admin rights", () => {
    const result = mockLicenseManager.transferAdmin(mockLicenseManager.admin, "ST3NBRSFK...");
    expect(result).toEqual({ value: true });
    expect(mockLicenseManager.admin).toBe("ST3NBRSFK...");
  });

  it("should fail to transfer admin by non-admin", () => {
    const result = mockLicenseManager.transferAdmin("ST2CY5V39...", "ST3NBRSFK...");
    expect(result).toEqual({ error: 100 });
  });
});