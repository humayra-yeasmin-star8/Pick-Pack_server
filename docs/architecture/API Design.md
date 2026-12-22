# Pick&Pack - API Design

## Document Control
- **Document:** Stage 08 - API Design (Draft for Review)
- **Project:** Pick&Pack
- **Date:** 2026-12-17
- **Status:** Draft (Pending approval)
- **Prepared for:** MVP planning and implementation handoff
- **Source of truth (reviewed):**
  - `docs/product/Product Discovery.md`
  - `docs/product/Software Requirements Specification.md`
  - `docs/product/Requirement SRS.md`
  - `docs/architecture/System Architecture and Database Design.md`

## Confirmation / Decision Log (This Stage)
| ID | Decision | Status | Notes |
|---|---|---|---|
| T-010 | Online payment gateway target for MVP API design: **SSLCommerz** (COD also confirmed) | **Confirmed by user** | Stripe is not the MVP target in this spec; can be evaluated post-MVP. |
| D-API-001 | Add a full endpoint permission matrix | **Confirmed by user** | Included in Section 5 and referenced by module specs. |
| B-001 (MVP working decision) | Delivery is a **status option only** for MVP, managed by Store Manager (no separate delivery-ops role/assignment flow now) | **Confirmed by user (working decision)** | Store Manager can update delivery status to `packing`, `delivery_ongoing`, `delivered` (exact enum names Proposed). **Only Store Manager** can update status. Admin can view delivered-order counts per store; data stored in MongoDB. Broader B-002 full order status/transition map remains Pending. |

## Scope and Rules
- Planning and documentation only. No application code or dependency changes.
- No unresolved business rule is invented. Unresolved items are marked **Pending** or **Proposed**.
- API design respects approved domain/module boundaries and MongoDB data model from the architecture doc.
- **Business logic is not placed in route handlers/controllers.** Route handlers are thin (parse/validate request shape, call service/use-case, map response).

---

## 1. API Architecture Overview

### 1.1 Recommended MVP API style
- **Style:** REST over HTTPS, JSON request/response bodies.
- **Architecture:** Modular monolith backend API (Node.js + TypeScript), separate deployment from Next.js frontend.
- **Rationale (MVP):** Simple to operate, matches approved modules, supports RBAC/validation/transaction-like workflows, easy OpenAPI documentation, and avoids microservice overhead.

### 1.2 High-level request flow
```mermaid
flowchart LR
    FE[Next.js Client\nVercel] -->|HTTPS JSON /api/v1| API[Backend API\nNode.js + TypeScript]
    API --> MW[Middleware/Guards\nAuth, RBAC, Validation, Rate Limit]
    MW --> RH[Route Handler/Controller\nTHIN - no business logic]
    RH --> SVC[Service / Use-Case\nBusiness rules]
    SVC --> REPO[Repository / Data Access]
    REPO --> DB[(MongoDB Atlas)]
    SVC --> PAY[SSLCommerz API]
    PAY --> CB[Callback/IPN Endpoints]
    CB --> MW
```

### 1.3 Layer responsibilities (enforces "no business logic in route handlers")
| Layer | Responsibility | Must NOT do |
|---|---|---|
| Route handler/controller | Bind route, parse params/query/body, invoke validation schema, call one use-case/service, return mapped response | Pricing, discount math, stock decisions, payment state transitions, RBAC ownership decisions, DB transaction orchestration |
| Validation schema/middleware | Request shape/type/format validation; reject malformed input | Business authorization or domain decisions |
| Auth middleware/guard | Authenticate session/token; attach actor context (`userId`, `role`, `storeIds`) | Endpoint-specific business logic |
| RBAC/ownership guard/policy | Role check + resource ownership/scope check | Data mutation side effects unrelated to authorization |
| Service/use-case | Business rules, workflow orchestration, idempotency, transaction boundaries, audit events | HTTP framework-specific response formatting |
| Repository/data access | MongoDB queries/updates, indexes usage, pagination queries | Business rule decisions |
| Integration adapter | SSLCommerz/payment provider calls, signature verification helpers, mapping provider payloads | Direct route responses |

### 1.4 Domain modules respected (from Architecture doc)
- `auth-users`
- `stores`
- `categories`
- `products`
- `inventory`
- `cart-pricing-checkout`
- `orders-delivery-status`
- `payments`
- `admin-monitoring`
- `uploads` (proposed)
- `audit` (proposed)

### 1.5 API runtime conventions (Proposed)
- Base URL configured by environment (`API_BASE_URL`), e.g. `https://api.pickandpack.example`.
- All API endpoints are under `/api/v1`.
- JSON only (`Content-Type: application/json; charset=utf-8`) except file uploads (multipart) and provider callbacks where SSLCommerz sends form-encoded payloads.
- UTC timestamps in storage/API (`ISO-8601`); Friday discount evaluation uses Asia/Dhaka business timezone (Pending B-004 rule details).
- IDs are MongoDB ObjectId strings in API paths unless noted.

---

## 2. API Naming and Versioning

### 2.1 Versioning
- **Strategy (Proposed):** URI versioning: `/api/v1/...`
- **Why:** Explicit for separate frontend/backend deployments, easy to route/document/deprecate.
- **Compatibility rule:** Backward-compatible additive changes within v1 (new optional fields/endpoints). Breaking changes require `/api/v2`.
- **OpenAPI:** One OpenAPI document per API version (`openapi/v1.yaml` or generated JSON), published internally for frontend/backend contract use.

### 2.2 Naming conventions
| Convention | Rule | Example |
|---|---|---|
| Resource names | Plural nouns, kebab-case | `/stores`, `/order-items` (if exposed) |
| Path params | `{resourceId}` camelCase | `/stores/{storeId}` |
| Query params | camelCase | `?page=1&pageSize=20&sort=createdAt` |
| JSON fields | camelCase | `finalPayableAmount` |
| Enums | snake_case or lower camel in JSON? | **Proposed:** snake_case values (`pending_approval`, `cash_on_delivery`) for readability; finalize in schema |
| Dates | ISO-8601 string | `"2026-12-17T10:00:00Z"` |
| Money | integer minor units OR decimal string? | **Proposed:** integer `amountMinor` in BDT paisa OR decimal with fixed 2dp string; **Pending final decision** (must be consistent) |
| Booleans | `true/false` | `isActive: true` |

### 2.3 HTTP method semantics
| Method | Use |
|---|---|
| GET | Read/list resource (no side effects) |
| POST | Create resource or execute command/action (checkout, payment init, callback processing) |
| PATCH | Partial update (status change, profile/inventory/product field updates) |
| PUT | Full replacement (rare in MVP; avoid unless needed) |
| DELETE | Remove resource (only where policy allows; no order cancellation endpoint for customers) |

### 2.4 Standard resource/action patterns
- Collection: `GET /api/v1/products`
- Single resource: `GET /api/v1/products/{productId}`
- Sub-resource: `GET /api/v1/stores/{storeId}/products`
- Action endpoint (when needed): `POST /api/v1/orders/{orderId}/confirm` (clear state transition command)
- Webhook/callback endpoints: isolated under `/api/v1/payments/sslcommerz/*`

---

## 3. Endpoint Specification by Module

**Global notes (apply to all endpoints unless stated):**
- **Auth:** Required unless marked Public.
- **Validation:** All inputs validated by schema before service/use-case call.
- **Ownership:** Store Manager access is scoped to own store(s). Customer access is scoped to own resources.
- **No customer cancel/refund endpoints** are exposed (policy stated). Edge-case operational handling is Pending (B-007).
- **Errors:** Standard error format (Section 6).
- **Pagination:** List endpoints use standard pagination (Section 8).

