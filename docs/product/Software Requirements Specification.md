# Software Requirements Specification (SRS) — Pick&Pack

**Document status:** Stage 02 finalized draft (saved after user review request)  
**Project:** Pick&Pack  
**Date:** 2026-12-17  
**Based on:** `docs/product/Product Discovery.md` (Stage 01 approved baseline + confirmed clarifications)  
**Mode:** Planning/documentation only (no application code, no dependencies installed)

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the MVP requirements for **Pick&Pack**, a multi-vendor grocery ordering and delivery platform. It provides a structured, testable baseline for product, design, engineering, QA, and stakeholder review.

### 1.2 Product Scope (MVP)
Pick&Pack MVP will enable customers in Bangladesh to browse grocery stores, purchase products from a single store per order, pay via Cash on Delivery or SSLCommerz, and track order progress. Store Managers will register stores (subject to admin approval), manage products/inventory, handle store orders, and update delivery status (working assumption). Administrators will monitor platform activity and control store approval/governance.

### 1.3 Scope Boundaries (MVP)
**In scope (confirmed):**
- Customer registration/login, store/product discovery, search, cart, checkout, order tracking/history
- Store-specific carts/orders (one store per order)
- Cash on Delivery and SSLCommerz payment options
- Store Manager store registration workflow with Admin approval
- Store Manager product/inventory/order handling and delivery-status updates (status-only, for now)
- Admin monitoring of stores, customers, products, orders, and payment transactions
- Friday category discounts configured by Store Manager (Bangladesh timezone)
- Responsive, secure, optimized, easy-to-use web experience

**Out of scope / not confirmed for MVP:**
- Refunds and customer-initiated cancellations (policy stated as none; operational edge cases unresolved)
- Finalized delivery ownership/execution model (A/B/C alternatives documented, pending)
- Multi-store single checkout
- Advanced promotions beyond Friday category discounts
- Native mobile apps (unless later decided)

### 1.4 Definitions, Acronyms, and Abbreviations
| Term | Definition |
|---|---|
| MVP | Minimum Viable Product |
| SRS | Software Requirements Specification |
| BDT | Bangladeshi Taka |
| COD | Cash on Delivery |
| SSLCommerz | Online payment gateway used for digital payments |
| RBAC | Role-Based Access Control |
| Admin | Administrator role |
| Store Manager | User who manages a store's catalog, inventory, and orders |
| Pending Approval | Store registration state awaiting Administrator review |
| BD Timezone | Asia/Dhaka timezone |

### 1.5 Requirement Conventions
- **FR-xxx:** Functional Requirement
- **NFR-xxx:** Non-Functional Requirement
- **BR-xxx:** Business Rule
- **SC-xxx:** System Constraint
- **DEP-xxx:** Dependency
- **EC-xxx:** Edge Case
- **UQ-xxx:** Unresolved Question / Pending Decision

**Status labels used in this document:**
- **Confirmed:** Directly supported by approved Stage 01 decisions or explicit user clarification.
- **Proposed:** Recommended for MVP completeness/quality; not yet explicitly approved.
- **Pending Clarification:** Missing decision; must not be assumed.

## 2. Stakeholders and User Roles

### 2.1 Stakeholders
| Stakeholder | Description | Primary concerns |
|---|---|---|
| Customer | End user purchasing groceries | Easy discovery, accurate pricing, secure checkout, order visibility |
| Store Manager | Store operator/seller | Simple store setup, product/inventory control, order processing |
| Administrator | Platform operator | Store approval, governance, monitoring, transaction visibility |
| Platform Owner/Business | Business decision-maker | Scope control, policy, risk, growth, operational model |
| Payment Provider (SSLCommerz) | External payment processor | Reliable payment status and transaction reconciliation |
| Delivery Actor (TBD) | Person/team physically delivering orders | Clear handoff and status workflow (pending model) |

### 2.2 User Roles (MVP)

#### 2.2.1 Customer (Confirmed)
Capabilities include account access, browsing/searching, cart/checkout, payment selection, order tracking, and order history.

#### 2.2.2 Store Manager (Confirmed)
Capabilities include store registration (self-service), store product/inventory management, order handling, delivery-status updates (working assumption), and Friday category discount configuration.

#### 2.2.3 Administrator (Confirmed)
Capabilities include store approval/review, platform monitoring, and governance of stores/users/categories/products/orders/payment transactions.

#### 2.2.4 Centralized Delivery Operations (Pending Clarification)
A centralized delivery operations role is **not confirmed**. It is documented as an alternative delivery-ownership model (Option B/Hybrid) with implications and pending decision status. No permissions or workflow for this role are finalized.

