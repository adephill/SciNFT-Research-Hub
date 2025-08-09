;; RoyaltyDistributor Contract
;; Clarity v2
;; Automates royalty distribution for dataset reuse

;; Constants
(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-NOT-FOUND u101)
(define-constant ERR-PAUSED u103)
(define-constant ERR-ZERO-ADDRESS u104)
(define-constant ERR-INVALID-AMOUNT u107)
(define-constant ROYALTY-PERCENT u10) ;; 10% royalty

;; External contract reference
(define-constant DATASET-NFT-CONTRACT 'SP000000000000000000002Q6VF78.dataset-nft)
(define-constant LICENSE-MANAGER-CONTRACT 'SP000000000000000000002Q6VF78.license-manager)

;; Royalty payment storage
(define-map royalties
  { royalty-id: uint }
  { dataset-id: uint, recipient: principal, amount: uint, paid-at: uint })

;; Contract state
(define-data-var royalty-count uint u1)
(define-data-var paused bool false)
(define-data-var admin principal tx-sender)

;; Private helper: ensure not paused
(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-PAUSED)))

;; Private helper: is-admin
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

;; Private helper: calculate royalty
(define-private (calculate-royalty (amount uint))
  (/ (* amount ROYALTY-PERCENT) u100))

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

;; Distribute royalty for dataset reuse
(define-public (distribute-royalty (dataset-id uint) (amount uint))
  (let ((dataset (unwrap! (contract-call? DATASET-NFT-CONTRACT get-dataset dataset-id) (err ERR-NOT-FOUND))))
    (asserts! (ensure-not-paused) (err ERR-PAUSED))
    (asserts! (> amount u0) (err ERR-INVALID-AMOUNT))
    (let ((royalty-amount (calculate-royalty amount))
          (royalty-id (var-get royalty-count)))
      (try! (stx-transfer? royalty-amount tx-sender (get creator dataset)))
      (map-set royalties { royalty-id: royalty-id }
        { dataset-id: dataset-id, recipient: (get creator dataset), amount: royalty-amount, paid-at: block-height })
      (var-set royalty-count (+ royalty-id u1))
      (print { event: "distribute-royalty", royalty-id: royalty-id, dataset-id: dataset-id, amount: royalty-amount })
      (ok royalty-id))))

;; Batch distribute royalties
(define-public (batch-distribute-royalties (dataset-ids (list 10 uint)) (amounts (list 10 uint)))
  (begin
    (asserts! (ensure-not-paused) (err ERR-PAUSED))
    (fold batch-distribute-royalties-iter (zip dataset-ids amounts) (ok u0))))

;; Private helper: batch distribution iterator
(define-private (batch-distribute-royalties-iter (entry { dataset-id: uint, amount: uint }) (prev-result (response uint uint)))
  (let ((dataset-id (get dataset-id entry))
        (amount (get amount entry)))
    (if (is-err prev-result)
        prev-result
        (distribute-royalty dataset-id amount))))

;; Read-only: get royalty details
(define-read-only (get-royalty (royalty-id uint))
  (ok (map-get? royalties { royalty-id: royalty-id })))

;; Read-only: check if paused
(define-read-only (is-paused)
  (ok (var-get paused)))

;; Read-only: get admin
(define-read-only (get-admin)
  (ok (var-get admin)))

;; Read-only: get royalty count
(define-read-only (get-royalty-count)
  (ok (var-get royalty-count)))

;; Read-only: calculate royalty for amount
(define-read-only (calculate-royalty-amount (amount uint))
  (ok (/ (* amount ROYALTY-PERCENT) u100)))