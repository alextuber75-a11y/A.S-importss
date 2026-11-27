# Security Specification — A.S IMPORTS Vitrine Pública vs Gestão Empresarial (/admin) & CMS

## Phase 0: Data Invariants & Access Rules

1. **Strict Public/Private Separation**:
   - **Public Storefront (`/`)**: Reads ONLY `/public_catalog` (enforced `publicado == true`), `/public_store_info/store_main`, and `/public_storefront/published`. Zero internal fields (`unitCost`, `stockQty`, `minStock`, `supplierName`, `cogs`, `netProfit`) exist in those public documents.
   - **Private Admin CMS (`/admin`)**: Every internal collection (`company`, `products`, `kits`, `audit_logs`, `settings`, `storefront_draft`, `storefront_banners`, `storefront_categories`, `storefront_media`, `storefront_revisions`) requires `isAdmin()` (`email_verified == true` AND authorized admin identity including `a.simports373@gmail.com` and `alextuber75@gmail.com`).
2. **Draft vs Published Isolation**:
   - Unpublished CMS drafts (`storefront_draft/main`), inactive/scheduled banners (`storefront_banners`), category manager records (`storefront_categories`), media library (`storefront_media`), and revision logs (`storefront_revisions`) are strictly unreadable to public visitors (`PERMISSION_DENIED`).
   - Only when an administrator explicitly publishes (`public_storefront/published`) does the sanitized visual/commercial payload become readable via `get` on `/`.
3. **Zero Unauthorized Account Escalation**: Non-admin signed-in users (even with verified emails) receive `PERMISSION_DENIED` on all internal CMS collections and on `/users`, `/admins`, `/public_catalog`, `/public_store_info`, and `/public_storefront` writes.
4. **Public Query Enforcer**: `allow list` on `/public_catalog` enforces `existing().publicado == true || isBootstrappedAdmin()`, rejecting any unfiltered query that tries to fetch unpublished items (`publicado == false`).
5. **PII Isolation & Path Hardening**: Single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars). Timestamps strictly verified via `request.time`.
6. **Immutable Audit & Revision Trails**: `audit_logs` and `storefront_revisions` cannot be updated or deleted by clients after creation.
7. **Strict Key Allowlists**: Every entity validator enforces `keys().hasAll(...)` and `keys().hasOnly(...)` to block shadow fields and prevent internal cost/stock leakage into public collections.

## Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)

1. Unauthenticated `list` or `get` on `/products`, `/kits`, `/storefront_draft`, `/storefront_banners`, `/storefront_media`, `/storefront_revisions`
2. Non-admin verified user (`attacker@gmail.com`) attempting `get`/`list`/`create` on `/products`, `/kits`, or `/storefront_draft/main`
3. Unauthenticated visitor querying `/public_catalog` without `where('publicado', '==', true)` or fetching a `publicado == false` doc
4. Injecting `unitCost` or `stockQty` into `/public_catalog/{itemId}` or `/public_storefront/published`
5. Unauthenticated or non-admin write/delete on `/public_catalog/{itemId}`, `/public_store_info/store_main`, or `/public_storefront/published`
6. Spoofed `ownerId` on create (`/storefront_banners/b1` with `ownerId: "victim_uid"`)
7. Self-assigned admin role on `/users/attacker` (`role: "admin"`) or `/admins/attacker`
8. Shadow field injection (`isAdmin: true`) on `/storefront_draft/main` or `/storefront_categories/c1` create
9. Mutating immutable `ownerId` or `createdAt` on `/products/prod-01` or `/storefront_draft/main` update
10. Oversized ID poisoning (`1500` chars) on `/storefront_banners/{badId}` or `/public_storefront/{badId}`
11. Deleting or modifying an immutable `/audit_logs/log1` or `/storefront_revisions/rev1` entry
12. Creating `/products/prod-01` with missing required fields or fields outside `hasOnly` allowlist
