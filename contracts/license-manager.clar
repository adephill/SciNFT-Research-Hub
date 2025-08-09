;; LicenseManager Contract
;; Clarity v2
;; Manages licensing agreements for dataset NFT access

;; Constants
(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-NOT-FOUND u101)
(define-constant ERR-INVALID-LICENSE u102)
(define-constant ERR-PAUSED u103)
(define-constant ERR-ZERO-ADDRESS u104)
(define-constant ERR-EXPIRED u105)
(define-constant ERR-INSUFFICIENT-FUNDS u106)
(define-constant ERR-INVALID-AMOUNT u107)
(define-constant LICENSE-TYPE-ONE-TIME u0)
(define-constant LICENSE-TYPE-SUBSCRIPTION u1)
(define-constant LICENSE-TYPE-COMMERCIAL u2)

;; External contract reference
(define-constant DATASET-NFT-CONTRACT 'SP000000000000000000002Q6VF78.dataset-nft)

;; License storage
(define-map licenses
  { license-id: uint }
  { dataset-id: uint, licensee: (optional principal), license-type: uint, price: uint, expiry: uint, created-at: uint })

;; Contract state
(define-data-var license-count uint u1)
(define-data-var paused bool false)
(define-data-var admin principal tx-sender)

;; Private helper: ensure not paused
(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-PAUSED)))

;; Private helper: is-admin
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

;; Private helper: check dataset validity
(define-private (is-valid-dataset (dataset-id uint))
  (is-some (contract-call? DATASET-NFT-CONTRACT get-dataset dataset-id)))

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

;; Create a new license
(define-public (create-license (dataset-id uint) (license-type uint) (price uint) (duration uint))
  (let ((dataset (unwrap! (contract-call? DATASET-NFT-CONTRACT get-dataset dataset-id) (err ERR-NOT-FOUND))))
    (asserts! (ensure-not-paused) (err ERR-PAUSED))
    (asserts! (is-eq tx-sender (get creator dataset)) (err ERR-NOT-AUTHORIZED))
    (asserts! (get is-available dataset) (err ERR-NOT-FOUND))
    (asserts! (or (is-eq license-type LICENSE-TYPE-ONE-TIME) (is-eq license-type LICENSE-TYPE-SUBSCRIPTION) (is-eq license-type LICENSE-TYPE-COMMERCIAL)) (err ERR-INVALID-LICENSE))
    (asserts! (> price u0) (err ERR-INVALID-AMOUNT))
    (let ((license-id (var-get license-count)))
      (map-set licenses { license-id: license-id }
        { dataset-id: dataset-id, licensee: none, license-type: license-type, price: price, expiry: u0, created-at: block-height })
      (var-set license-count (+ license-id u1))
      (print { event: "create-license", license-id: license-id, dataset-id: dataset-id, license-type: license-type, price: price })
      (ok license-id))))

;; Purchase a license
(define-public (purchase-license (license-id uint))
  (let ((license (unwrap! (map-get? licenses { license-id: license-id }) (err ERR-NOT-FOUND)))
        (dataset (unwrap! (contract-call? DATASET-NFT-CONTRACT get-dataset (get dataset-id license)) (err ERR-NOT-FOUND))))
    (asserts! (ensure-not-paused) (err ERR-PAUSED))
    (asserts! (is-none (get licensee license)) (err ERR-INVALID-LICENSE))
    (asserts! (get is-available dataset) (err ERR-NOT-FOUND))
    (try! (stx-transfer? (get price license) tx-sender (get creator dataset)))
    (map-set licenses { license-id: license-id }
      (merge license { licensee: (some tx-sender), expiry: (if (is-eq (get license-type license) LICENSE-TYPE-SUBSCRIPTION) (+ block-height u52560) u0) }))
    (print { event: "purchase-license", license-id: license-id, licensee: tx-sender })
    (ok true)))

;; Read-only: get license details
(define-read-only (get-license (license-id uint))
  (ok (map-get? licenses { license-id: license-id })))

;; Read-only: check license validity
(define-read-only (is-license-valid (license-id uint))
  (let ((license (unwrap! (map-get? licenses { license-id: license-id }) (err ERR-NOT-FOUND))))
    (ok (if (is-eq (get license-type license) LICENSE-TYPE-SUBSCRIPTION)
            (< block-height (get expiry license))
            (is-some (get licensee license))))))

;; Read-only: check if paused
(define-read-only (is-paused)
  (ok (var-get paused)))

;; Read-only: get admin
(define-read-only (get-admin)
  (ok (var-get admin)))

;; Read-only: get license count
(define-read-only (get-license-count)
  (ok (var-get license-count)))