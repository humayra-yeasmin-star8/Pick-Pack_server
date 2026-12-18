# System Architecture and Database Design — Pick&Pack

**Document status:** Stage 06/07 architecture & database design draft (documentation only)  
**Project:** Pick&Pack  
**Date:** 2026-12-17  
**Sources of truth (reviewed):**
- `docs/product/Product Discovery.md`
- `docs/product/Software Requirements Specification.md`
- `docs/product/Requirement SRS.md`

## Status Legend
- **Confirmed:** Explicitly confirmed in approved product docs or explicitly confirmed by the user in this planning thread.
- **Proposed:** Recommended by architecture/design; requires user approval.
- **Pending:** Unresolved decision; do not implement as a final assumption.

## User confirmations captured (this stage)
- Preferred technologies confirmed by user for evaluation/use in this plan: **Next.js, TypeScript, shadcn/ui, MongoDB (Atlas), Better Auth, Vercel (client hosting)**.
- Deployment preference/requirement stated: **separate client and server deployments**.
- Online payment: **COD confirmed** (product docs). Online gateway choice pending: **SSLCommerz or Stripe** (user indicated online payment will be used, but gateway not finalized).
- Notification preference indicated by user: **in-app toast messages** (scope/events still pending).
- Delivery ownership (B-001): **Pending (user will decide later)**. Options A/B/C remain documented.

---

## 1. Architecture Overview

### 1.1 Recommended high-level architecture (Proposed)
**Recommendation:** A **modular monolith backend API** (single deployable backend service) + **separate Next.js frontend** + **MongoDB Atlas** + **external services** (payment gateway, image storage). 

This fits the MVP (simple-to-medium scope) while supporting clear module boundaries, RBAC, and future extraction of modules (e.g., notifications/delivery) if needed.

**Why this fits MVP**
- Matches required separate client/server deployments.
- Avoids microservice overhead (extra deployments, distributed transactions, observability complexity).
- Supports store-specific order/payment/inventory workflows and admin monitoring in one consistent data model.
- Keeps room for pending delivery ownership models (A/B/C) by isolating delivery/status logic in a module.

### 1.2 Confirmed constraints to respect
- Bangladesh launch, English, BDT (PD-002/003/004).
- One store per cart/order; separate store-specific order/payment allocation/inventory handling/delivery process (PD-005/006).
- COD and online payment (online gateway pending: SSLCommerz or Stripe).
- No customer-initiated refund/cancellation (policy as stated; edge-case handling pending).
- Store registration by Store Manager -> `Pending Approval` -> Admin approve/reject; rejected/inactive stores cannot sell (PD-013).
- Friday category discounts configured by Store Manager, evaluated in Asia/Dhaka (PD-009/010/011).
- Delivery status is status-only and Store Manager-managed for now (working assumption; B-001 pending).

### 1.3 Conflicts / missing decisions affecting architecture
| ID | Conflict / Missing decision | Impact | Status |
|---|---|---|---|
| UQ-001 / CR-001 | Delivery ownership model (A/B/C) unresolved | Roles, permissions, status transitions, assignment/handoff tables | Pending |
| UQ-002 / CR-003 | No approved order status list/transition matrix | Status enum, validation, timeline, UI tracking | Pending |
| UQ-003 | Delivery charge rule undefined | Pricing service, checkout totals, order snapshot | Pending |
| UQ-004 / CR-004 | Friday discount formula/rounding/stacking undefined | Pricing calculation and tests | Pending |
| UQ-005 / CR-005 | Online payment flow (order creation timing, callbacks/webhooks, failure handling) undefined | Payment module, idempotency, order/payment state machine | Pending |
| UQ-006 / CR-002/CR-006 | No-cancel/no-refund policy vs real failures | Operational exception states, reconciliation, support | Pending |
| UQ-007 | Minimum required fields undefined | Schema validation, forms, indexes | Pending |
| UQ-008 | Inventory reserve/deduct timing undefined | Concurrency control, oversell prevention | Pending |
| UQ-009 | Store verification/KYC criteria undefined | Registration workflow/admin review fields | Pending |
| UQ-010 | Notification scope/events undefined (user indicated in-app toasts) | UI feedback vs persistent notifications | Pending (partial preference) |

---

## 2. Architecture Diagram

### 2.1 High-level system context (Proposed)
```mermaid
flowchart LR
    subgraph Clients
      C[Customer Browser]
      SM[Store Manager Browser]
      AD[Admin Browser]
    end

    subgraph Vercel[Vercel - Next.js Frontend]
      FE[Next.js App\nTypeScript + shadcn/ui]
    end

    subgraph APIHost[Server Hosting - Backend API]
      API[Backend API\nTypeScript REST API]
      AUTH[Auth & RBAC Module\nBetter Auth integration]
      ORD[Orders/Checkout/Inventory Module]
      PAY[Payments Module]
    end

    subgraph Data[Data & External Services]
      DB[(MongoDB Atlas)]
      IMG[(Image Storage / CDN)]
      PGW[Payment Gateway\nSSLCommerz or Stripe\n(Pending)]
    end

    C --> FE
    SM --> FE
    AD --> FE

    FE -->|HTTPS REST/JSON + Auth cookies/token| API
    API --> AUTH
    API --> ORD
    API --> PAY
    API --> DB
    API --> IMG
    PAY -->|Create payment/session| PGW
    PGW -->|Webhook/Callback| API
    FE -->|Display hosted payment/redirect flow| PGW
```

### 2.2 Deployment view (separate client/server) (Proposed)
```mermaid
flowchart TB
    U[Users] -->|HTTPS| V[Vercel\nNext.js Client]
    V -->|HTTPS API calls\nNEXT_PUBLIC_API_BASE_URL| S[Backend Server\nAPI Hosting TBD]
    S -->|TLS| M[(MongoDB Atlas)]
    S -->|TLS| P[SSLCommerz/Stripe\n(Pending)]
    S -->|TLS| I[Image Storage\n(Pending)]
    P -->|Webhook/Callback HTTPS| S
```

---

## 3. System Components and Responsibilities