### 2.3 Role/Permission Principles (Confirmed/Proposed)
- **Confirmed:** Role-based access control must exist for Customer, Store Manager, and Administrator.
- **Confirmed:** Store Managers can register their own stores.
- **Confirmed:** Admin must review and approve stores before they become visible to customers or can receive orders.
- **Confirmed:** Rejected or inactive stores cannot sell products.
- **Proposed:** Store Manager access is limited to their own store(s) and related orders/products/inventory/discount settings.
- **Proposed:** Customers can access only their own cart, checkout, orders, and payment records.

## 3. Functional Requirements

### 3.1 Customer Functional Requirements

| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| FR-001 | The system shall allow a customer to register an account using a dedicated registration flow. | Confirmed | Must | A new user can submit valid registration details and a customer account is created; invalid/missing required fields are rejected with clear validation feedback. |
| FR-002 | The system shall allow a registered customer to log in and log out securely. | Confirmed | Must | Valid credentials allow login; invalid credentials are rejected; logout ends the authenticated session. |
| FR-003 | The system shall allow customers to explore available grocery stores. | Confirmed | Must | Customer can view a list of stores that are eligible for public display (approved/active). |
| FR-004 | The system shall allow customers to browse products within a selected store. | Confirmed | Must | Selecting a store displays that store's available products and relevant product information. |
| FR-005 | The system shall allow customers to search for products. | Confirmed | Must | Customer can enter a search query and receive matching product results; no-match state is shown when applicable. |
| FR-006 | The system shall allow customers to add products to a shopping cart. | Confirmed | Must | Customer can add an available product to cart and see cart updated with item quantity and price. |
| FR-007 | The system shall enforce a one-store-per-cart rule. | Confirmed | Must | If a customer attempts to add a product from a different store than the current cart store, the system requires a separate store-specific cart or separate checkout and prevents mixing stores in one cart. |
| FR-008 | The system shall allow customers to view and manage cart contents before checkout (e.g., quantity changes/removal) within the same store cart. | Proposed | Must | Customer can update quantities/remove items in a store cart and totals update accordingly; cart remains single-store. |
| FR-009 | The system shall allow customers to proceed to checkout and provide delivery information. | Confirmed | Must | Checkout cannot be completed without required delivery information; valid delivery details are accepted and stored with the order. |
| FR-010 | The system shall calculate and display subtotal, discount, delivery charge, and final payable amount during checkout. | Confirmed | Must | Checkout summary shows all four amounts in BDT and final payable amount equals subtotal - discount + delivery charge (per confirmed calculation inputs). |
| FR-011 | The system shall allow customers to select Cash on Delivery or SSLCommerz as the payment method. | Confirmed | Must | Customer can choose COD or SSLCommerz before order placement; selected method is recorded on the order/payment record. |
| FR-012 | The system shall place a store-specific order after successful checkout submission (and successful payment confirmation where applicable). | Confirmed | Must | A successful checkout creates an order for the selected store with order items, totals, delivery info, and payment method. |
| FR-013 | The system shall allow customers to track their orders. | Confirmed | Must | Customer can open an order and see current status and status history/timestamps (at minimum current status and last update time). |
| FR-014 | The system shall allow customers to view order history. | Confirmed | Must | Customer can view a list of past and current orders with key details (order ID/date/store/total/status). |
| FR-015 | The system shall show product/category discount information applicable on Fridays (BD timezone) to customers. | Confirmed | Should | On Friday (Asia/Dhaka), discounted eligible items show discount indication and discounted pricing; non-Friday pricing behavior follows confirmed rules (details TBD). |

### 3.2 Store Manager Functional Requirements

| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| FR-020 | The system shall provide a dedicated store registration form for Store Managers to register their own stores. | Confirmed | Must | A Store Manager can access a store registration form and submit store details for review. |
| FR-021 | The system shall create a submitted store with status **Pending Approval**. | Confirmed | Must | After successful submission, the store record exists with status `Pending Approval` and is not publicly visible. |
| FR-022 | The system shall prevent pending, rejected, or inactive stores from being visible to customers or receiving orders. | Confirmed | Must | Only approved/active stores appear in customer store listings and accept orders; non-eligible stores are blocked. |
| FR-023 | The system shall allow Store Managers to manage store products (create, view, update, enable/disable) for their own approved store context. | Confirmed | Must | Store Manager can CRUD/manage availability of products for their store; changes are reflected in store catalog views. |
| FR-024 | The system shall allow Store Managers to manage inventory/stock levels for their products. | Confirmed | Must | Store Manager can set/update stock quantity or stock status; out-of-stock products are not orderable (behavior details TBD). |
| FR-025 | The system shall allow Store Managers to receive and view orders placed for their store. | Confirmed | Must | New orders for a store appear in the Store Manager's order list with order details and payment method/status. |
| FR-026 | The system shall allow Store Managers to confirm orders. | Confirmed | Must | Store Manager can move an eligible placed order to a confirmed state; invalid transitions are blocked. |
| FR-027 | The system shall allow Store Managers to prepare products and update delivery statuses. | Confirmed | Must | Store Manager can update an order through allowed fulfillment/delivery status steps; status changes are timestamped and visible to customer/admin. |
| FR-028 | The system shall allow Store Managers to configure Friday category discounts for their store. | Confirmed | Must | Store Manager can set discount configuration at category level for Friday (BD timezone); configuration is saved and used in price calculation. |
| FR-029 | The system shall restrict Store Managers to managing only their own store data (store profile, products, inventory, orders, discounts). | Proposed | Must | Attempts to access another store's data are denied and logged/auditable per security requirements. |