### 3.1 Authentication and Users

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| POST | `/api/v1/auth/register` | Register customer or store manager (role-specific registration entry) | Public | Body: `{ name, email, phone?, password, role }` (`role` limited to `customer` or `store_manager`; admin not self-registerable). Minimum fields Pending (B-008) | `201` user summary + session/token info (per auth mode) | 400 validation, 409 email exists, 429 rate limited |
| POST | `/api/v1/auth/login` | Authenticate user | Public | Body: `{ email, password }` | `200` session/token + user summary | 400 validation, 401 invalid credentials, 403 blocked/inactive, 429 |
| POST | `/api/v1/auth/logout` | End current session | Authenticated | Empty body | `200` success | 401 unauthorized |
| GET | `/api/v1/auth/me` | Get current authenticated user/profile context | Authenticated | None | `200` user profile + roles/store ownership context | 401 |
| POST | `/api/v1/auth/password/forgot` | Start password reset (if supported by Better Auth/MVP decision) | Public (Proposed) | Body: `{ email }` | `202` accepted (generic message) | 400, 429 |
| POST | `/api/v1/auth/password/reset` | Complete password reset | Public (Proposed) | Body: `{ token, newPassword }` | `200` success | 400/401 invalid token, 429 |
| PATCH | `/api/v1/users/me` | Update own profile basic fields | Authenticated (self) | Body: `{ name?, phone? }` | `200` updated profile | 400, 401 |
| GET | `/api/v1/admin/users` | List/search users for admin monitoring | Admin | Query: pagination/filter (`role`, `status`, `q`) | `200` paged users | 401, 403 |
| PATCH | `/api/v1/admin/users/{userId}/status` | Block/unblock user (if supported) | Admin | Body: `{ status }` | `200` updated user summary | 400, 401, 403, 404 |

**Notes:** Exact Better Auth endpoints may be adapter-specific. If Better Auth provides built-in routes, they will be wrapped/mapped behind `/api/v1/auth/*` or documented as equivalent; backend remains authorization authority for business APIs.

### 3.2 Store Registration and Store Management

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| POST | `/api/v1/stores/registrations` | Submit store registration (status `pending_approval`) | Store Manager (authenticated) | Body: store registration fields (`storeName`, `address`, contact, logo/docs refs etc.; exact fields Pending B-008/B-009) | `201` store registration record (`pending_approval`) | 400, 401, 403, 409 duplicate/active registration conflict (rule proposed) |
| GET | `/api/v1/stores/me` | Get current manager's store(s)/registration status | Store Manager | None | `200` store list/record | 401, 403 |
| GET | `/api/v1/stores` | List public active/approved stores for customers | Public / Customer | Query: `q`, `categoryId?`, `page`, `pageSize`, `sort` | `200` paged public store summaries | 400 |
| GET | `/api/v1/stores/{storeId}` | Get public store details (approved/active only) | Public / Customer | Path: `storeId` | `200` store details | 404/not visible |
| PATCH | `/api/v1/stores/{storeId}` | Update own store profile (limited fields) | Store Manager (own store) | Body: editable store profile fields | `200` updated store | 400, 401, 403, 404 |
| GET | `/api/v1/admin/stores/registrations` | List store registrations for review | Admin | Query: `status=pending_approval|approved|rejected|inactive`, pagination | `200` paged registrations | 401, 403 |
| GET | `/api/v1/admin/stores/{storeId}` | View store details/registration for admin | Admin | Path: `storeId` | `200` store details | 401, 403, 404 |
| POST | `/api/v1/admin/stores/{storeId}/approve` | Approve store registration | Admin | Body: `{ note? }` | `200` store with `approved`/active-visible status | 400 invalid state, 401, 403, 404, 409 |
| POST | `/api/v1/admin/stores/{storeId}/reject` | Reject store registration | Admin | Body: `{ reason }` (required proposed) | `200` store with `rejected` status | 400, 401, 403, 404, 409 |
| PATCH | `/api/v1/admin/stores/{storeId}/status` | Activate/deactivate store (governance) | Admin | Body: `{ status }` | `200` updated store | 400, 401, 403, 404 |

**Visibility rule:** Only Admin-approved and active stores/products are visible in public/customer listing endpoints.

### 3.3 Category Management

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| GET | `/api/v1/categories` | List categories (public/customer) | Public | Query: `q?`, `active=true`, pagination/sort | `200` paged categories | 400 |
| POST | `/api/v1/admin/categories` | Create category | Admin | Body: `{ name, description?, isActive? }` | `201` category | 400, 401, 403, 409 duplicate |
| PATCH | `/api/v1/admin/categories/{categoryId}` | Update category | Admin | Body: partial fields | `200` category | 400, 401, 403, 404, 409 |
| PATCH | `/api/v1/admin/categories/{categoryId}/status` | Activate/deactivate category | Admin | Body: `{ isActive }` | `200` category | 400, 401, 403, 404 |

**MVP assumption (Proposed):** Category CRUD is Admin-managed for consistency; Store Manager selects existing categories. If business wants manager-created categories, this becomes a Pending change.

### 3.4 Product and Inventory Management

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| GET | `/api/v1/products` | List/search public products (approved stores only) | Public / Customer | Query: `q?`, `storeId?`, `categoryId?`, `minPrice?`, `maxPrice?`, `inStock?`, `page,pageSize,sort` | `200` paged products | 400 |
| GET | `/api/v1/products/{productId}` | Get public product detail | Public / Customer | Path: `productId` | `200` product detail | 404/not visible |
| GET | `/api/v1/stores/{storeId}/products` | List products for a store (public store view or manager view based on role) | Public for approved stores; Store Manager for own store including inactive | Path + query filters | `200` paged products | 400, 403 (manager accessing other store), 404 |
| POST | `/api/v1/stores/{storeId}/products` | Create product in own store | Store Manager (own store) | Body: `{ name, description?, categoryId, price, stockQuantity, unit?, imageUrl?, isActive? }` (B-008 pending) | `201` product | 400, 401, 403, 404 store/category |
| PATCH | `/api/v1/stores/{storeId}/products/{productId}` | Update own store product | Store Manager (own store) | Body: partial product fields | `200` product | 400, 401, 403, 404 |
| PATCH | `/api/v1/stores/{storeId}/products/{productId}/inventory` | Update stock quantity (manual adjustment/set) | Store Manager (own store) | Body: `{ stockQuantity }` or `{ delta }` (one mode chosen; Proposed: `stockQuantity` absolute set for MVP) | `200` product inventory snapshot | 400, 401, 403, 404, 409 concurrency conflict |
| PATCH | `/api/v1/stores/{storeId}/products/{productId}/status` | Activate/deactivate product | Store Manager (own store) | Body: `{ isActive }` | `200` product | 400, 401, 403, 404 |

**Inventory rule:** Public visibility requires store approved/active and product active; stock may be 0 but product can be shown as out of stock (presentation rule proposed).

### 3.5 Discounts (Friday Category Discount)

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| GET | `/api/v1/stores/{storeId}/discount-rules` | List store discount rules | Store Manager (own store) | Query: `categoryId?`, `active?` | `200` rules | 401, 403, 404 |
| POST | `/api/v1/stores/{storeId}/discount-rules` | Create Friday category discount rule | Store Manager (own store) | Body: `{ categoryId, discountType, discountValue, active, appliesOnFriday=true }` (formula/stacking Pending B-004) | `201` rule | 400, 401, 403, 404, 409 duplicate active rule conflict (proposed) |
| PATCH | `/api/v1/stores/{storeId}/discount-rules/{ruleId}` | Update discount rule | Store Manager (own store) | Body: partial | `200` rule | 400, 401, 403, 404 |
| PATCH | `/api/v1/stores/{storeId}/discount-rules/{ruleId}/status` | Activate/deactivate rule | Store Manager (own store) | Body: `{ active }` | `200` rule | 400, 401, 403, 404 |