| Component | Responsibility | Technology (status) |
|---|---|---|
| Web Client (Frontend) | Responsive UI for customer/store/admin flows; form validation UX; in-app toast feedback; calls backend API; handles redirects for payment | Next.js + TypeScript + shadcn/ui (**Approved by user preference**) |
| Backend API | Business logic, validation, RBAC, order/payment orchestration, integrations, audit logging | TypeScript backend framework (**Backend choice Pending approval**) |
| Auth/RBAC | Registration/login/session management, role checks, store-ownership checks | Better Auth (**Approved by user preference**, integration pattern Proposed) |
| Database | Persistent storage for users, stores, products, carts/orders, payments, audit logs | MongoDB Atlas (**Approved by user preference**) |
| Payment Integration | Create payment requests/sessions, verify callbacks/webhooks, store transaction state | SSLCommerz or Stripe (**Pending choice**) |
| Image Storage | Store product/store images; serve via URLs/CDN; signed upload support (proposed) | TBD (**Pending**) |
| Delivery Operations (logical component) | Order fulfillment status updates; future extension for centralized/hybrid models | Module in backend (**Model Pending UQ-001**) |
| Admin Monitoring | Read/manage views for stores/users/products/orders/payments | Frontend + backend admin module |

### 3.1 Frontend responsibilities (Next.js)
- Route-based UI for public/customer/store-manager/admin areas.
- Server-side rendering or client-side fetching as appropriate (Proposed; final pattern per page).
- Form handling and client-side validation (UX only; server remains authoritative).
- In-app toast messages for success/error/info (user preference).
- Store cart UX enforcing one-store-per-cart rule (server also enforces).
- Payment redirect/return handling for online gateway.
- No direct privileged DB access; all protected operations go through backend API.

### 3.2 Backend responsibilities
- Expose versioned REST API (`/api/v1` proposed).
- Enforce authentication, RBAC, and store ownership.
- Validate all input (schema validation).
- Execute business rules (cart restriction, store eligibility, pricing, status transitions).
- Handle payment gateway callbacks/webhooks securely and idempotently.
- Maintain audit logs for critical actions.

### 3.3 Database responsibilities (MongoDB Atlas)
- Store application documents/collections.
- Provide indexes for common queries (store listing, orders by store/customer, payments by order/gateway ref).
- Support transactional updates for critical multi-document operations where deployment supports them (Atlas replica set supports transactions; design must still handle retries/idempotency).

### 3.4 Payment component interaction (Proposed)
- Backend creates a payment intent/session/request with gateway.
- Backend stores local `PaymentTransaction` as `pending` (or equivalent approved state).
- Client is redirected to gateway (or uses gateway-approved client flow).
- Gateway sends callback/webhook to backend.
- Backend verifies authenticity/signature, updates payment + order state idempotently.
- Client sees result page based on backend-confirmed status (not only redirect params).

### 3.5 Image storage interaction (Proposed)
- Store Manager uploads product/store image via backend-mediated signed upload or direct-to-storage signed URL.
- Backend validates file type/size and stores image metadata/URL in MongoDB.
- Frontend renders images via CDN/storage URL.

### 3.6 Delivery-operation interaction (Pending model)
- **Current working assumption (from product docs):** Store Manager updates delivery status (status-only).
- **Option A:** same as current assumption, formalized.
- **Option B:** centralized delivery role updates status across assigned stores.
- **Option C:** Store Manager sets "Ready for Handoff"; delivery ops updates post-handoff statuses.
- Architecture will use a `Fulfillment`/status-history design that can support all three without finalizing now.

---

## 4. Backend Architecture

### 4.1 Recommended backend technology (Proposed, Pending approval)
**Recommended:** **Node.js + NestJS (TypeScript)** for the separate backend server.

| Option | Advantages | Disadvantages | MVP fit |
|---|---|---|---|
| NestJS (Node.js, TS) | Strong modular structure, DI, guards/interceptors/pipes, validation, Swagger support, good for RBAC and maintainable teams | Slightly more boilerplate than Express | **Best (Proposed)** |
| Express (Node.js, TS) | Simple, flexible, minimal | Easy to become unstructured; more manual patterns for validation/auth/RBAC | Good alternative |
| Fastify (Node.js, TS) | Fast, lightweight, schema-friendly | Similar structure discipline needed as Express | Good alternative |

**Why NestJS is proposed:** Pick&Pack has multiple roles, business rules, payment callbacks, and audit requirements. NestJS gives a maintainable modular monolith structure without microservice complexity.

### 4.2 Proposed module boundaries (NestJS-style modular monolith)
```text
src/
  main.ts
  app.module.ts
  config/                 # env validation, app config
  common/                 # guards, decorators, filters, interceptors, utils
  modules/
    auth/                 # Better Auth integration, session/user mapping
    users/                # user profiles, roles
    stores/               # store registration, approval, store profile
    categories/           # admin/store category management (scope pending)
    products/             # product CRUD, visibility
    inventory/            # stock updates, availability checks
    carts/                # store-specific cart operations
    pricing/              # subtotal/discount/delivery/final calculations
    orders/               # checkout, order placement, status transitions, history
    payments/             # SSLCommerz/Stripe integration, callbacks/webhooks
    delivery/             # fulfillment/status updates (A/B/C extension point)
    admin/                # monitoring/reporting endpoints
    uploads/              # image upload signatures/metadata
    audit/                # audit logs
```

### 4.3 Module responsibilities
- **auth:** session validation, current-user context, role guards.
- **users:** user records and role/profile data.
- **stores:** store registration form submission, pending approval state, admin review actions, active/inactive controls.
- **categories:** category CRUD/governance (if approved).
- **products:** store-owned product catalog CRUD and customer-visible queries.
- **inventory:** stock adjustments and availability checks; prevents unauthorized cross-store updates.
- **carts:** one active cart per customer per store (proposed), enforces single-store rule.
- **pricing:** computes subtotal/discount/delivery/final payable in BDT; applies BD Friday category discount rules (pending formula).
- **orders:** creates store-specific orders, stores price snapshots, manages status timeline.
- **payments:** creates gateway transaction, verifies webhook/callback signatures, updates payment state idempotently.
- **delivery:** encapsulates fulfillment status updates and future delivery ownership models.
- **admin:** cross-platform monitoring endpoints (read-heavy).
- **uploads:** image validation and storage URL/signature handling.
- **audit:** records critical actions.