### 3.3 Administrator Functional Requirements

| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| FR-040 | The system shall allow Administrators to review store registration submissions. | Confirmed | Must | Admin can view pending store submissions including submitted form details and status. |
| FR-041 | The system shall allow Administrators to approve or reject store registrations. | Confirmed | Must | Admin action changes store status to Approved or Rejected; status change is recorded with timestamp and actor. |
| FR-042 | The system shall allow Administrators to manage store visibility/active status after review (including deactivation). | Proposed | Must | Admin can set an approved store to inactive; inactive stores cannot sell products or appear as orderable. |
| FR-043 | The system shall allow Administrators to monitor stores. | Confirmed | Must | Admin can view store list and key store details/statuses. |
| FR-044 | The system shall allow Administrators to monitor customers. | Confirmed | Must | Admin can view customer list and basic account status/activity metadata (minimum fields TBD). |
| FR-045 | The system shall allow Administrators to monitor products. | Confirmed | Must | Admin can view products across stores including store association and availability/stock indicators. |
| FR-046 | The system shall allow Administrators to monitor orders. | Confirmed | Must | Admin can view orders across stores with status, store, customer reference, totals, and timestamps. |
| FR-047 | The system shall allow Administrators to monitor payment transactions. | Confirmed | Must | Admin can view payment records including method, amount, status, order/store reference, and gateway transaction reference (when available). |
| FR-048 | The system shall allow Administrators to manage categories used for product organization and category-based discounts. | Proposed | Should | Admin can create/update/disable categories; category changes affect product classification and discount eligibility consistently. |
| FR-049 | The system shall provide platform activity monitoring views (minimum: orders and payment transactions; extended activity/audit logs proposed). | Confirmed/Proposed | Should | Admin can access monitoring views for orders/payments; audit/activity log coverage is defined and implemented per approved scope. |

### 3.4 Centralized Delivery Operations Functional Requirements (Alternatives — Pending Clarification)

**Status note:** Delivery ownership is **not finalized**. Do not select A/B/C as the final model. The requirements below are alternative sets to document implications.

#### Option A — Store Manager-owned delivery (per store) (Alternative)
| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| FR-A-001 | The system shall allow Store Managers to manage delivery execution statuses for their own store orders. | Pending Clarification (Alternative) | Must (if A selected) | Only the owning Store Manager (or Admin with oversight permissions) can update delivery status for that store's order. |
| FR-A-002 | The system shall not require a centralized delivery-operations role for order fulfillment updates. | Pending Clarification (Alternative) | Must (if A selected) | MVP workflow functions without a separate delivery-operations role. |

#### Option B — Centralized delivery operations (cross-store) (Alternative)
| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| FR-B-001 | The system shall support a centralized delivery-operations role with access to delivery-assigned orders across stores. | Pending Clarification (Alternative) | Must (if B selected) | Authorized delivery-operations users can view assigned/eligible orders across stores but cannot modify store catalogs. |
| FR-B-002 | The system shall allow centralized delivery-operations users to update delivery statuses for assigned orders. | Pending Clarification (Alternative) | Must (if B selected) | Status updates by authorized delivery-ops users are recorded with actor and timestamp and visible to store/admin/customer. |
| FR-B-003 | The system shall support assignment/routing of orders to delivery-operations handling. | Pending Clarification (Alternative) | Should (if B selected) | Orders can be marked/assigned for centralized delivery handling per defined workflow. |