**Pricing authority:** Discount calculation is performed server-side in pricing/checkout service only. Client may display estimates but checkout/order totals are server-calculated.

### 3.6 Cart and Checkout

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| GET | `/api/v1/cart` | Get current customer's active cart (single-store cart) | Customer | Query: optional `storeId` (if multi-cart future) | `200` cart with items, pricing summary | 401, 403 |
| POST | `/api/v1/cart/items` | Add product to cart | Customer | Body: `{ productId, quantity }` | `200/201` updated cart | 400, 401, 403, 404 product not found/not visible, 409 different-store cart conflict, 422 out of stock/requested qty invalid |
| PATCH | `/api/v1/cart/items/{productId}` | Update cart item quantity | Customer (own cart) | Body: `{ quantity }` | `200` updated cart | 400, 401, 403, 404, 422 |
| DELETE | `/api/v1/cart/items/{productId}` | Remove cart item | Customer (own cart) | None | `200` updated cart | 401, 403, 404 |
| DELETE | `/api/v1/cart` | Clear active cart | Customer (own cart) | None | `200` empty cart | 401, 403 |
| POST | `/api/v1/checkout/preview` | Validate cart + calculate totals before order placement | Customer | Body: `{ deliveryAddress, deliveryZoneId?, paymentMethod }` (address fields Pending B-008, delivery charge rule Pending B-003) | `200` checkout preview (`subtotal`, `discountTotal`, `deliveryCharge`, `finalPayableAmount`, line pricing, storeId) | 400, 401, 403, 409 cart store conflict/invalid cart, 422 stock/price/store availability issues |
| POST | `/api/v1/checkout/place-order` | Place order for current store cart (COD or online payment initiation) | Customer | Body: `{ deliveryAddress, paymentMethod: 'cod'|'sslcommerz', customerNote?, idempotencyKey? }` | `201` order summary; for SSLCommerz includes `paymentSession`/redirect info | 400, 401, 403, 409/422 invalid cart/stock/store unavailable, 502 payment gateway init failure |

**Cart rule (confirmed):** One store per cart/order. If item is from another store, API returns `409 CART_STORE_CONFLICT` with clear message; client must start/clear separate store cart.

### 3.7 Orders and Order Status

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| POST | `/api/v1/orders` | (Optional alias) Place order; canonical is `/checkout/place-order` | Customer | Same as checkout place-order | `201` order | Same as checkout |
| GET | `/api/v1/orders` | List orders for current customer | Customer | Query: pagination, `status?`, `from?`, `to?`, `sort` | `200` paged orders | 401, 403 |
| GET | `/api/v1/orders/{orderId}` | Get order detail | Customer (own order), Store Manager (own store order), Admin | Path | `200` order detail + status timeline | 401, 403, 404 |
| GET | `/api/v1/stores/{storeId}/orders` | List orders for a store | Store Manager (own store), Admin | Query: pagination, `status?`, `paymentStatus?`, `from?`, `to?` | `200` paged orders | 401, 403, 404 |
| POST | `/api/v1/stores/{storeId}/orders/{orderId}/confirm` | Confirm order (store acceptance) | Store Manager (own store) | Body: `{ note? }` | `200` updated order | 400 invalid transition, 401, 403, 404, 409 |
| POST | `/api/v1/stores/{storeId}/orders/{orderId}/prepare` | Mark order prepared/ready | Store Manager (own store) | Body: `{ note? }` | `200` updated order | 400/409 invalid transition, 401, 403, 404 |
| POST | `/api/v1/stores/{storeId}/orders/{orderId}/delivery-status` | Update delivery status (Store Manager-managed for now) | **Store Manager (own store) only** | Body: `{ deliveryStatus, note? }` (`packing` \| `delivery_ongoing` \| `delivered`) | `200` updated order + status history | 400 invalid status/transition, 401, 403, 404, 409 |
| GET | `/api/v1/admin/orders` | Platform-wide order monitoring | Admin | Query: filters (`storeId`, `status`, `paymentStatus`, date range), pagination | `200` paged orders | 401, 403 |
| POST | `/api/v1/admin/orders/{orderId}/flags` | Add internal admin note/flag (no customer cancel/refund) | Admin | Body: `{ type, note }` | `201` flag/note | 400, 401, 403, 404 |

**Order status contract (Pending B-002):** The full order status list and transitions are not finalized. **MVP delivery-status update is confirmed as Store Manager-only** with allowed values `packing`, `delivery_ongoing`, `delivered` (working decision). Server validates transitions against the approved status map once B-002 is finalized.

### 3.8 Payments and Transactions (COD + SSLCommerz)

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| POST | `/api/v1/payments/sslcommerz/initiate` | Create SSLCommerz payment session for an order | Customer (own order) or internal checkout service call | Body: `{ orderId }` | `200` `{ gateway: "sslcommerz", transactionId, sessionKey?, redirectUrl, status }` | 400, 401, 403, 404, 409 invalid order/payment state, 502 gateway error |
| POST | `/api/v1/payments/sslcommerz/ipn` | SSLCommerz server-to-server IPN (Instant Payment Notification) | **SSLCommerz system (signature-verified)**; no user session | Form-encoded/body per SSLCommerz payload (`tran_id`, `val_id`, `status`, etc.) | `200` ACK (idempotent) | 400 invalid payload, 401/403 signature/validation fail, 409 duplicate already processed (handled idempotently), 500 retryable internal error |
| POST | `/api/v1/payments/sslcommerz/success` | Browser redirect callback after successful payment | Public callback endpoint (signature/validation required) | SSLCommerz callback payload (form/query) | `302` redirect to frontend result page OR `200` HTML/JSON (Proposed: 302) | 400 invalid payload, 401/403 validation fail |
| POST | `/api/v1/payments/sslcommerz/fail` | Browser redirect callback after failed payment | Public callback endpoint (validation required) | SSLCommerz callback payload | `302` redirect to frontend failure page | 400, 401/403 |
| POST | `/api/v1/payments/sslcommerz/cancel` | Browser redirect callback after cancelled payment | Public callback endpoint (validation required) | SSLCommerz callback payload | `302` redirect to frontend cancelled page | 400, 401/403 |
| GET | `/api/v1/orders/{orderId}/payment` | Get payment/transaction summary for an order | Customer (own order), Store Manager (own store order), Admin | Path | `200` payment summary | 401, 403, 404 |
| GET | `/api/v1/admin/payments/transactions` | List/search payment transactions | Admin | Query: `storeId?`, `orderId?`, `status?`, `gateway?`, date range, pagination | `200` paged transactions | 401, 403 |
| GET | `/api/v1/stores/{storeId}/payments/transactions` | List store-related transactions | Store Manager (own store) | Query filters + pagination | `200` paged transactions | 401, 403, 404 |
| POST | `/api/v1/payments/{transactionId}/reconcile` | Admin/manual reconciliation action (support tool) | Admin | Body: `{ action, note? }` | `200` reconciliation result | 400, 401, 403, 404, 409 |

**SSLCommerz integration rules (Proposed, must be verified against SSLCommerz merchant API during implementation):**
- Backend creates payment session via SSLCommerz server-side API; never expose store password/secret to client.
- `tran_id` is system-generated unique transaction/order reference (idempotency key).
- IPN is the authoritative server-to-server payment status update source; browser success/fail/cancel callbacks are UX redirects and must not be the sole source of truth.
- Before marking paid, backend validates transaction with SSLCommerz validation API using `val_id` and verifies amount/currency (`BDT`)/tran_id/order mapping.
- All callback/IPN handlers are idempotent and safe to retry.