### 4.4 Cross-cutting backend organization (Proposed)
- **Validation:** DTO/schema validation at API boundary (e.g., class-validator/Zod; final library pending). Reject invalid/missing fields with structured errors.
- **Error handling:** global exception filter maps domain errors to safe HTTP responses; no internal stack traces to clients.
- **Authentication:** auth guard validates session/token and attaches user context.
- **Authorization:** role guard + resource ownership guard (store ownership / customer ownership).
- **Business logic:** services/use-cases; controllers thin.
- **Data access:** repository/data-access layer (Mongoose models or repository wrappers) to isolate MongoDB queries.
- **Transactions/idempotency:** payment callbacks and order placement use idempotency keys/unique gateway references and MongoDB transactions where applicable.

### 4.5 API style and communication
- **Style:** REST JSON API (Proposed).
- **Base path:** `/api/v1` (Proposed).
- **Auth:** HTTP-only secure cookies (preferred if cross-site setup is safe) or bearer tokens (fallback) — **Pending auth integration decision**.
- **Documentation:** OpenAPI/Swagger generated from backend (Proposed).
- **Versioning:** URL versioning (`/api/v1`) for MVP simplicity.

---

## 5. Authentication and Authorization Design

### 5.1 Authentication approach (Proposed, uses preferred Better Auth)
**Preferred:** Better Auth + TypeScript.

Because client and server are separately deployed, two integration patterns are possible:

| Option | Description | Pros | Cons | Status |
|---|---|---|---|---|
| A. Better Auth on Next.js (same origin as frontend) + backend verifies session via trusted service-to-service call/shared DB strategy | Auth runs in Next.js app; backend validates session | Good fit when auth is tightly coupled to Next.js | Cross-deployment trust complexity; backend must securely verify sessions; risk of blurred client/server boundary | Proposed option |
| B. Better Auth on backend API (dedicated auth endpoints) + Next.js uses cookies/bearer tokens | Backend owns auth and API authorization | Clear separation for separate deployments; backend is single authority for RBAC | Requires careful cross-site cookie/CORS/CSRF setup; Better Auth integration details must be validated | **Recommended (Proposed)** |
| C. Replace Better Auth with alternative | Use another auth solution | May simplify separate deployment | Conflicts with user preference; not allowed without approval | Not recommended |

**Recommendation (Proposed):** Option B, with backend as the auth authority, subject to a technical spike/validation.

### 5.2 Proposed auth flow (separate deployments)
```mermaid
sequenceDiagram
    participant U as User Browser
    participant FE as Next.js (Vercel)
    participant BE as Backend API
    participant DB as MongoDB Atlas

    U->>FE: Open login/register page
    FE->>BE: POST /api/v1/auth/* (credentials)
    BE->>DB: Validate/create user
    BE-->>FE: Set session cookie (HttpOnly, Secure, SameSite=None) or token response
    FE-->>U: Logged-in UI
    U->>FE: Access protected page
    FE->>BE: API request with credentials (cookie) / Authorization header
    BE->>BE: Validate session + role + ownership
    BE-->>FE: Data / 401 / 403
```

### 5.3 Session/token handling across separate deployments (Proposed)
- **Production:** HTTPS only.
- **Cookie mode (preferred if chosen):** `HttpOnly`, `Secure=true`, `SameSite=None`, explicit domain/path, short session lifetime + rotation/refresh as supported.
- **CSRF protection:** required for cookie-based auth on cross-site requests (origin checks + CSRF token/double-submit strategy as supported by chosen auth setup).
- **CORS:** allow only configured frontend origins; `credentials: true` only for trusted origins.
- **Token mode (fallback):** backend-issued access token in Authorization header; store securely (avoid localStorage for sensitive tokens where possible; prefer in-memory + refresh flow) — final choice pending.
- **Trust boundary:** frontend never decides authorization; backend enforces all role/ownership checks.

### 5.4 RBAC model (Proposed)
| Role | Access scope |
|---|---|
| Customer | Own profile, own cart(s), own checkout/orders/payments |
| Store Manager | Own store(s), own store products/inventory/orders/discount settings; no other store data |
| Admin | Platform-wide monitoring and governance actions (store approval, categories if approved) |
| Delivery Operations (Pending, Option B/C only) | Assigned/all delivery orders as defined; no catalog/inventory admin rights |

### 5.5 Store Manager data isolation (critical)
**Rule:** Every store-scoped resource must be authorized by both `role == store_manager` and `resource.storeId` belonging to the authenticated manager.

Enforcement layers:
1. **Route guard:** role must be `store_manager`.
2. **Ownership guard/service check:** resolve manager's store(s) and verify `storeId` in path/body/query/resource.
3. **Data query scoping:** always query by `storeId + resourceId` (never resourceId alone for store-manager actions).
4. **DB indexes:** support `storeId` filters.
5. **Audit log:** record denied/sensitive actions (proposed).
6. **Tests:** authorization tests for cross-store read/write attempts (US-SM-007 acceptance criteria).

### 5.6 Authorization matrix (MVP baseline, Proposed)
| Action | Customer | Store Manager | Admin | Delivery Ops (pending) |
|---|---|---|---|---|
| Register/login | Self | Self | Self (if applicable) | Pending |
| Submit store registration | No | Yes (self) | No | No |
| Approve/reject store | No | No | Yes | No |
| Manage store products/inventory | No | Yes (own store only) | View/monitor (proposed) | No |
| View orders | Own orders | Own store orders | All orders | Assigned/all (B/C pending) |
| Confirm/prepare order | No | Yes (own store) | Optional support action (pending) | No |
| Update delivery status | No | Yes (own store, current assumption) | Monitor only | Yes (B/C pending) |
| Configure Friday discount | No | Yes (own store) | No (unless policy changes) | No |
| Monitor payments/transactions | Own related | Own store related (proposed) | Yes | No |