#### Option C — Hybrid (Store prepares, centralized delivery handles post-handoff) (Alternative)
| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| FR-C-001 | The system shall allow Store Managers to confirm and prepare orders and mark them ready for delivery handoff. | Pending Clarification (Alternative) | Must (if C selected) | Store Manager can transition order to a "Ready for Handoff" (or equivalent approved) state. |
| FR-C-002 | The system shall allow centralized delivery-operations users to manage pickup/delivery statuses after handoff. | Pending Clarification (Alternative) | Must (if C selected) | Delivery-ops users can update only post-handoff statuses; pre-handoff delivery updates are restricted. |
| FR-C-003 | The system shall maintain shared order visibility for Store Manager, Admin, and delivery-operations (if selected) based on role permissions. | Pending Clarification (Alternative) | Must (if C selected) | Each role sees permitted order details and status timeline. |

## 4. Non-Functional Requirements

### 4.1 Security and Authorization

| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| NFR-001 | The system shall implement role-based access control (RBAC) for Customer, Store Manager, and Administrator roles. | Confirmed | Must | Protected actions/endpoints/pages are accessible only to authorized roles; unauthorized access is denied. |
| NFR-002 | The system shall require authentication for all non-public customer/store/admin operations. | Confirmed | Must | Unauthenticated users cannot access protected dashboards, carts/orders (except any explicitly public pages), or admin functions. |
| NFR-003 | The system shall protect user credentials using secure, industry-standard password storage practices. | Proposed | Must | Passwords are not stored in plaintext; authentication tests confirm secure verification workflow. |
| NFR-004 | The system shall protect sensitive data in transit using HTTPS/TLS. | Proposed | Must | All web traffic is served over HTTPS in deployed environments; HTTP is redirected or blocked per configuration. |
| NFR-005 | The system shall validate and sanitize user input to reduce common web vulnerabilities (e.g., injection, XSS). | Proposed | Must | Security testing confirms invalid/malicious input is rejected or safely handled without code/script execution. |
| NFR-006 | The system shall maintain auditable records for critical actions (store approval/rejection, order status changes, payment status updates). | Proposed | Should | Audit records include actor, action, entity, timestamp, and previous/new state where applicable. |
| NFR-007 | The system shall protect payment-related workflows by validating gateway responses and preventing unauthorized payment status manipulation. | Confirmed/Proposed | Must | Payment status changes are accepted only through authorized system flows; manual unauthorized changes are blocked. |
| NFR-008 | The system shall enforce least-privilege access for Store Managers to their own store data. | Proposed | Must | Cross-store access attempts by Store Manager accounts are denied in authorization tests. |

### 4.2 Performance and Scalability

| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| NFR-010 | The system shall provide responsive page interactions for common user actions under normal MVP load. | Proposed | Should | Key pages (store list, product list, cart, checkout) load within an agreed target (e.g., <= 3 seconds on typical broadband/mobile connection) in test conditions. |
| NFR-011 | The system shall support pagination/filtering for large lists (stores, products, orders, transactions). | Proposed | Must | List endpoints/pages do not require loading all records at once and remain usable with growing data volumes. |
| NFR-012 | The system shall be designed to scale for nationwide Bangladesh usage in MVP rollout without requiring architecture rewrite for basic growth. | Proposed | Should | Architecture/documentation identifies stateless app layer and scalable data/storage considerations; no single hard-coded locality constraint. |
| NFR-013 | The system shall optimize common search/browse operations to avoid unnecessary full reloads and redundant data transfer. | Proposed | Should | Performance review shows caching/indexing/pagination strategy is defined for search and listing flows. |

### 4.3 Reliability and Data Consistency

| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| NFR-020 | The system shall ensure order, payment, and status records are stored consistently and traceably. | Confirmed/Proposed | Must | Each order has linked store, items, totals, payment method/status, and status timestamps; no orphaned payment records. |
| NFR-021 | The system shall prevent invalid order-status transitions. | Proposed | Must | State-transition tests reject disallowed transitions and accept allowed ones only. |
| NFR-022 | The system shall handle payment gateway callback/response failures safely without duplicating orders or corrupting payment state. | Proposed | Must | Retry/duplicate callback scenarios do not create duplicate confirmed orders or inconsistent payment statuses. |
| NFR-023 | The system shall preserve data integrity for store-specific orders (items, totals, and inventory impact) per store. | Confirmed | Must | Order records contain only items from one store and all totals correspond to that store order. |
| NFR-024 | The system shall provide recoverable error handling with user-friendly messages for failed operations. | Proposed | Should | Failures (network/payment/validation) show understandable messages and do not leave UI in an undefined state. |

### 4.4 Usability and Accessibility

| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| NFR-030 | The system shall provide a fully responsive UI for mobile, tablet, and desktop devices. | Confirmed | Must | Core flows (browse, cart, checkout, order tracking, store/admin dashboards) are usable on common viewport sizes without horizontal breakage. |
| NFR-031 | The system shall use clear, easy-to-understand English labels and messages. | Confirmed | Must | UI copy is in English and key actions/errors are understandable in usability review. |
| NFR-032 | The system shall follow basic web accessibility practices for forms, navigation, and feedback. | Proposed | Should | Accessibility review confirms keyboard navigation for forms, visible focus, labels, and readable contrast targets. |
| NFR-033 | The system shall provide clear order and payment status visibility to users. | Confirmed | Must | Customers can see current order/payment state; Store Managers/Admins can see operational/payment monitoring states. |

### 4.5 Maintainability

| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| NFR-040 | The system shall use modular design boundaries for key domains (auth/users, stores/catalog, cart/orders, payments, admin). | Proposed | Should | Architecture/code structure review shows separated modules/components with clear responsibilities. |
| NFR-041 | The system shall use consistent naming, validation, and error-handling patterns across modules. | Proposed | Should | Code review checklist confirms consistent conventions and reusable validation/error patterns. |
| NFR-042 | The system shall include test coverage for critical business rules (cart store restriction, pricing totals, order status transitions, role access). | Proposed | Must | Automated tests exist and pass for identified critical rules before release. |
| NFR-043 | The system shall maintain documentation for requirements, decisions, and setup/run procedures. | Proposed | Should | Docs are updated for major behavior/decision changes; SRS and discovery remain consistent. |

## 5. Business Rules

| ID | Rule | Status | Notes / Acceptance Criteria |
|---|---|---|---|
| BR-001 | A cart/order must contain products from only one store. | Confirmed | Adding a product from another store requires a separate store-specific cart or separate checkout. |
| BR-002 | Each store has its own order, payment allocation, inventory handling, and delivery process. | Confirmed | No shared order record combines line items from multiple stores in MVP. |
| BR-003 | A store must be Admin-approved (and active) before it is visible to customers or can receive orders. | Confirmed | Pending, rejected, or inactive stores cannot sell products. |
| BR-004 | Store registration is submitted by a Store Manager through a dedicated form and starts as `Pending Approval`. | Confirmed | Submission creates a reviewable store record with pending status. |
| BR-005 | Rejected or inactive stores cannot sell products. | Confirmed | Products from such stores are not orderable; checkout/order placement is blocked. |
| BR-006 | Friday discounts apply per product category and are configured by the Store Manager. | Confirmed | Discount configuration is category-level and store-managed. |
| BR-007 | Friday discount evaluation uses Bangladesh timezone (Asia/Dhaka). | Confirmed | Discount eligibility is based on BD timezone, not client device timezone. |
| BR-008 | The checkout total must show subtotal, discount, delivery charge, and final payable amount in BDT. | Confirmed | Final payable amount must be mathematically consistent with displayed components. |
| BR-009 | Supported payment methods in MVP are Cash on Delivery and SSLCommerz. | Confirmed | No other payment method is required in MVP. |
| BR-010 | No customer-initiated refund and no customer-initiated cancellation in MVP (as stated). | Confirmed (policy stated) | UI/process must not offer refund/cancel actions to customers; operational exceptions remain unresolved (UQ-006). |
| BR-011 | Delivery status is a status-only field/workflow for MVP and is managed by Store Manager for now. | Confirmed (working assumption) | Store Manager can update status; final delivery ownership model remains pending (UQ-001). |
| BR-012 | Order confirmation is performed by the Store Manager for store-owned orders. | Confirmed | Orders must be confirmable only by authorized Store Manager for that store (or authorized admin support action if later approved). |
| BR-013 | Inventory/stock must prevent ordering unavailable items. | Proposed | If stock is unavailable, add-to-cart or checkout is blocked with a clear message. |
| BR-014 | Stock deduction timing must be consistent and prevent overselling. | Proposed (decision pending) | Implementation must follow one approved strategy (reserve at checkout, deduct on placement, or deduct on payment confirmation). |
| BR-015 | SSLCommerz payment records must be linked to the corresponding store order and transaction status. | Proposed | Each online payment attempt has a traceable order reference and gateway transaction reference (if provided). |
| BR-016 | Revenue calculation must be attributable per store order. | Proposed | System can compute gross order value, discount, delivery charge, and net payable/collectable amounts per store order. |
| BR-017 | Delivery charge calculation rule must be defined before launch. | Pending Clarification | Current SRS requires display/calculation field but not a specific formula. |
| BR-018 | Discount type (percentage/fixed), stacking, and rounding rules must be defined before launch. | Pending Clarification | Current SRS requires Friday category discount support but not final math policy. |

## 6. System Constraints and Dependencies

### 6.1 Constraints