### 3.9 Delivery Operations (MVP working decision)

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| GET | `/api/v1/stores/{storeId}/deliveries` | List delivery-status view for store orders | Store Manager (own store) | Query: `deliveryStatus?`, `from?`, `to?`, pagination | `200` paged delivery/order summaries | 401, 403, 404 |
| POST | `/api/v1/stores/{storeId}/orders/{orderId}/delivery-status` | Update delivery status (MVP status option only) | **Store Manager (own store) only** | Body: `{ deliveryStatus, note? }` where `deliveryStatus` is one of `packing`, `delivery_ongoing`, `delivered` (Proposed enum names) | `200` updated order + status history | 400 invalid status/transition, 401, 403, 404, 409 |
| GET | `/api/v1/admin/stores/{storeId}/delivery-summary` | View delivered-order counts/summary for an individual store | Admin | Query: `from?`, `to?` | `200` `{ storeId, deliveredCount, ongoingCount, packingCount, lastDeliveredAt? }` (fields Proposed) | 401, 403, 404 |
| GET | `/api/v1/admin/delivery-summary` | View delivered-order counts across stores (admin monitoring) | Admin | Query: `storeId?`, `from?`, `to?`, pagination/sort | `200` paged per-store delivery summaries | 401, 403 |

**MVP working decision (user-confirmed):** Delivery is only a **status option**. No separate delivery-ops role, no rider assignment, no handoff workflow for now.
- Allowed delivery statuses (MVP): **`packing`**, **`delivery_ongoing`**, **`delivered`**.
- **Only Store Manager** can update delivery status, and only for their own store's orders.
- Admin can view how many orders have been delivered per store (and across stores).
- Delivery status updates and delivered-order summary data are stored in MongoDB (order status/history and queryable order records; optional materialized summary projection Proposed).

### 3.10 Admin Dashboard and Reports

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| GET | `/api/v1/admin/dashboard/summary` | Admin summary metrics (stores/orders/payments/deliveries) | Admin | Query: `from?`, `to?` | `200` aggregate summary (includes delivered counts) | 401, 403 |
| GET | `/api/v1/admin/stores` | Monitor stores | Admin | Query: status/filter/pagination | `200` paged stores | 401, 403 |
| GET | `/api/v1/admin/orders` | Monitor orders | Admin | Query filters/pagination | `200` paged orders | 401, 403 |
| GET | `/api/v1/admin/payments/transactions` | Monitor payment transactions | Admin | Query filters/pagination | `200` paged transactions | 401, 403 |
| GET | `/api/v1/admin/stores/{storeId}/delivery-summary` | View delivered-order counts/summary for an individual store | Admin | Query: `from?`, `to?` | `200` per-store delivery summary (stored/derived from MongoDB) | 401, 403, 404 |
| GET | `/api/v1/admin/delivery-summary` | View delivered-order counts across stores | Admin | Query: `storeId?`, `from?`, `to?`, pagination/sort | `200` paged per-store delivery summaries | 401, 403 |
| GET | `/api/v1/admin/audit-logs` | View audit logs (sensitive/admin actions) | Admin | Query filters/pagination | `200` paged audit logs | 401, 403 |

### 3.11 Uploads (Proposed)

| Method | Path | Purpose | Role/Permission | Request | Response | Key errors |
|---|---|---|---|---|---|---|
| POST | `/api/v1/uploads/images` | Upload product/store image (server-mediated) | Store Manager/Admin (role depends on target) | Multipart: `file`, `purpose=store_logo|product_image` | `201` `{ fileId, url }` | 400 invalid type/size, 401, 403, 413 too large |
| POST | `/api/v1/uploads/signature` | Get presigned/direct upload signature (if external storage used) | Store Manager/Admin | Body: `{ purpose, fileName, contentType, size }` | `200` signed upload payload | 400, 401, 403 |

**Pending (T-011):** Image storage provider. Upload endpoint shape may change (server upload vs presigned URL).

---

## 4. Request and Response Formats

### 4.1 Request conventions
- JSON body for normal API requests.
- Query params for filtering/pagination/sorting on list endpoints.
- Path params for resource identity.
- `Idempotency-Key` header **recommended** for `POST /checkout/place-order` and payment initiation to protect against duplicate submissions/timeouts (Proposed).
- SSLCommerz callback/IPN endpoints accept provider payload format (often `application/x-www-form-urlencoded`); backend must parse both form and JSON safely as needed.

### 4.2 Standard success response envelope (Proposed)
```json
{
  "success": true,
  "data": { },
  "meta": {
    "requestId": "req_01J...",
    "timestamp": "2026-12-17T10:00:00Z"
  }
}
```

### 4.3 Paginated list response
```json
{
  "success": true,
  "data": [ ],
  "meta": {
    "requestId": "req_01J...",
    "timestamp": "2026-12-17T10:00:00Z",
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "totalItems": 134,
      "totalPages": 7,
      "hasNextPage": true,
      "hasPrevPage": false
    },
    "sort": { "by": "createdAt", "order": "desc" }
  }
}
```

### 4.4 Resource example (order summary)
```json
{
  "success": true,
  "data": {
    "orderId": "665f...",
    "storeId": "664a...",
    "customerId": "663b...",
    "status": "pending_confirmation",
    "paymentMethod": "sslcommerz",
    "paymentStatus": "pending",
    "currency": "BDT",
    "subtotalAmount": 1200.00,
    "discountAmount": 120.00,
    "deliveryChargeAmount": 60.00,
    "finalPayableAmount": 1140.00,
    "createdAt": "2026-12-17T10:00:00Z"
  },
  "meta": { "requestId": "req_01J...", "timestamp": "2026-12-17T10:00:00Z" }
}
```

**Note:** Amount representation is Proposed (decimal fixed-2 or minor units). Final choice is Pending but must be consistent across cart, checkout, order, and payment records.