---

## 6. Database Collections and Schemas

MongoDB Atlas is proposed/approved by user preference. Schemas below are **logical design** (implementation-independent). Field names are illustrative.

### 6.1 `users`
**Purpose:** Authentication identity and role/profile.

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| name | string | Required (min fields pending UQ-007) |
| email | string | Unique, normalized lowercase |
| phone | string | Optional/required pending |
| passwordHash / auth provider fields | string/object | Depends on Better Auth adapter/model; do not store plaintext |
| role | enum | `customer`, `store_manager`, `admin` (delivery_ops pending) |
| status | enum | `active`, `blocked` (proposed) |
| createdAt/updatedAt | datetime | Audit timestamps |

### 6.2 `stores`
**Purpose:** Store profile, onboarding, approval, visibility.

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| ownerUserId | ObjectId (ref users) | Store Manager owner |
| name | string | Required |
| slug | string | Unique (proposed) |
| description | string | Optional |
| phone/email | string | Contact fields (pending exact schema) |
| address | object | address line/city/area/postal etc. (pending) |
| serviceArea | object/string | Nationwide context; store coverage TBD |
| logoImageUrl | string | Optional |
| status | enum | `pending_approval`, `approved`, `rejected`, `inactive` (proposed) |
| isActive | boolean | Optional if status covers; avoid conflicting flags |
| approval | object | `reviewedBy`, `reviewedAt`, `reason` |
| createdAt/updatedAt | datetime | |

### 6.3 `categories`
**Purpose:** Product organization and Friday category discounts.

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| name | string | Unique (global) or per-store (decision pending) |
| slug | string | Unique |
| isActive | boolean | |
| createdBy | ObjectId | Admin (proposed) |
| createdAt/updatedAt | datetime | |

### 6.4 `products`
**Purpose:** Store-owned catalog items.

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| storeId | ObjectId (ref stores) | Ownership key |
| categoryId | ObjectId (ref categories) | Required for category discount |
| name | string | Required |
| description | string | Optional |
| price | decimal/number (BDT minor units recommended) | Store base price |
| unit | string | e.g., kg, pcs (pending) |
| imageUrls | string[] | Optional |
| isActive | boolean | Visible/manageable flag |
| stockQuantity | number | MVP simple stock field (or inventory collection) |
| stockStatus | enum | `in_stock`, `out_of_stock` (derived or stored) |
| createdAt/updatedAt | datetime | |

### 6.5 `carts`
**Purpose:** Active shopping cart per customer and store.

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| customerUserId | ObjectId (ref users) | Owner |
| storeId | ObjectId (ref stores) | One store per cart |
| items | array | `{ productId, nameSnapshot, unitPriceSnapshot, quantity, lineTotal }` (snapshot strategy proposed) |
| subtotal | number | Calculated |
| discountTotal | number | Calculated |
| deliveryCharge | number | Calculated/quoted |
| finalTotal | number | Calculated |
| status | enum | `active`, `checked_out`, `abandoned` (proposed) |
| updatedAt/createdAt | datetime | |

**Rule enforcement:** unique active cart per customer+store; service prevents adding items from different store.

### 6.6 `orders`
**Purpose:** Store-specific placed orders.

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| orderNumber | string | Human-readable unique ID |
| customerUserId | ObjectId | Customer |
| storeId | ObjectId | One store only |
| items | array | Snapshot: productId, name, price, qty, discount, line total |
| pricing | object | `subtotal`, `discountTotal`, `deliveryCharge`, `finalTotal`, `currency='BDT'` |
| discountSnapshot | object | Friday/category discount details applied |
| deliveryAddress | object | Required delivery info (schema pending) |
| paymentMethod | enum | `cod`, `sslcommerz`/`stripe` (depending on choice) |
| paymentStatus | enum | Pending definition (e.g., `pending`, `paid`, `failed`, `cod_pending`) |
| orderStatus | enum | **Pending UQ-002** |
| statusHistory | array | `{ status, at, byUserId, role, note }` |
| placedAt | datetime | |
| createdAt/updatedAt | datetime | |

### 6.7 `payment_transactions`
**Purpose:** Payment attempts/records (especially online gateway).

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| orderId | ObjectId (ref orders) | Linked order |
| storeId | ObjectId | For store reporting/isolation |
| customerUserId | ObjectId | Payer |
| provider | enum | `sslcommerz` or `stripe` (pending) / `cod` record optional |
| method | enum | `cod`, `online` |
| amount | number | BDT amount |
| currency | string | `BDT` |
| status | enum | `initiated`, `pending`, `succeeded`, `failed`, `cancelled`, `unknown` (pending) |
| gatewayTransactionId | string | Provider ref/tran_id/session id |
| gatewaySessionId | string | Optional |
| idempotencyKey | string | Prevent duplicate processing |
| requestPayloadHash / metadata | object | Minimal, non-sensitive |
| verifiedAt | datetime | |
| rawCallback | object | Redacted/minimal provider payload for audit/debug (sensitive handling) |
| createdAt/updatedAt | datetime | |

### 6.8 `discount_rules` (Proposed)
**Purpose:** Store Manager Friday category discount configuration.

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| storeId | ObjectId | Owner store |
| categoryId | ObjectId | Category-level discount |
| dayOfWeek | enum/int | Friday (or rule type) |
| discountType | enum | `percentage`/`fixed` (**Pending B-004/UQ-004**) |
| discountValue | number | |
| timezone | string | `Asia/Dhaka` |
| isActive | boolean | |
| startsAt/endsAt | datetime | Optional future extension |
| createdAt/updatedAt | datetime | |

### 6.9 `audit_logs` (Proposed)
**Purpose:** Trace critical actions.

| Field | Type | Notes |
|---|---|---|
| _id | ObjectId | PK |
| actorUserId | ObjectId | |
| actorRole | string | |
| action | string | e.g., `store.approved`, `order.status_changed` |
| entityType | string | store/order/payment/product |
| entityId | ObjectId/string | |
| storeId | ObjectId | optional scope |
| before/after | object | redacted snapshots/diff |
| metadata | object | IP/userAgent/requestId (careful with privacy) |
| createdAt | datetime | |