| ID | Constraint | Status | Impact |
|---|---|---|---|
| SC-001 | MVP must support English language and BDT currency only. | Confirmed | UI, pricing, and messages must be consistent with English/BDT. |
| SC-002 | Platform launch coverage is all over Bangladesh (MVP). | Confirmed | No single-city restriction in core design; delivery/logistics details still pending. |
| SC-003 | One store per cart/order is mandatory. | Confirmed | Cart, checkout, order, payment, and inventory flows must be store-scoped. |
| SC-004 | No refund and no customer-initiated cancellation policy is stated for MVP. | Confirmed (policy stated) | Requires careful handling of operational/payment edge cases. |
| SC-005 | Delivery ownership model is not finalized. | Pending Clarification | Role/permission/workflow design must remain adaptable (A/B/C). |
| SC-006 | System must be fully responsive and easy to access/understand. | Confirmed | UI/UX and frontend implementation must prioritize responsive layouts and clarity. |
| SC-007 | System must be fully secured and optimized. | Confirmed | Security and performance are MVP-level quality requirements, not post-launch add-ons. |
| SC-008 | Documentation/planning only in this stage; no code or dependency installation. | Confirmed | This SRS does not authorize implementation actions by itself. |

### 6.2 Dependencies

| ID | Dependency | Status | Impact |
|---|---|---|---|
| DEP-001 | SSLCommerz gateway availability, credentials, and sandbox/production configuration | Confirmed external dependency | Required for online payment processing and transaction verification. |
| DEP-002 | Reliable time source/configuration for Bangladesh timezone (Asia/Dhaka) | Proposed | Required for correct Friday discount application. |
| DEP-003 | Hosting/runtime environment with HTTPS support | Proposed | Required for secure production operation. |
| DEP-004 | Database/storage for users, stores, products, orders, payments, and audit records | Proposed | Core persistence dependency. |
| DEP-005 | Notification mechanism (email/SMS/in-app) for order/store approval updates | Pending Clarification | Improves usability; channel and scope not confirmed. |
| DEP-006 | Delivery operations process/personnel (if physical delivery is in scope) | Pending Clarification | Required to fulfill delivery beyond status tracking. |

## 7. Store Registration Workflow and Form Requirements (Confirmed)

### 7.1 Workflow (Store Registration & Approval)
1. **Register Store Manager account** (if not already registered) and authenticate.
2. **Open dedicated store registration form**.
3. **Submit store details**.
4. System validates required fields and creates store record with status **`Pending Approval`**.
5. **Administrator reviews** submission.
6. Admin **approves** or **rejects** the store.
7. **Approved store** may become visible to customers and eligible to receive orders only when also active (activation rule details TBD; minimum rule: not rejected/inactive).
8. **Rejected or inactive store** cannot sell products and is not customer-orderable.

### 7.2 Store Registration Form Requirements (Draft, implementation-independent)

**Form FRs (confirmed/proposed):**
| ID | Requirement | Status | Priority | Acceptance Criteria (testable) |
|---|---|---|---|---|
| FR-SR-001 | The system shall provide a dedicated store registration form for Store Managers. | Confirmed | Must | Authenticated Store Manager can access and submit the form. |
| FR-SR-002 | The system shall capture minimum store identity and contact information in the registration form. | Proposed | Must | Form requires store name, owner/manager contact name, phone number, and address/location details (exact schema TBD). |
| FR-SR-003 | The system shall capture store operational information needed for review and display. | Proposed | Should | Form includes business description/category, operating hours, and service area/city coverage fields (exact schema TBD). |
| FR-SR-004 | The system shall validate required fields and formats before submission. | Proposed | Must | Missing/invalid required fields prevent submission and show field-level errors. |
| FR-SR-005 | The system shall allow the Store Manager to view submission status (Pending Approval / Approved / Rejected). | Proposed | Should | Store Manager can see current review status and submission timestamp. |
| FR-SR-006 | The system shall allow Admin to record approval/rejection reason (especially rejection). | Proposed | Should | Rejection reason is stored and visible to Admin; visibility to Store Manager is TBD. |

**Minimum proposed store registration fields (to confirm):**
- Store name (required)
- Store logo/image (optional, TBD)
- Store description (optional, TBD)
- Store phone number (required)
- Business email (optional, TBD)
- Store address (required)
- City/area/service coverage (required; nationwide platform but store coverage may vary)
- Store category/type (optional, TBD)
- Operating hours (optional, TBD)
- Trade license/business document reference or upload (pending clarification)
- Bank/payment settlement info (pending clarification; may be post-approval)

## 8. Edge Cases and Missing Requirements

### 8.1 Identified Edge Cases