### 4.5 Error response format (standard)
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      { "field": "email", "message": "Email is required." }
    ],
    "requestId": "req_01J...",
    "timestamp": "2026-12-17T10:00:00Z"
  }
}
```

### 4.6 Common error codes (Proposed)
| HTTP | Code | Meaning |
|---:|---|---|
| 400 | `VALIDATION_ERROR` | Malformed or invalid request fields |
| 401 | `UNAUTHORIZED` | Missing/invalid/expired auth |
| 403 | `FORBIDDEN` | Authenticated but not allowed (role/ownership) |
| 404 | `NOT_FOUND` | Resource not found or not visible |
| 409 | `CONFLICT` | State conflict (duplicate, invalid transition, cart store conflict, idempotency conflict) |
| 422 | `BUSINESS_RULE_VIOLATION` | Valid request but domain rule blocks action (e.g., stock unavailable) |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
| 502 | `UPSTREAM_GATEWAY_ERROR` | SSLCommerz or external dependency failure |
| 503 | `SERVICE_UNAVAILABLE` | Temporary outage/maintenance |

---

## 5. Authentication and Authorization

### 5.1 Authentication (Better Auth, separate deployments)
- **Approved preference:** Better Auth.
- **Proposed integration:** Better Auth used in backend auth module (or equivalent secure adapter) with backend as the authorization authority for all business endpoints.
- **Cross-deployment:** Frontend (Vercel) calls backend API over HTTPS with credentials configured for trusted origins only.
- **Session/token mode (Pending T-005 integration detail):**
  - Option A (Proposed): Secure HttpOnly cookies (`Secure`, `SameSite=None`, HTTPS) + CSRF protection.
  - Option B: Bearer access token + refresh flow (if Better Auth/configuration favors this).
- **Rule:** Backend validates identity on every protected request; frontend role checks are UX only.

### 5.2 RBAC and ownership enforcement
- RBAC is mandatory (Confirmed). Roles: `customer`, `store_manager`, `admin` (MVP). `delivery_ops` is **Pending** for B-001 Option B/C.
- Store Manager can access **only their own store data** (Confirmed).
- Customer can access **only their own cart/orders/payments/profile**.
- Ownership checks happen in service/policy layer using authenticated actor context and resource `storeId`/`customerId` (not by trusting client IDs).
- For store-scoped routes, backend verifies `storeId` belongs to authenticated Store Manager before read/write.

### 5.3 Full Endpoint Permission Matrix
Legend: YES = allowed, NO = denied, COND = conditional/limited (role + ownership/scope rules apply).

| Method | Endpoint | Public | Customer | Store Manager | Admin | Ownership / Conditions |
|---|---|:---:|:---:|:---:|:---:|---|
| POST | /api/v1/auth/register | YES | YES (self) | YES (self) | NO | Public registration for customer/store_manager only; no admin self-register |
| POST | /api/v1/auth/login | YES | YES | YES | YES | Authenticates own account |
| POST | /api/v1/auth/logout | NO | YES | YES | YES | Own session only |
| GET | /api/v1/auth/me | NO | YES | YES | YES | Own profile only |
| POST | /api/v1/auth/password/forgot | YES | YES | YES | YES | Generic response (anti-enumeration) |
| POST | /api/v1/auth/password/reset | YES | YES | YES | YES | Valid reset token only |
| PATCH | /api/v1/users/me | NO | YES | YES | YES | Own profile only |
| GET | /api/v1/admin/users | NO | NO | NO | YES | Admin monitoring only |
| PATCH | /api/v1/admin/users/{userId}/status | NO | NO | NO | YES | Admin governance action; audited |
| POST | /api/v1/stores/registrations | NO | NO | YES | NO | Store Manager creates own registration; status forced to pending_approval |
| GET | /api/v1/stores/me | NO | NO | YES | NO | Own store(s) only |
| GET | /api/v1/stores | YES | YES | YES | YES | Public sees approved/active stores only; admin may use admin endpoint for full view |
| GET | /api/v1/stores/{storeId} | YES | YES | COND | YES | Public/customer: approved/active only; Store Manager: own store even if pending (Proposed) |
| PATCH | /api/v1/stores/{storeId} | NO | NO | COND | NO | Own store only; limited fields; cannot self-approve |
| GET | /api/v1/admin/stores/registrations | NO | NO | NO | YES | Admin review queue |
| GET | /api/v1/admin/stores/{storeId} | NO | NO | NO | YES | Admin full store view |
| POST | /api/v1/admin/stores/{storeId}/approve | NO | NO | NO | YES | Admin only; audited; valid state transition required |
| POST | /api/v1/admin/stores/{storeId}/reject | NO | NO | NO | YES | Admin only; reason required (Proposed) |
| PATCH | /api/v1/admin/stores/{storeId}/status | NO | NO | NO | YES | Admin governance action |
| GET | /api/v1/categories | YES | YES | YES | YES | Public active categories |
| POST | /api/v1/admin/categories | NO | NO | NO | YES | Admin only |
| PATCH | /api/v1/admin/categories/{categoryId} | NO | NO | NO | YES | Admin only |
| PATCH | /api/v1/admin/categories/{categoryId}/status | NO | NO | NO | YES | Admin only |
| GET | /api/v1/products | YES | YES | YES | YES | Public sees visible products from approved/active stores only |
| GET | /api/v1/products/{productId} | YES | YES | COND | YES | Public visibility rules apply; manager can view own store product |
| GET | /api/v1/stores/{storeId}/products | YES | YES | COND | YES | Public: approved/active store only; manager: own store only |
| POST | /api/v1/stores/{storeId}/products | NO | NO | COND | NO | Own store only; store must be approved before selling (Proposed enforcement) |
| PATCH | /api/v1/stores/{storeId}/products/{productId} | NO | NO | COND | NO | Own store + own product only |
| PATCH | /api/v1/stores/{storeId}/products/{productId}/inventory | NO | NO | COND | NO | Own store + own product only; server validates stock |
| PATCH | /api/v1/stores/{storeId}/products/{productId}/status | NO | NO | COND | NO | Own store + own product only |
| GET | /api/v1/stores/{storeId}/discount-rules | NO | NO | COND | YES (read optional) | Manager own store; admin read for support/monitoring (Proposed) |
| POST | /api/v1/stores/{storeId}/discount-rules | NO | NO | COND | NO | Own store only; Friday/category rule constraints validated |
| PATCH | /api/v1/stores/{storeId}/discount-rules/{ruleId} | NO | NO | COND | NO | Own store only |
| PATCH | /api/v1/stores/{storeId}/discount-rules/{ruleId}/status | NO | NO | COND | NO | Own store only |
| GET | /api/v1/cart | NO | YES | NO | NO | Own cart only |
| POST | /api/v1/cart/items | NO | YES | NO | NO | Own cart only; one-store cart rule enforced |
| PATCH | /api/v1/cart/items/{productId} | NO | YES | NO | NO | Own cart only |
| DELETE | /api/v1/cart/items/{productId} | NO | YES | NO | NO | Own cart only |
| DELETE | /api/v1/cart | NO | YES | NO | NO | Own cart only |
| POST | /api/v1/checkout/preview | NO | YES | NO | NO | Own cart only; server recalculates totals |
| POST | /api/v1/checkout/place-order | NO | YES | NO | NO | Own cart only; idempotency recommended |
| POST | /api/v1/orders | NO | YES | NO | NO | Alias to place-order (if enabled) |
| GET | /api/v1/orders | NO | YES | NO | NO | Customer sees own orders only |
| GET | /api/v1/orders/{orderId} | NO | COND | COND | YES | Customer own order; Store Manager own-store order; Admin all |
| GET | /api/v1/stores/{storeId}/orders | NO | NO | COND | YES | Manager own store only |
| POST | /api/v1/stores/{storeId}/orders/{orderId}/confirm | NO | NO | COND | NO | Own store order only; valid transition required |
| POST | /api/v1/stores/{storeId}/orders/{orderId}/prepare | NO | NO | COND | NO | Own store order only; valid transition required |
| POST | /api/v1/stores/{storeId}/orders/{orderId}/delivery-status | NO | NO | COND | NO | **Store Manager own store only**; MVP statuses: packing, delivery_ongoing, delivered; no other role can update |
| GET | /api/v1/stores/{storeId}/deliveries | NO | NO | COND | YES | Manager own store; Admin read-only monitoring |
| GET | /api/v1/admin/stores/{storeId}/delivery-summary | NO | NO | NO | YES | Admin monitoring; per-store delivered counts/summary (MongoDB-backed) |
| GET | /api/v1/admin/delivery-summary | NO | NO | NO | YES | Admin monitoring across stores |
| GET | /api/v1/admin/orders | NO | NO | NO | YES | Admin monitoring only |
| POST | /api/v1/admin/orders/{orderId}/flags | NO | NO | NO | YES | Internal admin note/flag; no customer-facing cancel/refund |
| POST | /api/v1/payments/sslcommerz/initiate | NO | COND | NO | YES (support, proposed) | Customer can initiate only for own order; server validates order/payment state |
| POST | /api/v1/payments/sslcommerz/ipn | COND | NO | NO | NO | **Gateway callback only**; SSLCommerz request must pass signature/validation checks; idempotent |
| POST | /api/v1/payments/sslcommerz/success | COND | NO | NO | NO | Browser callback; validate payload and redirect; not sole payment truth |
| POST | /api/v1/payments/sslcommerz/fail | COND | NO | NO | NO | Browser callback; validate payload and redirect |
| POST | /api/v1/payments/sslcommerz/cancel | COND | NO | NO | NO | Browser callback; validate payload and redirect |
| GET | /api/v1/orders/{orderId}/payment | NO | COND | COND | YES | Customer own order; Store Manager own store order; Admin all |
| GET | /api/v1/admin/payments/transactions | NO | NO | NO | YES | Admin monitoring |
| GET | /api/v1/stores/{storeId}/payments/transactions | NO | NO | COND | YES | Manager own store only |
| POST | /api/v1/payments/{transactionId}/reconcile | NO | NO | NO | YES | Admin-only support action; audited |
| GET | /api/v1/admin/dashboard/summary | NO | NO | NO | YES | Admin only (includes delivery counts) |
| GET | /api/v1/admin/stores | NO | NO | NO | YES | Admin only |
| GET | /api/v1/admin/audit-logs | NO | NO | NO | YES | Admin only |
| POST | /api/v1/uploads/images | NO | NO | COND | YES | Manager can upload only for own store/product contexts |
| POST | /api/v1/uploads/signature | NO | NO | COND | YES | Signed upload scoped to allowed purpose/resource |

### 5.4 Authorization enforcement rules
- Deny by default.
- Role check first, ownership check second, business state check third.
- Never accept `customerId`, `storeId`, or `role` from client as authorization source (client IDs may be used as resource selectors but must be verified against actor context).
- Store Manager order/product/payment queries must include server-side store ownership filter.
- Customer order/payment queries must include `customerId = currentUser.id`.
- Admin actions (store approval/rejection, reconciliation, status overrides if any) must be audit logged.

---

## 6. Validation and Error Handling

### 6.1 Validation strategy
- **Schema validation at edge:** Use request schemas (e.g., Zod/Joi/class-validator style; library choice Pending T-008) in middleware/controller boundary before service call.
- **Business validation in service/use-case:** Stock availability, store approval status, cart-store consistency, discount applicability, order transition validity, payment state validity.
- **Database constraints/indexes:** Unique email, unique store constraints as designed, transaction references unique, idempotency keys unique (proposed).

### 6.2 Validation rules (MVP baseline)
| Area | Validation (Proposed baseline) | Pending |
|---|---|---|
| Auth/register | Email format, password policy, role enum | B-008 exact required fields/password policy |
| Store registration | Required store fields, status starts pending_approval | B-008/B-009 |
| Product | Name/categoryId/price/stock required, price >= 0, stock integer >= 0 | B-008 |
| Cart | Quantity integer > 0, product visible/active, one-store rule | B-005 reserve timing |
| Checkout | Delivery address required, payment method enum, totals recalculated server-side | B-003 delivery charge, B-008 address fields |
| Order status | Transition allowed by state machine | B-002 status map |
| Payment | Amount/currency/tran_id/order mapping match SSLCommerz validation | B-006 flow details |
| Upload | MIME type/size limit, purpose enum | T-011 provider limits |

### 6.3 Centralized error handling
- Single global error middleware/handler maps known domain/integration errors to standard error responses.
- Unknown errors return `500 INTERNAL_ERROR` without leaking internals.
- Include `requestId` in logs and responses for support tracing.
- Validation errors return field-level details; do not expose stack traces.

### 6.4 Error mapping examples
| Scenario | HTTP | Code |
|---|---:|---|
| Missing token/expired session | 401 | `UNAUTHORIZED` |
| Customer accessing another customer's order | 403 | `FORBIDDEN` |
| Store Manager accessing another store's order | 403 | `FORBIDDEN` |
| Product not found or not publicly visible | 404 | `NOT_FOUND` |
| Add product from different store to cart | 409 | `CART_STORE_CONFLICT` |
| Invalid order status transition | 409 | `ORDER_STATUS_CONFLICT` |
| Out of stock at checkout | 422 | `INSUFFICIENT_STOCK` |
| SSLCommerz init/validation upstream failure | 502 | `UPSTREAM_GATEWAY_ERROR` |
| Duplicate IPN/callback already processed | 200 | idempotent success response (no duplicate side effect) |

---

## 7. Business Workflow API Sequences

### 7.1 Store registration and approval
```mermaid
sequenceDiagram
    participant SM as Store Manager
    participant FE as Frontend
    participant API as Backend API
    participant DB as MongoDB
    participant AD as Admin

    SM->>FE: Submit store registration form
    FE->>API: POST /api/v1/stores/registrations
    API->>API: Auth + RBAC + schema validation
    API->>DB: Create store (status=pending_approval)
    API-->>FE: 201 Pending Approval
    AD->>FE: Open review queue
    FE->>API: GET /api/v1/admin/stores/registrations?status=pending_approval
    API-->>FE: 200 list
    AD->>FE: Approve/Reject
    FE->>API: POST /api/v1/admin/stores/{storeId}/approve|reject
    API->>API: Admin RBAC + state validation + audit log
    API->>DB: Update store status
    API-->>FE: 200 updated store