### 6.10 Optional/future collections (Not MVP-required)
- `notifications` (persistent in-app notifications) — future if beyond toasts.
- `delivery_assignments` (Option B/C) — pending delivery model.
- `refunds` — not in MVP (and no-refund policy stated).

---

## 7. Collection Relationships

```mermaid
erDiagram
    USERS ||--o{ STORES : owns
    USERS ||--o{ CARTS : has
    USERS ||--o{ ORDERS : places
    STORES ||--o{ PRODUCTS : contains
    CATEGORIES ||--o{ PRODUCTS : classifies
    STORES ||--o{ CARTS : scoped_to
    STORES ||--o{ ORDERS : receives
    ORDERS ||--o{ PAYMENT_TRANSACTIONS : has
    STORES ||--o{ DISCOUNT_RULES : configures
    CATEGORIES ||--o{ DISCOUNT_RULES : discounted_by
    USERS ||--o{ AUDIT_LOGS : performs

    USERS {
      ObjectId _id
      string role
      string email
    }
    STORES {
      ObjectId _id
      ObjectId ownerUserId
      string status
    }
    PRODUCTS {
      ObjectId _id
      ObjectId storeId
      ObjectId categoryId
      number stockQuantity
    }
    CARTS {
      ObjectId _id
      ObjectId customerUserId
      ObjectId storeId
    }
    ORDERS {
      ObjectId _id
      ObjectId customerUserId
      ObjectId storeId
      string orderStatus
      string paymentStatus
    }
    PAYMENT_TRANSACTIONS {
      ObjectId _id
      ObjectId orderId
      ObjectId storeId
      string provider
      string status
    }
    DISCOUNT_RULES {
      ObjectId _id
      ObjectId storeId
      ObjectId categoryId
    }
```

**Reference strategy (Proposed):**
- Use references (`ObjectId`) for core entities (users/stores/products/orders/payments).
- Embed snapshots in orders/carts (item name/price/discount/totals) to preserve historical accuracy.
- Avoid over-normalization; MongoDB documents should support common reads (order detail, store orders).

---

## 8. Indexes and Constraints

| Collection | Index / Constraint | Purpose | Status |
|---|---|---|---|
| users | unique(`email`) | Prevent duplicate accounts | Proposed |
| users | index(`role`, `status`) | Admin user monitoring/filtering | Proposed |
| stores | index(`ownerUserId`) | Store manager lookup | Proposed |
| stores | index(`status`, `isActive`) | Public store listing (approved/active only) | Proposed |
| stores | unique(`slug`) (optional) | Clean URLs | Proposed |
| categories | unique(`name` or `slug`) | Prevent duplicates | Proposed |
| products | index(`storeId`, `isActive`) | Store catalog queries | Proposed |
| products | index(`storeId`, `categoryId`) | Category filtering/discount lookup | Proposed |
| products | text/index(`name`, `description`) (MVP basic) | Product search | Proposed (simple MVP) |
| carts | unique(`customerUserId`, `storeId`, `status=active`) partial/conditional | One active cart per customer per store | Proposed |
| orders | unique(`orderNumber`) | Order lookup | Proposed |
| orders | index(`customerUserId`, `createdAt desc`) | Order history | Proposed |
| orders | index(`storeId`, `createdAt desc`) | Store order queue | Proposed |
| orders | index(`orderStatus`, `paymentStatus`) | Admin monitoring | Proposed |
| payment_transactions | unique(`provider`, `gatewayTransactionId`) sparse | Idempotent callback/webhook processing | Proposed |
| payment_transactions | index(`orderId`) | Order-payment lookup | Proposed |
| payment_transactions | index(`storeId`, `createdAt desc`) | Store/admin reporting | Proposed |
| discount_rules | unique(`storeId`, `categoryId`, `dayOfWeek`, `isActive`) (rule TBD) | Prevent conflicting active rules | Proposed |
| audit_logs | index(`entityType`, `entityId`, `createdAt desc`) | Audit trail lookup | Proposed |

**Data integrity constraints (application-level + DB where possible):**
- `orders.storeId` must match all order items' product store.
- `payment_transactions.amount/currency` must match order final total/currency.
- Status transitions validated by service/state machine.
- Store-manager operations must include ownership filter (`ownerUserId` / `storeId`).

---

## 9. Data Flow Diagrams

### 9.1 Customer registration/login
```mermaid
sequenceDiagram
    participant C as Customer
    participant FE as Next.js
    participant API as Backend API
    participant DB as MongoDB

    C->>FE: Submit registration form
    FE->>API: POST /auth/register
    API->>API: Validate input
    API->>DB: Create user (role=customer)
    DB-->>API: User created
    API-->>FE: Success + session/token
    FE-->>C: In-app toast + redirect
```

### 9.2 Store registration and admin approval
```mermaid
sequenceDiagram
    participant SM as Store Manager
    participant FE as Next.js
    participant API as Backend API
    participant DB as MongoDB
    participant AD as Admin

    SM->>FE: Submit store registration form
    FE->>API: POST /stores/registrations
    API->>API: Validate + role check
    API->>DB: Insert store (status=pending_approval)
    API-->>FE: Pending status
    FE-->>SM: Toast: submitted for approval

    AD->>FE: Open pending stores
    FE->>API: GET /admin/stores?status=pending_approval
    API->>DB: Query stores
    DB-->>API: Results
    API-->>FE: Pending list
    AD->>FE: Approve/Reject
    FE->>API: PATCH /admin/stores/:id/review
    API->>DB: Update status + audit log
    API-->>FE: Updated status
```