| ID | Edge Case | Why it matters | Status |
|---|---|---|---|
| EC-001 | Customer adds product from Store B while Store A cart exists | Must enforce one-store cart rule | Confirmed scenario |
| EC-002 | Product goes out of stock after being added to cart but before checkout | Prevent overselling and confusing checkout | Needs rule confirmation |
| EC-003 | SSLCommerz payment fails, is cancelled by user, or gateway callback is delayed/duplicated | Affects order creation/payment state; conflicts with "no cancellation" policy as stated | Pending clarification |
| EC-004 | Customer pays online but store rejects/unable to fulfill due to stock discrepancy | No-refund/no-cancellation policy creates operational/compliance risk | Pending clarification |
| EC-005 | Friday discount boundary (Thursday/Friday/Saturday around midnight, timezone differences) | Incorrect discount application | Needs rule confirmation |
| EC-006 | Store Manager changes category discount while customers are checking out | Price consistency at checkout/order snapshot required | Needs rule confirmation |
| EC-007 | Store becomes inactive/rejected after products were browsed but before checkout completes | Must prevent ineligible store orders | Needs confirmation |
| EC-008 | Duplicate order submission (double-click/retry) | Duplicate orders/payments risk | Proposed handling needed |
| EC-009 | Delivery charge unavailable for customer's location/store combination | Checkout cannot compute final payable amount reliably | Pending clarification |
| EC-010 | Admin rejects store registration | Store must remain non-visible/non-orderable; feedback path needed | Confirmed partial |
| EC-011 | Customer attempts to access another customer's order history | Security/privacy violation | Proposed prevention |
| EC-012 | Store Manager attempts to update another store's order/product | Unauthorized access | Proposed prevention |

### 8.2 Missing / Incomplete Requirements (Needs Clarification Before Final Sign-off)

| ID | Missing/Incomplete Item | Related IDs | Status |
|---|---|---|---|
| MR-001 | Delivery ownership and execution model (A/B/C) | FR-A/B/C-*, UQ-001 | Pending clarification |
| MR-002 | Delivery charge formula and who configures it | BR-017, FR-010 | Pending clarification |
| MR-003 | Final order status model and allowed transitions | FR-013, FR-026, FR-027, NFR-021 | Pending clarification |
| MR-004 | Discount type/calculation/rounding/stacking rules | FR-010, FR-028, BR-018 | Pending clarification |
| MR-005 | Payment timing and order creation rule for SSLCommerz (before/after payment confirmation) | FR-011, FR-012, EC-003 | Pending clarification |
| MR-006 | Operational policy for payment failure/stock mismatch/store rejection under no-cancel/no-refund policy | BR-010, EC-003, EC-004 | Pending clarification |
| MR-007 | Stock reservation/deduction timing | BR-013, BR-014, EC-002 | Pending clarification |
| MR-008 | Store registration minimum required fields and verification/KYC requirements | FR-SR-002, FR-SR-003 | Pending clarification |
| MR-009 | Admin category management scope and permissions details | FR-048 | Pending clarification |
| MR-010 | Notification requirements (order placed/confirmed/status updates/approval result) | DEP-005 | Pending clarification |

## 9. Assumptions and Unresolved Questions

### 9.1 Assumptions (Explicit)
- **AS-001:** "Product manager" in earlier note means Store Manager (working assumption).
- **AS-002:** MVP is a responsive web platform (no native mobile app required).
- **AS-003:** Customers and Store Managers will use self-service registration/login flows.
- **AS-004:** Approved stores are the only stores visible/orderable to customers.
- **AS-005:** Orders, payments, and status updates require persistent auditability for admin monitoring.
- **AS-006:** Friday discount is applied based on Asia/Dhaka timezone.
- **AS-007:** A single order belongs to a single store and a single checkout context.

### 9.2 Unresolved Questions (Pending Clarification)

| ID | Question / Decision Needed | Impact | Priority |
|---|---|---|---|
| UQ-001 | Which delivery ownership model will be used (Option A, B, or C)? | Role model, permissions, workflow, status transitions, accountability | High |
| UQ-002 | What are the exact order statuses and allowed transitions for MVP? | Customer tracking, store workflow, validation, testing | High |
| UQ-003 | How is delivery charge calculated (fixed, per-store, distance-based, free threshold)? | Checkout totals, order pricing accuracy | High |
| UQ-004 | What is the Friday category discount type/rule (percentage/fixed, rounding, applies to which price)? | Pricing correctness and test cases | High |
| UQ-005 | How should SSLCommerz flow work for store-specific orders (order creation timing, failure/callback handling)? | Payment integrity, order lifecycle | High |
| UQ-006 | How should the system handle edge cases under "no cancellation/no refund" (payment failure, duplicate charge, out-of-stock, store rejection)? | Legal/operational risk, customer trust | High |
| UQ-007 | What minimum fields are required for customer registration, store registration, product creation, and checkout delivery info? | Validation rules, form design, data model | High |
| UQ-008 | When is inventory deducted/reserved (add-to-cart, checkout, order placement, payment confirmation)? | Stock consistency, oversell prevention | High |
| UQ-009 | What store verification/approval criteria are required from Admin (documents/KYC)? | Registration workflow completeness and compliance | Medium |
| UQ-010 | Are notifications (SMS/email/in-app) required in MVP, and for which events? | User experience and operational clarity | Medium |

