# SciNFT Research Hub

A decentralized platform on the Stacks blockchain that empowers researchers to mint, license, and monetize scientific datasets as NFTs, ensuring transparency, reproducibility, and fair compensation through smart contracts.

---

## Overview

SciNFT Research Hub is a Web3 solution addressing the challenges of inaccessible, siloed, and untrustworthy scientific datasets. It leverages the Stacks blockchain and Clarity smart contracts to create a transparent, decentralized ecosystem where researchers can mint datasets as NFTs, license them with flexible terms, earn royalties, and receive tokenized rewards for high-quality contributions. The platform ensures data authenticity, privacy, and reproducibility while empowering researchers globally, especially in underfunded regions.

The project consists of four main smart contracts:

1. **DatasetNFT Contract** – Mints and manages dataset NFTs with embedded metadata.
2. **LicenseManager Contract** – Facilitates licensing agreements for dataset access.
3. **RoyaltyDistributor Contract** – Automates royalty payments for dataset reuse.
4. **SciDAOGovernance Contract** – Governs tokenized incentives and dataset quality voting.

---

## Features

- **NFT-based dataset ownership** with verifiable metadata (e.g., checksums, provenance)  
- **Flexible licensing options** (one-time, subscription, commercial) via smart contracts  
- **Automated royalty distribution** for dataset creators on reuse  
- **Decentralized data access** with encrypted off-chain storage (e.g., IPFS, Gaia)  
- **Tokenized incentives** for high-quality dataset contributions  
- **DAO governance** for community-driven quality assessment  
- **Stacks integration** for Bitcoin-secured transactions and low-cost scaling  
- **Privacy-preserving access** for sensitive datasets (e.g., medical research)  

---

## Smart Contracts

### DatasetNFT Contract
- Mints NFTs representing scientific datasets
- Stores IPFS/Gaia hashes for dataset and metadata
- Toggles licensing availability for dataset owners
- Tracks creator ownership and transfer history

### LicenseManager Contract
- Creates licenses with customizable types and prices
- Manages license purchases and access key distribution
- Ensures only dataset owners can create licenses
- Tracks license expiry for subscription models

### RoyaltyDistributor Contract
- Distributes royalties (e.g., 10%) to dataset creators on reuse
- Integrates with license payments for automated payouts
- Transparent royalty history on-chain
- Supports STX or custom tokens for payments

### SciDAOGovernance Contract
- Facilitates DAO voting on dataset quality
- Distributes tokenized rewards to high-quality contributors
- Tracks researcher reputation scores
- Integrates with Stacks-based governance tokens

---

## Installation

1. Install [Clarinet CLI](https://docs.hiro.so/clarinet/getting-started):
   ```bash
   npm install -g @hirosystems/clarinet
   ```
2. Clone this repository:
   ```bash
   git clone https://github.com/yourusername/scinft-research-hub.git
   ```
3. Navigate to the project directory:
   ```bash
   cd scinft-research-hub
   ```
4. Run tests:
   ```bash
   clarinet test
   ```
5. Deploy contracts to the Stacks testnet:
   ```bash
   clarinet deploy
   ```

---

## Usage

Each smart contract is designed to operate independently but integrates seamlessly to create a cohesive platform for dataset licensing and sharing. Below is a basic usage example:

1. **Mint a Dataset NFT**:
   - Call `DatasetNFT.mint-dataset` with an IPFS/Gaia hash and metadata.
   - Example: `(contract-call? .dataset-nft mint-dataset "ipfs://Qm..." "ipfs://meta...")`

2. **Create a License**:
   - Use `LicenseManager.create-license` to set license type, price, and duration.
   - Example: `(contract-call? .license-manager create-license u1 u0 u1000 u365)`

3. **Purchase a License**:
   - Buyers call `LicenseManager.purchase-license` to pay and gain access.
   - Example: `(contract-call? .license-manager purchase-license u1)`

4. **Distribute Royalties**:
   - `RoyaltyDistributor.distribute-royalty` automatically sends royalties on reuse.
   - Example: `(contract-call? .royalty-distributor distribute-royalty u1 u1000)`

5. **Reward Contributors**:
   - DAO members call `SciDAOGovernance.reward-contributor` to reward quality datasets.
   - Example: `(contract-call? .sci-dao-governance reward-contributor 'ST... u1000)`

Refer to individual contract documentation in the `contracts/` directory for detailed function calls and parameters.

---

## Clarity Smart Contracts

Below is a simplified example of the `DatasetNFT` contract in Clarity to illustrate the platform’s core functionality:

```clarity
(define-non-fungible-token dataset-nft uint)

(define-map datasets
  { token-id: uint }
  { ipfs-hash: (string-ascii 64), metadata-hash: (string-ascii 64), creator: principal, is-available: bool })

(define-data-var next-token-id uint u1)

(define-public (mint-dataset (ipfs-hash (string-ascii 64)) (metadata-hash (string-ascii 64)))
  (let ((token-id (var-get next-token-id)))
    (try! (nft-mint? dataset-nft token-id tx-sender))
    (map-set datasets { token-id: token-id }
      { ipfs-hash: ipfs-hash, metadata-hash: metadata-hash, creator: tx-sender, is-available: true })
    (var-set next-token-id (+ token-id u1))
    (ok token-id)))

(define-public (toggle-availability (token-id uint))
  (let ((dataset (unwrap! (map-get? datasets { token-id: token-id }) (err u404))))
    (asserts! (is-eq tx-sender (get creator dataset)) (err u403))
    (map-set datasets { token-id: token-id }
      (merge dataset { is-available: (not (get is-available dataset)) }))
    (ok true)))
```

For full contract implementations, see the `contracts/` directory.

---

## Dependencies

- **Stacks Blockchain**: For secure, Bitcoin-anchored transactions.
- **Clarinet**: For local development and testing.
- **IPFS/Gaia**: For decentralized storage of datasets and metadata.
- **Stacks.js**: For frontend integration with Stacks wallets (e.g., Hiro Wallet).

---

## License

MIT License