### 9.3 Checkout and online payment (generic, gateway pending)
```mermaid
sequenceDiagram
    participant C as Customer
    participant FE as Next.js
    participant API as Backend API
    participant DB as MongoDB
    participant PG as SSLCommerz/Stripe

    C->>FE: Checkout (delivery info + payment method)
    FE->>API: POST /checkout/place-order
    API->>DB: Validate cart/store/products/stock/pricing
    API->>DB: Create order + payment transaction (pending)
    alt COD
      API->>DB: Set payment method COD, order placed state (per approved model)
      API-->>FE: Order success
    else Online payment
      API->>PG: Create payment/session
      PG-->>API: Payment URL/session ID
      API-->>FE: Redirect URL
      FE-->>C: Redirect to gateway
      PG-->>API: Webhook/callback (server-to-server)
      API->>API: Verify signature + idempotency
      API->>DB: Update payment + order status atomically
      API-->>PG: Ack
      C->>FE: Return URL page
      FE->>API: GET /orders/:id/payment-status
      API-->>FE: Confirmed status
    end
```

---

## 10. Core Business Workflows

### 10.1 Customer and Store Manager registration
- User registers with required fields (UQ-007 pending).
- Backend assigns role (`customer` or `store_manager`) via approved registration flow.
- Email/phone verification: **Pending** (not specified).
- Login creates session/token; protected routes require auth.

### 10.2 Store registration and Admin approval
- Store Manager submits dedicated store registration form.
- Backend validates required fields and creates store with `pending_approval`.
- Store is not visible/orderable until approved and active.
- Admin reviews and approves/rejects (reason field proposed).
- Audit log records review action.

### 10.3 Product creation and inventory management
- Store Manager (own approved store only) creates/updates products.
- Product includes category, price, image(s), active flag, stock quantity/status.
- Inventory updates are store-scoped and role-authorized.
- Out-of-stock/unavailable products cannot be ordered (exact enforcement point pending UQ-008).

### 10.4 Cart and checkout
- Customer adds product to cart.
- Backend enforces one-store-per-cart rule: if cart store differs, reject and instruct separate cart/checkout.
- Cart totals are recalculated server-side.
- Checkout collects delivery info and payment method.
- Backend validates: store active/approved, items available, prices/discounts, delivery charge rule (pending), totals.
- Order snapshot stores item and pricing data at checkout time.

### 10.5 Payment success, failure, and cancellation
**COD (Confirmed):** order placed with COD payment method; payment collection is offline (operational).

**Online payment (SSLCommerz or Stripe, Pending choice):**
- Success: gateway confirms via verified webhook/callback -> payment `succeeded` -> order moves to approved placed/confirmed state per final model.
- Failure: verified failure -> payment `failed`; order remains unpaid/failed-payment state per pending policy (UQ-006).
- Cancellation/timeout: gateway cancelled/expired -> payment `cancelled/expired` equivalent; customer sees failure/cancelled result.
- **Important pending policy:** no customer-initiated cancel/refund is stated, but system-initiated failure handling must be defined (UQ-006). Architecture will support explicit failure states without exposing customer refund/cancel actions.

### 10.6 Order confirmation and preparation
- Store Manager sees new store orders.
- Store Manager confirms and prepares order.
- Status changes are validated by transition rules (UQ-002 pending) and logged in `statusHistory`.
- Customer and Admin can view status updates.

### 10.7 Delivery handoff and completion
- **Current assumption (Pending B-001 final):** Store Manager updates delivery status directly.
- **Option A:** same as current.
- **Option B:** delivery-ops role assigned; updates delivery statuses.
- **Option C:** Store Manager marks ready-for-handoff; delivery-ops updates pickup/delivery/completed.
- Final status names/transitions remain pending.

### 10.8 Admin management and reporting
- Admin reviews store registrations.
- Admin monitors stores/customers/products/orders/payment transactions.
- Admin may manage categories (proposed).
- All admin actions are authenticated + RBAC-protected + audited.

---

## 11. Security and Data Integrity

### 11.1 Security controls (Proposed/Confirmed)
- **RBAC (Confirmed requirement):** customer/store_manager/admin roles.
- **Auth required (Confirmed):** all non-public operations protected.
- **Password/security:** use Better Auth secure practices; no plaintext passwords (Proposed/expected).
- **Transport:** HTTPS/TLS everywhere in production.
- **Input validation:** server-side schema validation for all endpoints; client-side for UX.
- **Output safety:** avoid leaking sensitive fields (password hashes, gateway secrets, raw tokens).
- **CORS:** strict allowlist of frontend origins.
- **CSRF/origin checks:** required for cookie-based cross-site auth.
- **Rate limiting:** login, registration, OTP/payment endpoints (Proposed).
- **Audit logs:** store approvals, order status changes, payment status updates (Proposed).
- **Secrets management:** environment variables in Vercel/backend host secret stores; never in source code.

### 11.2 Sensitive data and protection
| Data | Protection |
|---|---|
| Passwords / auth secrets | Handled by auth system; hashed/managed securely; never logged |
| Session tokens/cookies | HttpOnly/Secure cookies or protected token handling; short TTL |
| Payment gateway credentials | Server-only env vars/secret manager; never exposed to frontend |
| Webhook/callback signatures | Verify server-side before state changes |
| Customer PII (address/phone) | Access limited by role/ownership; TLS in transit |
| Order/payment records | Role/ownership scoped access; audit trail |

### 11.3 Payment verification and callback security
- Verify gateway signature/checksum/webhook secret on every callback.
- Use idempotency key + unique gateway transaction reference to ignore duplicates safely.
- Do not trust redirect query params alone for payment success.
- Reconcile by server-to-server verification API when available.
- Log minimal redacted payloads for troubleshooting.

### 11.4 Inventory and concurrency (Proposed)
**Problem:** concurrent checkouts can oversell limited stock.

**Recommended MVP approach (Pending approval UQ-008):**
- Use atomic stock decrement with condition (`stockQuantity >= requestedQty`) during order placement transaction.
- If decrement fails, reject checkout with “out of stock/insufficient stock”.
- Store order item snapshot and inventory movement/audit record.

**Alternatives (Pending):**
- Reserve stock at checkout with expiration (more complex).
- Deduct only after online payment confirmation (risk for COD/long payment windows).