## 10. Conflicting / Ambiguous / Incomplete Requirements (Explicit)

| ID | Issue | Conflict / Ambiguity | What needs clarification |
|---|---|---|---|
| CR-001 | "Delivery status managed by product manager" (Stage 01 wording) vs "centralized delivery operations" (Stage 02 request) | Role ownership conflict | Confirm delivery ownership model (UQ-001). Until then, keep status-only Store Manager assumption and document A/B/C alternatives. |
| CR-002 | "No cancellation policy" vs real payment/order failure scenarios | Policy conflicts with operational edge cases | Define allowed system-initiated failure states (if any) without customer-initiated cancellation/refund (UQ-006). |
| CR-003 | "Order confirmation, cancellation, and status transitions" requested vs no status model defined | Incomplete lifecycle definition | Approve a status list and transition matrix (UQ-002). |
| CR-004 | Friday discount rule confirmed at category level but no formula provided | Incomplete pricing rule | Define discount type, amount source, rounding, and effective time window (UQ-004). |
| CR-005 | "Store-specific payment allocation" confirmed but checkout/payment flow not specified | Incomplete payment architecture | Define whether each store checkout creates a separate SSLCommerz transaction/payment record (UQ-005). |
| CR-006 | "No refund and no cancellation" with COD/SSLCommerz in real operations | Potentially non-operational in edge cases | Confirm exception handling and communication policy (UQ-006). |

## 11. Requirement Traceability Summary

### 11.1 Source-to-Requirement Mapping (High-Level)

| Source (Stage 01 / Clarification) | Mapped Requirements / Rules |
|---|---|
| Customer register/login | FR-001, FR-002, NFR-001, NFR-002 |
| Explore stores / browse products / search | FR-003, FR-004, FR-005, NFR-011 |
| Cart and one-store-per-order rule | FR-006, FR-007, FR-008, BR-001, BR-002 |
| Checkout delivery info + totals | FR-009, FR-010, BR-008, BR-017 |
| COD / SSLCommerz payment | FR-011, FR-012, BR-009, BR-015, NFR-007, NFR-022 |
| Order tracking and history | FR-013, FR-014, NFR-033 |
| Store Manager receives/confirms/prepares/updates status | FR-025, FR-026, FR-027, BR-011, BR-012 |
| Store Manager registers store + pending approval + admin approval | FR-020, FR-021, FR-041, BR-003, BR-004, FR-SR-001 |
| Rejected/inactive stores cannot sell | FR-022, FR-042, BR-003, BR-005 |
| Admin monitors stores/customers/products/orders/payments | FR-043, FR-044, FR-045, FR-046, FR-047, FR-049 |
| Friday category discount, Store Manager-owned, BD timezone | FR-015, FR-028, BR-006, BR-007, BR-018 |
| No refund / no cancellation (as stated) | BR-010, CR-002, UQ-006 |
| Delivery ownership pending; keep status-only for now | BR-011, CR-001, UQ-001, FR-A/B/C alternatives |
| Responsive, secure, optimized, easy to access | NFR-001..NFR-008, NFR-010..NFR-013, NFR-030..NFR-033 |

### 11.2 Coverage Summary
- **Functional requirements:** Customer (FR-001–FR-015), Store Manager (FR-020–FR-029), Admin (FR-040–FR-049), Delivery alternatives (FR-A/B/C series)
- **Non-functional requirements:** Security/authorization, performance/scalability, reliability/data consistency, usability/accessibility, maintainability (NFR-001–NFR-043)
- **Business rules:** BR-001–BR-018 (confirmed, proposed, and pending)
- **Traceability gaps (intentionally open):** UQ-001–UQ-010 / MR-001–MR-010 / CR-001–CR-006

## 12. Finalization Notes
- This SRS is **ready for review** but **not fully final for implementation sign-off** until high-priority unresolved items (especially UQ-001 to UQ-008) are clarified.
- No pending question has been answered by assumption.
- Delivery ownership remains **Pending Clarification** with Options A, B, and C documented.
- No application code was created or modified and no dependencies were installed.
