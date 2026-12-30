# Business Approval & Verification Workflow

SulitNgani reviews merchant applications internally before displaying them publicly in the Explore Directory.

## Meaning of "Platform Verified"
An approved business receives the **Platform Verified** label. This confirms that a SulitNgani Super Admin reviewed the profile inside the platform—it does **not** claim government accreditation or statutory licensing approval.

## Lifecycle States
- **Pending Review** (`pending_review`): Newly submitted business profile awaiting administrator review.
- **Correction Requested** (`correction_requested`): Administrator requested specific edits from the owner (e.g., clearer logo, description, or category). A required reason note is displayed on the Business Dashboard and sent as an in-app notification.
- **Approved** (`approved` / business status `active`): Business is marked Platform Verified and appears in the public Explore Directory.
- **Rejected** (`rejected`): Application declined with a mandatory explanation sent to the owner.
- **Suspended** (`suspended`): Active business temporarily removed from public discovery with a mandatory logged reason. Can be reactivated later.

## Auditability
Every transition records:
- Actor (Super Admin)
- Previous status and new status
- Reason / reviewer note
- Timestamp

Businesses are never hard-deleted from the platform so historical loyalty records and audit trails remain intact.
