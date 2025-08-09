;; DatasetNFT Contract
;; Clarity v2
;; Manages minting and ownership of dataset NFTs for scientific datasets

;; Constants
(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-NOT-FOUND u101)
(define-constant ERR-INVALID-HASH u102)
(define-constant ERR-PAUSED u103)
(define-constant ERR-ZERO-ADDRESS u104)
(define-constant MAX-IPFS-LENGTH u64)

;; NFT definition
(define-non-fungible-token dataset-nft uint)

;; Dataset metadata storage
(define-map datasets
  { token-id: uint }
  { ipfs-hash: (string-ascii 64), metadata-hash: (string-ascii 64), creator: principal, is-available: bool, created-at: uint })

;; Contract state
(define-data-var next-token-id uint u1)
(define-data-var paused bool false)
(define-data-var admin principal tx-sender)

;; Private helper: validate IPFS hash
(define-private (validate-ipfs-hash (hash (string-ascii 64)))
  (and (> (len hash) u0) (<= (len hash) MAX-IPFS-LENGTH)))

;; Private helper: ensure not paused
(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-PAUSED)))

;; Private helper: is-admin
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

;; Transfer admin rights
(define-public (transfer-admin (new-admin principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq new-admin 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (var-set admin new-admin)
    (print { event: "transfer-admin", new-admin: new-admin })
    (ok true)))

;; Pause/unpause contract
(define-public (set-paused (pause bool))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (var-set paused pause)
    (print { event: "set-paused", paused: pause })
    (ok pause)))

;; Mint a new dataset NFT
(define-public (mint-dataset (ipfs-hash (string-ascii 64)) (metadata-hash (string-ascii 64)))
  (begin
    (ensure-not-paused)
    (asserts! (validate-ipfs-hash ipfs-hash) (err ERR-INVALID-HASH))
    (asserts! (validate-ipfs-hash metadata-hash) (err ERR-INVALID-HASH))
    (let ((token-id (var-get next-token-id)))
      (try! (nft-mint? dataset-nft token-id tx-sender))
      (map-set datasets { token-id: token-id }
        { ipfs-hash: ipfs-hash, metadata-hash: metadata-hash, creator: tx-sender, is-available: true, created-at: block-height })
      (var-set next-token-id (+ token-id u1))
      (print { event: "mint-dataset", token-id: token-id, creator: tx-sender, ipfs-hash: ipfs-hash, metadata-hash: metadata-hash })
      (ok token-id))))

;; Toggle dataset availability for licensing
(define-public (toggle-availability (token-id uint))
  (let ((dataset (unwrap! (map-get? datasets { token-id: token-id }) (err ERR-NOT-FOUND))))
    (asserts! (is-eq tx-sender (get creator dataset)) (err ERR-NOT-AUTHORIZED))
    (map-set datasets { token-id: token-id }
      (merge dataset { is-available: (not (get is-available dataset)) }))
    (print { event: "toggle-availability", token-id: token-id, is-available: (not (get is-available dataset)) })
    (ok true)))

;; Transfer dataset NFT
(define-public (transfer-dataset (token-id uint) (recipient principal))
  (begin
    (ensure-not-paused)
    (asserts! (not (is-eq recipient 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (asserts! (is-eq tx-sender (unwrap! (nft-get-owner? dataset-nft token-id) (err ERR-NOT-FOUND))) (err ERR-NOT-AUTHORIZED))
    (try! (nft-transfer? dataset-nft token-id tx-sender recipient))
    (print { event: "transfer-dataset", token-id: token-id, recipient: recipient })
    (ok true)))

;; Read-only: get dataset details
(define-read-only (get-dataset (token-id uint))
  (ok (map-get? datasets { token-id: token-id })))

;; Read-only: get owner of dataset
(define-read-only (get-owner (token-id uint))
  (ok (nft-get-owner? dataset-nft token-id)))

;; Read-only: check if paused
(define-read-only (is-paused)
  (ok (var-get paused)))

;; Read-only: get admin
(define-read-only (get-admin)
  (ok (var-get admin)))

;; Read-only: get next token ID
(define-read-only (get-next-token-id)
  (ok (var-get next-token-id)))