```

### 7.2 Product creation and inventory update
```mermaid
sequenceDiagram
    participant SM as Store Manager
    participant FE as Frontend
    participant API as Backend API
    participant DB as MongoDB

    SM->>FE: Create/edit product
    FE->>API: POST/PATCH /api/v1/stores/{storeId}/products...
    API->>API: Auth + RBAC + store ownership + validation
    API->>DB: Insert/update product (storeId scoped)
    API-->>FE: 200/201 product
    SM->>FE: Update stock
    FE->>API: PATCH /api/v1/stores/{storeId}/products/{productId}/inventory
    API->>API: Validate stock + ownership
    API->>DB: Update stockQuantity (atomic update)
    API-->>FE: 200 inventory snapshot
```

### 7.3 Cart and checkout (server-priced)
```mermaid
sequenceDiagram
    participant C as Customer
    participant FE as Frontend
    participant API as Backend API
    participant DB as MongoDB

    C->>FE: Add item to cart
    FE->>API: POST /api/v1/cart/items
    API->>API: Auth(customer) + validate product visibility
    API->>DB: Read/create cart
    API->>API: Enforce one-store cart rule
    API->>DB: Upsert cart item
    API-->>FE: 200 cart
    C->>FE: Checkout preview
    FE->>API: POST /api/v1/checkout/preview
    API->>API: Validate cart + recalculate subtotal/discount/delivery (server-side)
    API-->>FE: 200 preview totals
```

### 7.4 Payment success, failure, and cancellation (SSLCommerz)
```mermaid
sequenceDiagram
    participant C as Customer
    participant FE as Frontend
    participant API as Backend API
    participant SSLC as SSLCommerz
    participant DB as MongoDB

    C->>FE: Place order (paymentMethod=sslcommerz)
    FE->>API: POST /api/v1/checkout/place-order
    API->>DB: Create order + payment transaction (pending/gateway_pending) (Pending B-006 exact state)
    API->>SSLC: Initiate payment session (server-side)
    SSLC-->>API: Session/redirect URL
    API-->>FE: 201 order + redirectUrl
    FE-->>C: Redirect to SSLCommerz
    SSLC-->>API: POST /api/v1/payments/sslcommerz/ipn (server-to-server)
    API->>API: Verify signature/validate with SSLCommerz API + amount/currency/tran_id
    API->>DB: Idempotent transaction/order update (paid/failed/cancelled mapping)
    API-->>SSLC: 200 ACK
    SSLC-->>FE: Browser POST/redirect to success/fail/cancel callback
    FE->>API: POST /api/v1/payments/sslcommerz/success|fail|cancel
    API->>API: Validate + idempotent reconcile
    API-->>FE: 302 redirect to frontend result page
