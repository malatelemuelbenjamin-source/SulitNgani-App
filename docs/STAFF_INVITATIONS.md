# Staff Invitations Guide (Phase 3)

Route: `/business/staff/invitations`

## Security Design
- Every invitation generates a cryptographically random one-time token in the browser via Web Crypto (`crypto.getRandomValues`).
- Only the **SHA-256 hash** (`token_hash`) is persisted in the store/database. The raw token is displayed **once** at creation time so the owner can copy and share it securely.
- `exportLocalDbAsJson` strips `token_hash` values before exporting.
- Invitations are **single-use**, **expiring**, and **email-bound** (the accepting signed-in account's email must match the invited email).
- Duplicate active invitations for the same email within the same business are blocked.
- Business owners can revoke pending invitations at any time.

## Delivery Limitation (Honest Notice)
No SMTP or transactional email service is connected in this environment. Invitations are **not** emailed automatically. After creating an invitation, copy the one-time token from the confirmation dialog and send it to your team member directly.

## Plan Limit Accounting
Pending invitations count toward the active subscription plan's `max_staff` allowance alongside active staff members so businesses cannot bypass seat limits via queued invitations.