### 11.5 Transaction consistency and failure recovery
- Use MongoDB Atlas transactions for multi-document operations where possible (order + payment record + inventory updates).
- Make payment callback processing idempotent and retry-safe.
- If order creation succeeds but payment initiation fails (online), mark payment/order state explicitly (pending rule).
- If callback arrives before local order state is finalized, persist event and reconcile.
- Background reconciliation job (Proposed, post-MVP/optional) for pending gateway transactions.

---

## 12. Architecture Decisions and Trade-offs

### 12.1 Key decisions

| Decision | Alternatives | Pros / Cons | Recommendation | Status |
|---|---|---|---|---|
| Overall architecture | Modular monolith vs Microservices | Monolith: simpler deploy/debug/transactions; Microservices: scalable but complex for MVP | Modular monolith | Proposed |
| Client/server separation | Separate deployments (required) vs single Next.js fullstack app | Separate: clear boundaries, independent deploy; Single: simpler auth/deploy | Separate deployments (as required) | **Confirmed requirement** |
| Backend framework | NestJS vs Express vs Fastify | NestJS structured; Express simple but manual; Fastify fast but similar manual structure | NestJS (TypeScript) | Proposed (Pending approval) |
| API style | REST vs GraphQL | REST simple and explicit for MVP; GraphQL flexible but extra complexity/caching/auth concerns | REST `/api/v1` | Proposed |
| Auth authority | Better Auth on backend vs on Next.js vs alternative | Backend authority aligns with separate server; Next.js-only simpler in single app but blurs boundary | Better Auth on backend (validate in spike) | Proposed (Pending validation) |
| Session mechanism | HTTP-only cookies vs bearer tokens | Cookies safer from JS access but need CORS/CSRF; tokens simpler cross-origin but storage risk | Cookies for browser sessions if feasible; fallback token | Pending |
| Payment gateway | SSLCommerz vs Stripe | SSLCommerz: local BD fit; Stripe: strong APIs/global but BD/BDT operational fit must be validated | Choose one based on BD/BDT readiness and onboarding | Pending |
| Image storage | S3-compatible (R2/S3/Spaces) vs Cloudinary | S3-compatible cheap/flexible; Cloudinary easy transforms but vendor-specific | S3-compatible + CDN (Proposed) | Pending |
| Inventory consistency | Atomic decrement at order placement vs reservation vs post-payment deduction | Atomic decrement: simpler/safer; reservation: robust but complex; post-payment: oversell risk | Atomic decrement at order placement (MVP) | Proposed (Pending UQ-008) |
| Order pricing | Live recalculation vs snapshot at checkout | Snapshot preserves charged amount; live can drift | Snapshot totals/items at order placement | Proposed |
| Delivery model | A/B/C | A simple; B centralized control; C balanced but complex | Keep abstraction, decide later | Pending (B-001) |

### 12.2 Preferred technology evaluation (user-provided)

| Technology Area | Preferred Choice | Recommendation | Reason | Status |
|---|---|---|---|---|
| Frontend | Next.js | Use Next.js (App Router) for frontend | Mature React framework, Vercel support, good SSR/CSR flexibility, responsive app shell | Approved by user (preference) / Proposed implementation details |
| Language | TypeScript | Use TypeScript across frontend and backend | Shared types/contracts, safer refactoring, fewer runtime bugs | Approved by user (preference) |
| UI | shadcn/ui | Use shadcn/ui with Tailwind-compatible setup | Accessible composable components, fast MVP UI development, responsive patterns | Approved by user (preference) |
| Backend | To be evaluated | Node.js + NestJS (TypeScript) REST API | Modular structure, validation/guards/interceptors fit RBAC and MVP complexity | Proposed (Pending approval) |
| Database | MongoDB | MongoDB Atlas | Flexible document model for catalogs/orders/snapshots; managed hosting; Atlas supports indexes/transactions | Approved by user (preference) |
| Authentication | Better Auth | Better Auth (backend authority) with secure cookie/session strategy | Matches preference; needs cross-domain CORS/CSRF validation for separate deployments | Approved by user (preference) / Integration Pending validation |
| Client Hosting | Vercel | Vercel for Next.js client | Native Next.js hosting, easy env vars, HTTPS, previews | Approved by user (preference) |
| Server Hosting | To be evaluated | Render / Railway / Fly.io (shortlist), choose one | Simple managed Node hosting, HTTPS, env vars, logs; pick by cost/region/team familiarity | Pending approval |
| Deployment | Separate client/server | Separate deployments with documented REST API | Meets stated requirement and clear separation of concerns | Confirmed requirement / Proposed implementation |

**Notes on preferred stack compatibility**
- **Next.js + TypeScript + shadcn/ui:** fully compatible and strong for responsive MVP UI.
- **Next.js client + separate backend:** compatible via REST API; requires strict env-based API base URL and CORS.
- **Better Auth + separate deployments:** feasible in principle but is the main integration risk; requires careful session/cookie/CSRF/origin configuration and a small proof-of-concept before finalizing.
- **MongoDB Atlas + NestJS/Node:** mature ecosystem (Mongoose/official driver).
- **Vercel + separate backend hosting:** common pattern; backend must support HTTPS and stable public URL.

### 12.3 Client/Server deployment architecture (separate)

#### API base URL and environment variables (Proposed)
**Frontend (Vercel)**
- `NEXT_PUBLIC_API_BASE_URL=https://api.pickandpack.example.com/api/v1`
- `NEXT_PUBLIC_APP_URL=https://app.pickandpack.example.com`
- `NEXT_PUBLIC_APP_ENV=production`

**Backend (Server host)**
- `NODE_ENV=production`
- `PORT=...`
- `APP_URL=https://api.pickandpack.example.com`
- `CLIENT_APP_URL=https://app.pickandpack.example.com`
- `CORS_ALLOWED_ORIGINS=https://app.pickandpack.example.com`
- `MONGODB_URI=...` (Atlas)
- `AUTH_SECRET=...`
- `PAYMENT_PROVIDER=sslcommerz|stripe` (pending)
- `SSLCOMMERZ_*` or `STRIPE_*` secrets (pending choice)
- `IMAGE_STORAGE_*` secrets (pending)