```

**Important:** IPN is authoritative. Browser callback only improves UX and triggers safe reconciliation/redirect.

### 7.5 Order confirmation and preparation
```mermaid
sequenceDiagram
    participant SM as Store Manager
    participant FE as Frontend
    participant API as Backend API
    participant DB as MongoDB

    SM->>FE: Confirm order
    FE->>API: POST /api/v1/stores/{storeId}/orders/{orderId}/confirm
    API->>API: Auth + store ownership + transition validation (B-002)
    API->>DB: Update order status + status history + audit
    API-->>FE: 200 updated order
    SM->>FE: Mark prepared
    FE->>API: POST /api/v1/stores/{storeId}/orders/{orderId}/prepare
    API->>DB: Update status/history
    API-->>FE: 200 updated order
```

### 7.6 Delivery status update and admin delivered-count visibility (MVP working decision)
```mermaid
sequenceDiagram
    participant SM as Store Manager
    participant FE as Frontend
    participant API as Backend API
    participant DB as MongoDB
    participant AD as Admin

    SM->>FE: Update delivery status (packing / delivery_ongoing / delivered)
    FE->>API: POST /api/v1/stores/{storeId}/orders/{orderId}/delivery-status
    API->>API: Auth + role=store_manager + store ownership + status validation
    API->>DB: Update order.deliveryStatus + append status history (MongoDB)
    API-->>FE: 200 updated order timeline

    AD->>FE: Open store delivery summary
    FE->>API: GET /api/v1/admin/stores/{storeId}/delivery-summary
    API->>API: Auth + role=admin
    API->>DB: Aggregate/count delivered orders for store (MongoDB)
    API-->>FE: 200 deliveredCount / summary