#### CORS configuration (Proposed)
- Allow only `CLIENT_APP_URL` origin(s) (no wildcard with credentials).
- Allow methods: `GET,POST,PUT,PATCH,DELETE,OPTIONS`.
- Allow headers: `Content-Type, Authorization, X-CSRF-Token` (as needed).
- `Access-Control-Allow-Credentials: true` only when cookie auth is used.
- Handle preflight `OPTIONS` requests.

#### Auth cookies/tokens across separate deployments (Proposed)
- Preferred: backend-issued HTTP-only session cookies for browser.
- Cross-site cookie requirements: `Secure`, `SameSite=None`, HTTPS, correct domain/path.
- CSRF protection required for state-changing requests.
- If cookies prove too fragile for chosen hosting/domain setup, fallback to bearer token session model (requires approval).

#### Secure client-server communication
- HTTPS only.
- Backend validates auth + RBAC + ownership on every request.
- Request/response schema validation.
- No secrets in `NEXT_PUBLIC_*` vars.
- Rate limit and log security-relevant events.

#### Hosting recommendation (separate)
| Deployment | Preferred/Option | Recommendation | Reason | Status |
|---|---|---|---|---|
| Client | Vercel | Vercel | Best fit for Next.js | Approved by user preference |
| Server | TBD | Render or Railway for MVP (shortlist) | Managed Node deploys, HTTPS, env vars, simple ops | Pending approval |
| Database | MongoDB Atlas | Atlas | Managed MongoDB, backups, TLS, scaling path | Approved by user preference |

#### Deployment/config management (Proposed)
- Separate repos or separate apps/monorepo workspaces (decision pending) with independent CI/CD pipelines.
- Environment-specific configs: dev/staging/prod.
- Secrets stored in platform secret managers (Vercel/host), not committed.
- Database migrations/seed scripts versioned (if used).
- Health check endpoint (`/health`) for backend.

---

## 13. Risks and Unresolved Decisions

### 13.1 Key risks
| Risk | Impact | Mitigation | Status |
|---|---|---|---|
| Better Auth across separate domains/deployments | Auth delays or insecure config | Validate with spike; define cookie/CORS/CSRF or token fallback | Open |
| Delivery ownership undecided (B-001) | Rework in roles/status model | Abstract delivery/status module; keep A/B/C extension points | Open |
| Payment gateway undecided (SSLCommerz vs Stripe) | Integration delays, BDT/onboarding mismatch | Confirm BD/BDT and settlement needs before implementation | Open |
| No-cancel/no-refund vs failed payments/stock issues | Operational/compliance/customer trust risk | Define UQ-006 policy before launch | Open |
| Stock oversell | Order fulfillment failures | Atomic inventory updates + idempotent checkout | Open |
| Missing status/pricing/field rules | Inconsistent implementation/testing | Resolve UQ-002/003/004/007/008 | Open |

### 13.2 Pending decisions (approval checklist)

#### Business decisions (Blocking)
- **B-001:** Delivery ownership model (A/B/C) — *Pending, user will decide later*.
- **B-002:** Order status list + allowed transitions.
- **B-003:** Delivery charge rule and config owner.
- **B-004:** Friday discount type/calculation/rounding/stacking.
- **B-005:** Inventory reserve/deduct timing.
- **B-006:** Online payment flow details (order creation timing, callback/timeout/failure mapping).
- **B-007:** No-cancel/no-refund edge-case handling policy.
- **B-008:** Minimum required fields for registration/store/product/checkout.

#### Business decisions (Can defer)
- **B-009:** Store verification/KYC criteria and rejection reason visibility.
- **B-010:** Notification scope/events (user indicated in-app toast messages; event list still pending).

#### Technology approvals
- **T-001:** Next.js — user indicated yes (implementation details proposed).
- **T-002:** TypeScript — user indicated yes.
- **T-003:** shadcn/ui — user indicated yes.
- **T-004:** MongoDB Atlas — user indicated yes.
- **T-005:** Better Auth — user indicated yes (cross-deployment integration pattern pending validation).
- **T-006:** Vercel client hosting — user indicated yes.
- **T-007:** Separate client/server deployment — stated requirement; implementation details proposed.
- **T-008:** Backend framework — **Pending approval** (recommended: Node.js + NestJS).
- **T-009:** Server hosting — **Pending approval** (shortlist: Render/Railway/Fly.io).
- **T-010:** Online gateway — **Pending approval** (SSLCommerz or Stripe; COD confirmed).
- **T-011:** Image storage — **Pending approval** (recommended S3-compatible + CDN).
- **T-012:** REST API style — **Pending approval** (recommended).

### 13.3 Recommended next decisions (in order)
1. **T-010** Choose online gateway (SSLCommerz or Stripe).
2. **B-001** Finalize delivery ownership model (A/B/C).
3. **B-002** Approve order status model/transitions.
4. **B-006/B-007** Approve payment flow + edge-case policy.
5. **B-003/B-004/B-005/B-008** Finalize pricing, stock timing, and required fields.
6. **T-008/T-009/T-011** Approve backend framework, hosting, image storage.

---

## 14. Appendix: Pending Decision Quick Answers Template

Copy/paste and fill:
```text
B-001 Delivery ownership: A / B / C (handoff point if C) / later
B-002 Order statuses/transitions: (provide list)
B-003 Delivery charge rule: (fixed/per store/distance/threshold/free + who configures)
B-004 Friday discount rule: (percentage/fixed + rounding + stacking)
B-005 Stock timing: reserve at checkout / deduct on order placement / deduct on payment confirmation
B-006 Payment flow: order created before or after online payment confirmation; failure/timeout handling
B-007 No-cancel/no-refund exceptions: (none / system-failed only / define)
B-008 Required fields: (customer/store/product/checkout)
B-009 Store verification: (docs/KYC/reason visibility)
B-010 Notifications: in-app toasts only / + other channels; events list
T-008 Backend: NestJS / Express / other
T-009 Server hosting: Render / Railway / Fly.io / other
T-010 Online gateway: SSLCommerz / Stripe
T-011 Image storage: S3-compatible / Cloudinary / other
T-012 API style: REST / other
``` 

*End of document.*