```

**MVP rule (confirmed):** Delivery is status-only. Only Store Manager can update status (`packing`, `delivery_ongoing`, `delivered`). Admin can view delivered-order counts per store; data is stored in MongoDB.

---

## 8. Pagination, Filtering, and Sorting

### 8.1 Pagination (standard)
- Query params:
  - `page` (default `1`, min `1`)
  - `pageSize` (default `20`, min `1`, max `100`)
- Response includes `meta.pagination`.
- Sorting and filtering must be applied before pagination.
- For large admin exports (future), cursor pagination may be added; MVP uses offset pagination (Proposed).

### 8.2 Sorting
- Query params:
  - `sortBy` (endpoint-specific allowlist)
  - `sortOrder` (`asc` | `desc`)
- Default sort is explicit per endpoint (e.g., orders `createdAt desc`).
- Unknown sort fields return `400 VALIDATION_ERROR`.

### 8.3 Filtering
- Common filters: `status`, `storeId` (admin-only where applicable), `q` (search text), `from`, `to`, `categoryId`, `paymentStatus`.
- Text search (`q`) uses safe indexed fields only (name/email/order reference as applicable).
- All filters are validated against allowlists; no arbitrary Mongo query operators from client.

### 8.4 Endpoint-specific list defaults (Proposed)
| Endpoint | Filters | Sort allowlist | Default |
|---|---|---|---|
| `GET /stores` | `q`, `isActive` (public limited) | `name,createdAt` | `createdAt desc` |
| `GET /products` | `q,storeId,categoryId,minPrice,maxPrice,inStock` | `price,createdAt,name` | `createdAt desc` |
| `GET /orders` (customer) | `status,from,to` | `createdAt,finalPayableAmount` | `createdAt desc` |
| `GET /stores/{storeId}/orders` | `status,paymentStatus,from,to` | `createdAt,status` | `createdAt desc` |
| `GET /admin/payments/transactions` | `storeId,orderId,status,gateway,from,to` | `createdAt,amount` | `createdAt desc` |
| `GET /admin/users` | `role,status,q` | `createdAt,name,email` | `createdAt desc` |

---

## 9. Security Requirements

### 9.1 Transport and deployment security
- HTTPS/TLS required for frontend, backend, and callback endpoints.
- Separate deployments: frontend origin(s) and backend API base URL configured by env.
- CORS allowlist only trusted frontend origins; no wildcard with credentials.
- `credentials` enabled only when cookie auth is used and origin is trusted.
- Security headers (Helmet or equivalent) enabled at backend.

### 9.2 Authentication/session security
- HttpOnly/Secure cookies for session mode (Proposed); CSRF protection required for cookie-auth cross-site requests.
- Passwords never stored in plaintext; Better Auth/password hashing controls apply.
- Rate-limit login/register/password-reset endpoints.
- Role/ownership authorization enforced server-side on every protected request.

### 9.3 Data access and integrity
- Store Manager scoping by `storeId` ownership on every read/write.
- Customer scoping by `customerId` for cart/orders/payments.
- NoSQL injection prevention: validate types, reject operator objects where not expected, use query builders/parameterized patterns.
- Sensitive operations use audit logs (store approval/rejection, status changes, payment reconciliation, admin actions).

### 9.4 SSLCommerz callback/IPN security
- Verify SSLCommerz callback/IPN authenticity (signature/checksum/store credentials as provided by SSLCommerz integration flow).
- Validate transaction with SSLCommerz validation API before finalizing paid status.
- Match `tran_id`, order ID, expected amount, and currency `BDT` before marking payment successful.
- Make IPN/callback processing idempotent (unique transaction reference + processed-state checks).
- Log raw provider event metadata safely (redact secrets) for reconciliation/debugging.
- Accept callbacks only over HTTPS; reject malformed payloads.

### 9.5 Payment and order safety (MVP)
- Server recalculates totals at checkout/place-order; client totals are informational only.
- Order/payment state transitions are atomic where possible and idempotent.
- Do not expose customer cancel/refund APIs (policy stated). Handle gateway failure/cancel as payment/order state updates per finalized B-006/B-007.
- Prevent duplicate order submission via idempotency key (Proposed).

### 9.6 Abuse protection / rate limiting (Proposed MVP defaults)
| Endpoint group | Limit (Proposed) | Notes |
|---|---:|---|
| Auth login/register/password reset | 5-10 req/min/IP | stricter on failures |
| Public catalog search/list | 60-120 req/min/IP | tune for UX |
| Cart/checkout | 30-60 req/min/user | prevent abuse |
| Payment initiate | 10 req/min/user | idempotency required |
| SSLCommerz IPN/callback | provider-aware allowlist + signature validation | do not rely only on IP |

---

## 10. Technology Integration

### 10.1 Preferred stack alignment
| Area | Preferred | API design alignment | Status |
|---|---|---|---|
| Frontend | Next.js + TypeScript + shadcn/ui | REST JSON contract, typed DTOs from OpenAPI, env-based API base URL | Confirmed/Compatible |
| Backend | Node.js + TypeScript | REST modular monolith, thin route handlers, service/use-case/repo layers | Confirmed direction |
| Backend framework | Express or alternatives (evaluate) | Spec is framework-agnostic; recommends NestJS for structure or Express/Fastify with strict module conventions | **T-008 Pending** |
| DB | MongoDB Atlas | Resource models map to approved collections (`users`, `stores`, `products`, `carts`, `orders`, `payment_transactions`, etc.) | Confirmed |
| Auth | Better Auth | Auth endpoints/session handling integrated; RBAC enforced by backend policies | Confirmed preference / integration details Pending |
| Hosting | Vercel (client), server TBD | CORS/cookie/token strategy documented for separate deployments | Partial (T-009 Pending) |
| Payment | SSLCommerz + COD | Payment init + browser callbacks + IPN + validation flow included | **T-010 Confirmed (SSLCommerz)** |

### 10.2 OpenAPI documentation
- Maintain OpenAPI 3.0+ spec for `/api/v1`.
- Each endpoint documents: summary, tags (module), auth requirement, role/ownership, params, request schema, response schema, error responses, examples.
- Generate TypeScript client types (Proposed) for frontend to reduce contract drift.
- Keep webhook/callback endpoints documented with payload schema and security notes (signature/validation/idempotency).

### 10.3 Compatibility issues / integration risks
- **Better Auth + separate domains:** cookie/CORS/CSRF setup may be tricky; token fallback may be needed (Pending).
- **SSLCommerz payload formats:** callback/IPN may be form-encoded and field names differ from internal schema; adapter/validation required.
- **MongoDB transactions:** multi-document atomicity (order + stock + payment state) depends on Atlas replica set/transaction support and careful design.
- **No-cancel/no-refund policy vs payment failures:** requires explicit state handling (Pending B-007) to avoid stuck orders/transactions.

---

## 11. Decision Summary

| ID | Decision | Alternatives | Reasoning | Status |
|---|---|---|---|---|
| T-010 | Target online gateway = **SSLCommerz** (COD confirmed) | Stripe | User confirmed SSLCommerz; aligns with Bangladesh/BDT local payment context | **Approved (by user)** |
| D-API-001 | Include full endpoint permission matrix | Role matrix only | User requested endpoint-level clarity for implementation and QA | **Approved (by user)** |
| D-API-002 | REST API under `/api/v1` with JSON envelope | GraphQL, RPC-only | Simple MVP, clear caching/debugging, easy OpenAPI docs | Proposed |
| D-API-003 | Thin route handlers; business logic in services/use-cases | Logic in controllers/routes | Meets user constraint; improves testability and maintainability | Proposed (aligns with instruction) |
| D-API-004 | OpenAPI 3.x as API contract | Ad hoc markdown only | Supports frontend typing, QA, and consistent integration | Proposed |
| D-API-005 | SSLCommerz IPN as authoritative payment status source | Browser callback only | Prevents spoofing/incomplete payment updates; safer reconciliation | Proposed |
| D-API-006 | Idempotent payment callbacks and order placement | No idempotency | Prevents duplicate orders/duplicate status updates on retries/timeouts | Proposed |
| D-API-007 | Offset pagination (`page/pageSize`) for MVP | Cursor-only | Simpler for admin tables and MVP UI | Proposed |
| D-API-008 | Server-side pricing/discount/total calculation only | Client-calculated totals | Prevents tampering and rounding inconsistencies | Proposed |
| D-API-009 | Command-style status endpoints (`confirm`, `prepare`, `delivery-status`) | Generic `PATCH /orders/{id}` with free-form status | Easier RBAC, transition validation, auditability | Proposed |
| D-API-010 | Standard error envelope with codes/details/requestId | Framework-default errors | Consistent frontend handling and support/debugging | Proposed |
| D-API-011 | MVP delivery model = status-only, Store Manager updates `packing`/`delivery_ongoing`/`delivered`; Admin reads per-store delivered summaries | Separate delivery role/app now | Matches user-confirmed MVP scope; keeps implementation simple | **Approved (working decision by user)** |
| T-008 | Backend framework: NestJS recommended; Express/Fastify acceptable with module discipline | NestJS / Express / Fastify | NestJS fits guards/pipes/modules; final choice still user/team decision | Pending |
| T-005 | Better Auth cross-deployment mode (cookie+CSRF vs bearer) | Cookie / bearer | Depends on Better Auth adapter and deployment domains | Pending |
| B-001 | Delivery ownership model beyond MVP status-only (A/B/C) | A store-managed / B platform / C hybrid | Future expansion only; MVP working decision is status-only by Store Manager | **MVP decided; post-MVP expansion Pending** |
| B-002 | Order status list and transitions | TBD | Required for strict transition validation | Pending |
| B-003 | Delivery charge rule | free/flat/distance/store-config | Affects checkout totals API | Pending |
| B-004 | Friday discount formula/rounding/stacking | TBD | Affects pricing response/calculation | Pending |
| B-005 | Inventory reserve/deduct timing | reserve at checkout / deduct on payment | Affects concurrency and failure handling | Pending |
| B-006 | Online payment order-creation timing and failure states | before/after gateway confirmation | Affects checkout/payment endpoints and reconciliation | Pending |
| B-007 | No-cancel/no-refund edge-case handling | operational hold/admin intervention rules | Policy conflicts with payment/stock failure realities | Pending |
| B-008 | Minimum required fields | TBD | Affects request schemas | Pending |
| T-011 | Image storage provider | Cloudinary/S3/Supabase/etc. | Affects upload endpoints | Pending |

---

## 12. Risks and Unresolved Decisions

### 12.1 Risks
| Risk | Impact | Mitigation (API-level) |
|---|---|---|
| Payment callback/IPN duplication or spoofing | Wrong payment/order state | Signature verification, SSLCommerz validation API, amount/currency/tran_id matching, idempotent handlers |
| No-cancel/no-refund policy vs real failures (gateway fail, stock mismatch, duplicate payment) | Stuck orders, support burden, trust issues | Define B-006/B-007 states; keep auditable admin reconciliation; no customer cancel API but explicit internal exception workflow |
| Cross-domain auth misconfiguration | Login/session failures or security holes | Strict CORS allowlist, HTTPS, secure cookies/CSRF or token strategy, environment-based config |
| Missing status/transition map (B-002) | Inconsistent order tracking | Command endpoints + server-side transition validator once B-002 is approved; MVP delivery-status subset already constrained |
| Inventory race conditions | Overselling | Atomic stock updates, checkout revalidation, conflict errors; finalize B-005 |
| Delivered-count reporting drift (if denormalized later) | Admin sees wrong per-store delivered totals | Source of truth is MongoDB order records/status history; any summary projection must be updated transactionally or recomputed |

### 12.2 Unresolved decisions (must be confirmed before implementation)
- **B-001:** Post-MVP delivery expansion beyond status-only (A/B/C). **MVP working decision is confirmed:** Store Manager updates `packing` / `delivery_ongoing` / `delivered` only.
- **B-002:** Final full order status list and allowed transitions (including where delivery-status fits in overall order lifecycle).
- **B-003:** Delivery charge rule.
- **B-004:** Friday discount formula, rounding, stacking.
- **B-005:** Inventory reserve/deduct timing.
- **B-006:** Online payment flow timing and failure-state handling (with SSLCommerz).
- **B-007:** No-cancel/no-refund operational edge-case handling.
- **B-008:** Minimum required fields for registration/store/product/checkout.
- **B-009:** Store verification/KYC requirements.
- **B-010:** Notification event scope (in-app toast confirmed as preference).
- **T-005:** Better Auth integration pattern for separate deployments (cookie/CSRF vs bearer).
- **T-008:** Backend framework (Express/NestJS/Fastify).
- **T-009:** Server hosting platform.
- **T-011:** Image storage provider.
- **T-012:** Final API style confirmation (REST proposed).

### 12.3 Assumptions used in this draft
- COD is confirmed; SSLCommerz is the selected online gateway target for this API design.
- Delivery is MVP status-only: Store Manager can update status to `packing`, `delivery_ongoing`, or `delivered` for own-store orders only. Admin can view delivered-order counts per store; status/count data is stored in MongoDB.
- No customer-facing cancel/refund endpoints will be added.
- Admin is the only actor for store approval/rejection and reconciliation actions.
- Currency is BDT and all money calculations are server-side.

---

## 13. Implementation Handoff Notes (for next stages)

- Next stage should convert this spec into an OpenAPI 3.x document and request/response schema definitions once Pending items B-002/B-003/B-004/B-005/B-006/B-008 are decided.
- Route handlers/controllers must remain thin; use service/use-case + repository layers per module.
- All protected endpoints must use the permission matrix in Section 5.3 as the baseline for RBAC tests.
- SSLCommerz sandbox credentials, IPN/callback URL configuration, and validation API details must be verified during implementation (no secrets in frontend).

*End of document.*

