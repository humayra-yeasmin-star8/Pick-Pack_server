# Requirement SRS — Pick&Pack (Business Requirements, MVP Scope, User Stories & Acceptance Criteria)

**Document status:** Stage 03/04 finalized planning draft (documentation only)  
**Project:** Pick&Pack  
**Date:** 2026-12-17  
**Source of truth (reviewed):**
- `docs/product/Product Discovery.md` (Stage 01 approved baseline)
- `docs/product/Software Requirements Specification.md` (Stage 02 SRS draft)

**Review note (before finalization):** Both approved source documents were reviewed. No new clarification question is required to compile this planning document. Existing unresolved decisions (UQ-001 to UQ-010) are carried forward as **Pending Clarification** and are not resolved here. No application code was modified and no dependencies were installed.

## 1. Business Requirements

### 1.1 Business Goals and Objectives

| ID | Goal / Objective | Status | Notes |
|---|---|---|---|
| BG-001 | Launch a multi-vendor grocery marketplace MVP serving customers across Bangladesh. | Confirmed | Nationwide launch coverage confirmed; delivery/logistics operating model remains partially pending. |
| BG-002 | Enable customers to discover stores, order groceries online, and track orders in one platform. | Confirmed | Core MVP customer journey. |
| BG-003 | Enable Store Managers to onboard stores and manage catalog, inventory, and orders digitally. | Confirmed | Includes store registration with Admin approval. |
| BG-004 | Provide Administrators with platform governance and operational visibility. | Confirmed | Monitoring for stores, customers, products, orders, payment transactions. |
| BG-005 | Ensure the platform is secure, optimized, easy to access/understand, and fully responsive. | Confirmed | MVP quality goals. |
| BG-006 | Support trusted local payments (COD and SSLCommerz) in BDT. | Confirmed | English/BDT only in MVP. |
| BG-007 | Apply simple Friday category discounts to support promotions. | Confirmed | Store Manager configures; BD timezone (Asia/Dhaka). |

### 1.2 Business Requirements (by Stakeholder)

| ID | Stakeholder | Business Requirement | Status | Source (PD/FR/BR) | Priority |
|---|---|---|---|---|---|
| BRQ-001 | Customer | Customers shall be able to create an account and securely access the platform. | Confirmed | PD-001; FR-001, FR-002; NFR-001, NFR-002 | Must |
| BRQ-002 | Customer | Customers shall be able to discover approved stores and browse/search products easily. | Confirmed | PD-001, PD-013; FR-003, FR-004, FR-005 | Must |
| BRQ-003 | Customer | Customers shall be able to purchase from one store at a time with clear cart/checkout rules. | Confirmed | PD-005, PD-006; FR-006, FR-007, FR-008; BR-001, BR-002 | Must |
| BRQ-004 | Customer | Customers shall see transparent pricing (subtotal, discount, delivery charge, final payable amount in BDT) before placing an order. | Confirmed | PD-003; FR-010; BR-008 | Must |
| BRQ-005 | Customer | Customers shall be able to pay using COD or SSLCommerz and receive an order confirmation outcome. | Confirmed | PD-005/flow; FR-011, FR-012; BR-009 | Must |
| BRQ-006 | Customer | Customers shall be able to track order status and view order history. | Confirmed | FR-013, FR-014 | Must |
| BRQ-007 | Store Manager | Store Managers shall be able to self-register a store for Admin review before selling. | Confirmed | PD-013; FR-020, FR-021, FR-040, FR-041; BR-003, BR-004 | Must |
| BRQ-008 | Store Manager | Store Managers shall be able to manage their own store products and inventory. | Confirmed | FR-023, FR-024, FR-029; BR-013 | Must |
| BRQ-009 | Store Manager | Store Managers shall be able to receive, confirm, prepare, and update status for their own store orders. | Confirmed (status workflow details pending) | FR-025, FR-026, FR-027; BR-011, BR-012; UQ-002 | Must |
| BRQ-010 | Store Manager | Store Managers shall be able to configure Friday category discounts for their store (BD timezone). | Confirmed | PD-009, PD-010, PD-011; FR-028; BR-006, BR-007 | Must |
| BRQ-011 | Administrator | Administrators shall be able to review/approve/reject stores and control store selling eligibility. | Confirmed | PD-013; FR-040, FR-041, FR-042; BR-003, BR-005 | Must |
| BRQ-012 | Administrator | Administrators shall be able to monitor users, stores, products, orders, and payment transactions. | Confirmed | FR-043-FR-047, FR-049 | Must |
| BRQ-013 | Administrator | Administrators shall be able to manage platform categories/activities needed for organized catalog and governance. | Proposed | FR-048, FR-049 | Should |
| BRQ-014 | Delivery Operations | The platform shall support a delivery-status workflow that can be operated by Store Manager now and adapted to a finalized delivery ownership model later. | Confirmed working assumption + Pending decision | PD-012, UQ-001; FR-027, FR-A/B/C-* | Must (current working model) |
| BRQ-015 | Delivery Operations (Alternative B/C) | If centralized delivery operations is selected, authorized delivery staff shall be able to view assigned orders and update delivery statuses across stores. | Pending Clarification (Alternative) | UQ-001; FR-B-001..B-003, FR-C-001..C-003 | Pending |
| BRQ-016 | Platform/Business | The platform shall enforce no customer-initiated refund and no customer-initiated cancellation in MVP (as stated). | Confirmed (policy stated) | PD-007, PD-008; BR-010; UQ-006 | Must |
| BRQ-017 | Platform/Business | The platform shall maintain secure, auditable, role-restricted access to data and actions. | Confirmed/Proposed | NFR-001..NFR-008, FR-029 | Must |

### 1.3 Expected Business Outcomes

| ID | Outcome | Status | Related BRQ |
|---|---|---|---|
| BO-001 | Customers can complete a basic grocery order from an approved store without assistance. | Confirmed | BRQ-001..BRQ-006 |
| BO-002 | Store Managers can onboard and start managing store operations through the platform. | Confirmed | BRQ-007..BRQ-010 |
| BO-003 | Administrators can control store eligibility and monitor platform activity. | Confirmed | BRQ-011..BRQ-013 |
| BO-004 | Platform maintains trust through access control, transparent totals, and traceable order/payment records. | Confirmed/Proposed | BRQ-004, BRQ-005, BRQ-012, BRQ-017 |
| BO-005 | Delivery workflow remains operable now and adaptable to future ownership model. | Pending (model) | BRQ-014, BRQ-015 |

## 2. Business Goals and Success Criteria

| ID | Success Criterion | Type | Target (Proposed unless noted) | Measurement Method | Status |
|---|---|---|---|---|---|
| SC-001 | Approved stores can be onboarded through the registration-to-approval workflow. | Operational | 100% of listed selling stores pass Admin approval flow | Admin/store records show Pending Approval -> Approved/Rejected history | Confirmed requirement / Proposed target |
| SC-002 | Customers can complete core purchase flow (browse -> cart -> checkout -> order placed). | Product | >= 95% successful completion in test/UAT scenarios | UAT test cases for COD and SSLCommerz happy paths | Proposed |
| SC-003 | One-store-per-order rule is enforced with no mixed-store orders. | Business rule | 0 mixed-store orders in tests | Automated/integration tests and order data validation | Proposed |
| SC-004 | Checkout pricing transparency is accurate. | Financial/UX | 100% of orders show subtotal, discount, delivery charge, final payable amount in BDT; math correct | Checkout/order calculation tests | Confirmed requirement / Proposed target |
| SC-005 | Unauthorized cross-store access by Store Managers is blocked. | Security | 0 successful unauthorized access attempts in security tests | RBAC authorization tests (read/write) | Proposed |
| SC-006 | Admin can monitor key platform records. | Operational | 100% of orders/payments visible in admin monitoring views | Admin monitoring UAT | Confirmed requirement / Proposed target |
| SC-007 | Platform is usable on mobile/tablet/desktop. | UX | Core flows pass responsive QA on agreed viewport set | Responsive QA checklist | Confirmed requirement / Proposed target |
| SC-008 | Order and payment records are traceable. | Reliability/Compliance | 100% of placed orders have linked store, totals, status, and payment record/status | Data integrity checks/audit queries | Proposed |
| SC-009 | Friday category discount applies correctly by BD timezone. | Pricing | 100% pass for Friday/non-Friday/timezone boundary tests | Time-based pricing tests (Asia/Dhaka) | Proposed |

## 3. Business Rules

The following business rules apply (from SRS, preserved; no new policy decisions invented):

| ID | Business Rule | Status | Enforcement Point |
|---|---|---|---|
| BR-001 | A cart/order must contain products from only one store. | Confirmed | Cart add/checkout validation |
| BR-002 | Each store has its own order, payment allocation, inventory handling, and delivery process. | Confirmed | Order/payment/inventory domain model |
| BR-003 | A store must be Admin-approved (and active) before it is visible to customers or can receive orders. | Confirmed | Store listing/checkout/order creation |
| BR-004 | Store registration is submitted by a Store Manager through a dedicated form and starts as `Pending Approval`. | Confirmed | Store registration workflow |
| BR-005 | Rejected or inactive stores cannot sell products. | Confirmed | Catalog visibility/checkout/order placement |
| BR-006 | Friday discounts apply per product category and are configured by the Store Manager. | Confirmed | Discount config/pricing engine |
| BR-007 | Friday discount evaluation uses Bangladesh timezone (Asia/Dhaka). | Confirmed | Pricing calculation |
| BR-008 | Checkout total must show subtotal, discount, delivery charge, and final payable amount in BDT. | Confirmed | Checkout/order summary |
| BR-009 | Supported payment methods in MVP are Cash on Delivery and SSLCommerz. | Confirmed | Checkout/payment selection |
| BR-010 | No customer-initiated refund and no customer-initiated cancellation in MVP (as stated). | Confirmed (policy stated) | UI/permissions/order actions |
| BR-011 | Delivery status is a status-only field/workflow for MVP and is managed by Store Manager for now. | Confirmed (working assumption) | Order status updates |
| BR-012 | Order confirmation is performed by the Store Manager for store-owned orders. | Confirmed | Order workflow permissions |
| BR-013 | Inventory/stock must prevent ordering unavailable items. | Proposed | Product/cart/checkout validation |
| BR-014 | Stock deduction timing must be consistent and prevent overselling. | Proposed (decision pending) | Checkout/order/inventory transaction flow |
| BR-015 | SSLCommerz payment records must be linked to the corresponding store order and transaction status. | Proposed | Payment processing/reconciliation |
| BR-016 | Revenue calculation must be attributable per store order. | Proposed | Reporting/monitoring |
| BR-017 | Delivery charge calculation rule must be defined before launch. | Pending Clarification | Checkout pricing configuration |
| BR-018 | Discount type (percentage/fixed), stacking, and rounding rules must be defined before launch. | Pending Clarification | Discount/pricing calculation |

## 4. MVP Scope and MoSCoW Prioritization

### 4.1 MoSCoW Summary

| Priority | Scope Items (MVP) | Status | Reasoning |
|---|---|---|---|
| **Must Have** | Customer auth (register/login/logout), store/product browse/search, one-store cart, checkout with delivery info, BDT totals (subtotal/discount/delivery/final), COD + SSLCommerz, order placement, order tracking/history | Confirmed | Core end-to-end customer value and stated MVP flow. |
| **Must Have** | Store Manager self-registration of store via dedicated form; store starts Pending Approval; Admin approve/reject; rejected/inactive stores cannot sell/be visible/receive orders | Confirmed | Required for marketplace control and trust. |
| **Must Have** | Store Manager product/inventory management, view/receive orders, confirm/prepare orders, update delivery status (status-only, for now) | Confirmed | Required to fulfill orders. |
| **Must Have** | Store Manager Friday category discounts (BD timezone) | Confirmed | Explicit MVP pricing rule. |
| **Must Have** | Admin monitoring for stores, customers, products, orders, payment transactions | Confirmed | Required operational oversight. |
| **Must Have** | RBAC, authentication for protected actions, secure handling of credentials/payment flows, responsive UI, English/BDT | Confirmed/Proposed | Security and usability are MVP quality gates. |
| **Must Have** | Store Manager data isolation (no access to other stores' data) | Proposed (security-critical) | Prevents data leakage; required for multi-vendor safety. |
| **Should Have** | Cart quantity update/remove, clear validation/error states, pagination/filtering for large lists, basic audit logs for critical actions | Proposed | Improves usability, performance, and traceability. |
| **Should Have** | Admin category management UI/workflow; store registration status visibility for Store Manager; rejection reason capture | Proposed | Supports governance and onboarding clarity. |
| **Should Have** | Basic notification events (order placed/status/approval) | Proposed | Useful but channel/scope pending (UQ-010). |
| **Could Have** | Customer profile/address book, product images/gallery enhancements, store/product sorting filters, basic dashboard summaries | Proposed | Helpful, but not required for core MVP transaction flow. |
| **Could Have** | Exportable admin reports (CSV) for orders/transactions | Proposed | Operational convenience; can follow core monitoring views. |
| **Won't Have (MVP)** | Customer-initiated cancellation/refund flows, multi-store single checkout, native mobile apps, advanced promotions/coupons beyond Friday category discount, real-time GPS tracking, chat/support ticketing system | Confirmed/Proposed exclusions | Conflicts with stated MVP scope or adds unnecessary complexity/risk now. |

### 4.2 Scope Decision Reasoning
- **One-store-per-order is Must Have:** reduces cart, payment, inventory, and fulfillment complexity and matches confirmed rule (PD-005/PD-006).
- **Store approval workflow is Must Have:** prevents unverified/inactive stores from selling (PD-013) and supports platform trust.
- **Delivery status-only (Store Manager-managed for now) is Must Have working model:** preserves MVP operability while delivery ownership remains pending (UQ-001).
- **Notifications are Should Have (not Must):** valuable for UX, but channel/event scope is unresolved (UQ-010).
- **No refunds/cancellations remain Won't Have (customer-initiated):** matches stated policy (PD-007/PD-008), while operational exception handling is still a pending business decision (UQ-006).

### 4.3 MVP Dependencies

| ID | Dependency | Type | Impact on MVP | Status |
|---|---|---|---|---|
| DEP-001 | SSLCommerz sandbox/production credentials and gateway integration | External | Blocks online payment go-live | Confirmed |
| DEP-002 | BD timezone (Asia/Dhaka) reliable configuration | Technical | Friday discount correctness | Proposed |
| DEP-003 | HTTPS hosting/runtime | Technical | Secure deployment requirement | Proposed |
| DEP-004 | Persistent data storage for users/stores/products/orders/payments | Technical | Core system functionality | Proposed |
| DEP-005 | Notification channel/provider (if selected) | External/Technical | Affects status/approval communications | Pending |
| DEP-006 | Physical delivery fulfillment process/personnel | Operational | Required for real delivery completion | Pending |

### 4.4 MVP Risks

| ID | Risk | Impact | Likelihood | Mitigation (Planning) | Status |
|---|---|---|---|---|---|
| R-001 | Delivery ownership model not finalized (A/B/C) | Rework in roles/status workflow | High | Keep status model abstract; document alternatives; defer final ownership decision | Open |
| R-002 | No-cancel/no-refund policy conflicts with payment/stock failures | Customer trust, operational disputes, compliance risk | High | Escalate UQ-006; define system-initiated exception handling before launch | Open |
| R-003 | SSLCommerz callback/failure edge cases | Duplicate/inconsistent orders/payments | Medium | Define payment state machine and idempotency rules (UQ-005) | Open |
| R-004 | Stock oversell due to undefined deduction timing | Failed fulfillment, customer dissatisfaction | High | Decide inventory reservation/deduction rule (UQ-008) | Open |
| R-005 | Delivery charge rule undefined | Incorrect totals / checkout disputes | High | Define BR-017 before implementation sign-off | Open |
| R-006 | Friday discount formula undefined | Incorrect pricing | Medium | Define BR-018 and timezone boundary tests | Open |
| R-007 | Store verification/KYC undefined | Fraud/low-quality listings | Medium | Define minimum approval criteria (UQ-009) | Open |
| R-008 | Multi-store data access leakage (store manager/admin boundaries) | Security/privacy breach | Medium | Enforce RBAC + ownership checks + tests (FR-029, NFR-008) | Open |

## 5. Future Release Scope (Post-MVP / Pending)

| ID | Item | Status | Reason Deferred / Pending |
|---|---|---|---|
| FUT-001 | Finalized delivery ownership model (Option A, B, or C) and full workflow | Pending Clarification | UQ-001 unresolved; impacts roles and transitions. |
| FUT-002 | Customer-initiated cancellation/refund workflow (if policy changes) | Proposed | Conflicts with current MVP policy (PD-007/PD-008). |
| FUT-003 | Multi-store cart or consolidated multi-store checkout | Proposed | Conflicts with confirmed one-store-per-order rule (PD-005/PD-006). |
| FUT-004 | Native mobile apps (Android/iOS) | Proposed | MVP is responsive web scope. |
| FUT-005 | Advanced promotions (coupons, vouchers, stacking, campaign engine) | Proposed | Beyond confirmed Friday category discount. |
| FUT-006 | Real-time courier GPS tracking and route optimization | Proposed | Delivery model and operations not finalized. |
| FUT-007 | In-app chat/support ticketing/dispute management module | Proposed | Support process undefined (UQ-009). |
| FUT-008 | Multi-language/multi-currency support | Proposed | MVP fixed to English/BDT. |
| FUT-009 | Advanced analytics/BI dashboards and exports | Proposed | Admin monitoring is sufficient for MVP. |

## 6. User Stories by Role

### 6.1 Customer User Stories

| ID | User Story | Priority | Status | Related BRQ/FR/BR |
|---|---|---|---|---|
| US-CUST-001 | As a customer, I want to register and log in, so that I can place and track my grocery orders securely. | Must | Confirmed | BRQ-001; FR-001, FR-002; NFR-001, NFR-002 |
| US-CUST-002 | As a customer, I want to explore approved grocery stores and browse their products, so that I can choose where to shop. | Must | Confirmed | BRQ-002; FR-003, FR-004; BR-003 |
| US-CUST-003 | As a customer, I want to search for products, so that I can quickly find items I need. | Must | Confirmed | BRQ-002; FR-005 |
| US-CUST-004 | As a customer, I want to add products to a store-specific cart, so that I can buy items from one store in a single order. | Must | Confirmed | BRQ-003; FR-006, FR-007, FR-008; BR-001, BR-002 |
| US-CUST-005 | As a customer, I want to checkout with delivery information and see a clear price breakdown, so that I understand what I will pay before placing the order. | Must | Confirmed | BRQ-004; FR-009, FR-010; BR-008, BR-017 |
| US-CUST-006 | As a customer, I want to choose Cash on Delivery or SSLCommerz, so that I can pay using my preferred available method. | Must | Confirmed | BRQ-005; FR-011, FR-012; BR-009 |
| US-CUST-007 | As a customer, I want to track my order status and view my order history, so that I know what is happening with my purchases. | Must | Confirmed | BRQ-006; FR-013, FR-014; BR-011 |
| US-CUST-008 | As a customer, I want to see Friday category discounts when available, so that I can benefit from store promotions. | Should | Confirmed | BG-007; FR-015; BR-006, BR-007, BR-018 |

### 6.2 Store Manager User Stories

| ID | User Story | Priority | Status | Related BRQ/FR/BR |
|---|---|---|---|---|
| US-SM-001 | As a Store Manager, I want to register my store through a dedicated form, so that my store can be reviewed for listing on Pick&Pack. | Must | Confirmed | BRQ-007; FR-020, FR-021, FR-SR-001; BR-004 |
| US-SM-002 | As a Store Manager, I want to see my store approval status, so that I know whether I can start selling. | Should | Proposed | BRQ-007; FR-SR-005; UQ-009 |
| US-SM-003 | As a Store Manager, I want to manage products and inventory for my own store, so that customers see accurate product availability. | Must | Confirmed | BRQ-008; FR-023, FR-024, FR-029; BR-013 |
| US-SM-004 | As a Store Manager, I want to receive and confirm orders for my store, so that I can start fulfillment promptly. | Must | Confirmed | BRQ-009; FR-025, FR-026; BR-012 |
| US-SM-005 | As a Store Manager, I want to update preparation and delivery status for my store orders, so that customers and admins can track fulfillment progress. | Must | Confirmed (working assumption) | BRQ-009, BRQ-014; FR-027; BR-011; UQ-001, UQ-002 |
| US-SM-006 | As a Store Manager, I want to configure Friday category discounts for my store, so that I can run weekly promotions. | Must | Confirmed | BRQ-010; FR-028; BR-006, BR-007, BR-018 |
| US-SM-007 | As a Store Manager, I want access to be limited to my own store data, so that other stores' information remains private and secure. | Must | Proposed (security-critical) | BRQ-017; FR-029; NFR-008 |

### 6.3 Administrator User Stories

| ID | User Story | Priority | Status | Related BRQ/FR/BR |
|---|---|---|---|---|
| US-ADM-001 | As an Administrator, I want to review and approve or reject store registrations, so that only eligible stores can sell on the platform. | Must | Confirmed | BRQ-011; FR-040, FR-041; BR-003, BR-004 |
| US-ADM-002 | As an Administrator, I want to deactivate or manage store selling eligibility, so that inactive or rejected stores cannot sell products. | Must | Proposed/Confirmed intent | BRQ-011; FR-042; BR-005 |
| US-ADM-003 | As an Administrator, I want to monitor stores, customers, products, orders, and payment transactions, so that I can oversee platform operations. | Must | Confirmed | BRQ-012; FR-043-FR-047, FR-049 |
| US-ADM-004 | As an Administrator, I want to manage product categories, so that catalog organization and category-based discounts remain consistent. | Should | Proposed | BRQ-013; FR-048; BR-006 |
| US-ADM-005 | As an Administrator, I want role-restricted access controls enforced across the platform, so that users can only perform authorized actions. | Must | Confirmed/Proposed | BRQ-017; NFR-001, NFR-002, NFR-008 |

### 6.4 Delivery Operations User Stories (Pending Clarification — Alternatives)

**Note:** Delivery ownership model is not finalized (UQ-001). These stories are documented as alternatives and must not be implemented as a final model without decision.

| ID | User Story | Priority | Status | Related BRQ/FR/BR |
|---|---|---|---|---|
| US-DO-A-001 | As a Store Manager (delivery owner, Option A), I want to manage delivery statuses for my own store orders, so that customers see accurate fulfillment progress. | Must (if A selected) | Pending Clarification (Alternative) | BRQ-014; FR-A-001, FR-A-002; BR-011 |
| US-DO-B-001 | As a Centralized Delivery Operations user (Option B), I want to view assigned orders across stores, so that I can execute deliveries efficiently. | Must (if B selected) | Pending Clarification (Alternative) | BRQ-015; FR-B-001, FR-B-003 |
| US-DO-B-002 | As a Centralized Delivery Operations user (Option B), I want to update delivery statuses for assigned orders, so that all stakeholders see current delivery progress. | Must (if B selected) | Pending Clarification (Alternative) | BRQ-015; FR-B-002 |
| US-DO-C-001 | As a Store Manager (Hybrid Option C), I want to mark orders as ready for handoff after preparation, so that delivery operations can pick them up. | Must (if C selected) | Pending Clarification (Alternative) | BRQ-014/015; FR-C-001 |
| US-DO-C-002 | As a Centralized Delivery Operations user (Hybrid Option C), I want to update pickup and delivery statuses after handoff, so that delivery execution is tracked centrally. | Must (if C selected) | Pending Clarification (Alternative) | BRQ-015; FR-C-002, FR-C-003 |

## 7. Acceptance Criteria

### 7.1 Customer Acceptance Criteria

#### US-CUST-001 — Register and log in
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-CUST-001-01 | Normal | A visitor is on the registration page | They submit valid required registration details | The system creates a customer account and shows a success/next-step message. |
| AC-CUST-001-02 | Validation | A visitor is on the registration page | They submit missing or invalid required fields | The system rejects submission and shows clear field-level validation messages. |
| AC-CUST-001-03 | Normal | A registered customer is on the login page | They submit valid credentials | The system authenticates them and grants access to customer-permitted features. |
| AC-CUST-001-04 | Failure | A registered/unknown user is on the login page | They submit invalid credentials | The system denies access and shows a generic authentication error (no sensitive detail leakage). |
| AC-CUST-001-05 | Authorization | An unauthenticated user | They attempt to access a protected customer page (cart/orders/history) | The system blocks access and prompts for authentication. |

#### US-CUST-002 — Explore stores and browse products
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-CUST-002-01 | Normal | Approved/active stores exist | A customer opens the store listing | The system displays only approved/active stores. |
| AC-CUST-002-02 | Normal | A customer selects an approved/active store | The store page loads | The system displays that store's available products and key product details. |
| AC-CUST-002-03 | Authorization/Rule | A store is pending, rejected, or inactive | A customer attempts to view or order from it | The system does not allow it to be treated as orderable and does not expose customer purchase actions for it. |

#### US-CUST-003 — Search products
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-CUST-003-01 | Normal | Products exist in the searchable catalog | A customer enters a matching search term | The system shows matching product results. |
| AC-CUST-003-02 | No-result | Products exist but none match | A customer enters a non-matching search term | The system shows a clear no-results state. |
| AC-CUST-003-03 | Validation | A customer is on search | They submit an empty/invalid query format (per defined rule) | The system handles it gracefully (no crash) and shows appropriate guidance or default results. |

#### US-CUST-004 — Store-specific cart
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-CUST-004-01 | Normal | A customer is viewing an available product from Store A | They add the product to cart | The cart is created/updated for Store A with item, quantity, and price. |
| AC-CUST-004-02 | Rule/Validation | The customer already has Store A items in cart | They attempt to add a product from Store B | The system prevents mixing stores and requires a separate store-specific cart or separate checkout. |
| AC-CUST-004-03 | Normal | A customer has items in a store cart | They change quantity or remove an item | The cart updates and totals recalculate for that same store cart only. |
| AC-CUST-004-04 | Failure | A product is unavailable/out of stock | The customer attempts to add or keep it for checkout (per rule) | The system blocks the action or flags it clearly and prevents invalid checkout (exact timing pending UQ-008). |

#### US-CUST-005 — Checkout and price breakdown
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-CUST-005-01 | Normal | A customer has a valid single-store cart | They proceed to checkout and enter required delivery information | The system accepts the delivery information and displays checkout summary. |
| AC-CUST-005-02 | Validation | A customer is on checkout | They omit or enter invalid required delivery fields | The system blocks progression and shows field-level validation errors. |
| AC-CUST-005-03 | Normal | A customer is on checkout | The checkout summary is shown | The system displays subtotal, discount, delivery charge, and final payable amount in BDT. |
| AC-CUST-005-04 | Calculation | Discount/delivery charge values are known | The system calculates total | Final payable amount equals `subtotal - discount + delivery charge` (rounding rule pending UQ-004/BR-018). |
| AC-CUST-005-05 | Failure/Edge | Delivery charge cannot be determined for the scenario | Checkout total is calculated | The system prevents misleading confirmation and shows a clear error/blocker (rule pending UQ-003/EC-009). |

#### US-CUST-006 — Payment method selection (COD/SSLCommerz)
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-CUST-006-01 | Normal | A customer is at payment selection | They choose Cash on Delivery | The order is placed with payment method COD and an order confirmation is shown (subject to valid checkout). |
| AC-CUST-006-02 | Normal | A customer is at payment selection | They choose SSLCommerz and complete payment successfully | The system records a successful payment status and places/confirms the order per approved flow (timing pending UQ-005). |
| AC-CUST-006-03 | Failure | A customer chooses SSLCommerz | Payment fails, is canceled, or callback is invalid/ incomplete | The system does not mark payment as successful; it shows a clear failure state and follows the approved handling rule (pending UQ-005/UQ-006). |
| AC-CUST-006-04 | Security | A payment status update request is received | The request is not from an authorized/valid system payment flow | The system rejects the update and preserves prior valid payment/order state. |

#### US-CUST-007 — Track orders and view history
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-CUST-007-01 | Normal | A customer has placed orders | They open order history | The system shows their orders with key details (order ID/date/store/total/status). |
| AC-CUST-007-02 | Normal | A customer opens a specific order they own | The order detail page loads | The system shows current status and last updated timestamp (and history if available). |
| AC-CUST-007-03 | Authorization | A customer is authenticated | They attempt to view another customer's order | The system denies access (not found/forbidden behavior) and does not expose order data. |

#### US-CUST-008 — Friday category discount visibility
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-CUST-008-01 | Normal | A Store Manager has configured a Friday category discount | A customer views eligible products on Friday (Asia/Dhaka) | The system shows discount indication and discounted pricing. |
| AC-CUST-008-02 | Boundary | Current time is just before/after Friday in Asia/Dhaka | A customer views eligible products | Discount eligibility follows BD timezone rules (exact boundary behavior pending BR-018/UQ-004). |
| AC-CUST-008-03 | Failure/Consistency | Discount configuration changes during checkout | A customer places an order | The system applies a consistent pricing snapshot rule (pending clarification) and stores the charged totals on the order. |

### 7.2 Store Manager Acceptance Criteria

#### US-SM-001 — Store registration via dedicated form
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-SM-001-01 | Normal | An authenticated Store Manager is logged in | They open the store registration form and submit valid required details | The system creates a store record with status `Pending Approval`. |
| AC-SM-001-02 | Validation | An authenticated Store Manager is on the store registration form | They submit missing/invalid required fields | The system rejects submission and shows field-level validation errors. |
| AC-SM-001-03 | Rule | A store has just been submitted | The submission completes | The store is not visible to customers and cannot receive orders until Admin approval (and active eligibility). |
| AC-SM-001-04 | Authorization | An unauthenticated user or non-Store-Manager role | They attempt to access/submit store registration | The system denies access. |

#### US-SM-002 — View store approval status (Proposed)
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-SM-002-01 | Normal | A Store Manager has submitted a store | They view their store registration status | The system shows current status (`Pending Approval`, `Approved`, or `Rejected`) and submission timestamp. |
| AC-SM-002-02 | Normal (Proposed) | Admin rejected the store with a reason | Store Manager views status | The system shows rejection status and reason if disclosure is approved (disclosure policy TBD). |

#### US-SM-003 — Manage own store products and inventory
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-SM-003-01 | Normal | An approved/authorized Store Manager owns Store A | They create/update/enable/disable a product in Store A | The system saves changes and reflects them in Store A's catalog management view. |
| AC-SM-003-02 | Normal | A Store Manager owns Store A | They update stock quantity/status for a Store A product | The system saves inventory changes and uses them in orderability checks. |
| AC-SM-003-03 | Authorization | A Store Manager owns Store A | They attempt to view/edit/delete products or inventory for Store B | The system denies the action and does not expose Store B data. |
| AC-SM-003-04 | Validation | A Store Manager edits a product/inventory record | They enter invalid values (e.g., negative stock/invalid required fields) | The system rejects the update and shows validation errors. |

#### US-SM-004 — Receive and confirm orders
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-SM-004-01 | Normal | A customer placed an order for Store A | Store Manager of Store A opens order list | The system shows the new order with key details (items, totals, delivery info, payment method/status). |
| AC-SM-004-02 | Normal | A Store A order is in an eligible state for confirmation | Store Manager confirms the order | The system updates order status to confirmed (per approved status model) and records timestamp/actor. |
| AC-SM-004-03 | Authorization | A Store Manager owns Store A | They attempt to view or confirm a Store B order | The system denies access/action and does not reveal Store B order details. |
| AC-SM-004-04 | Failure/Validation | An order is not in an eligible state | Store Manager attempts to confirm it | The system blocks the transition and shows a clear error. |

#### US-SM-005 — Update preparation and delivery status
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-SM-005-01 | Normal | Store Manager owns the order and order is in an eligible state | They update preparation/delivery status | The system saves the new status, records timestamp/actor, and makes it visible to customer and admin. |
| AC-SM-005-02 | Validation | Store Manager selects an invalid next status | They submit the status update | The system rejects the transition (status model pending UQ-002). |
| AC-SM-005-03 | Authorization | Store Manager owns Store A | They attempt to update delivery status for Store B | The system denies the action and logs/audits the attempt (audit policy proposed). |
| AC-SM-005-04 | Pending model note | Delivery ownership decision is not finalized | Team reviews this story | Implementation remains limited to current working assumption (Store Manager status-only) until UQ-001 is resolved. |

#### US-SM-006 — Configure Friday category discounts
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-SM-006-01 | Normal | An authorized Store Manager manages Store A categories/products | They configure a Friday discount for a category | The system saves the configuration for Store A and applies it to eligible products on Fridays (Asia/Dhaka). |
| AC-SM-006-02 | Validation | Store Manager enters invalid discount input | They save discount settings | The system rejects invalid input and shows validation feedback (exact rules pending BR-018). |
| AC-SM-006-03 | Authorization | Store Manager owns Store A | They attempt to configure discounts for Store B | The system denies the action and prevents cross-store changes. |
| AC-SM-006-04 | Timezone rule | Store/local device timezone differs | Discount eligibility is evaluated | The system evaluates Friday eligibility using Asia/Dhaka timezone. |

#### US-SM-007 — Store data isolation (security-critical)
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-SM-007-01 | Authorization | Store Manager A is authenticated | They request Store B product, inventory, order, or discount data by direct URL/ID | The system denies access and does not return Store B data. |
| AC-SM-007-02 | Authorization | Store Manager A is authenticated | They attempt to modify Store B data by API/action request | The system rejects the modification and records the security-relevant event (proposed). |

### 7.3 Administrator Acceptance Criteria

#### US-ADM-001 — Review and approve/reject store registrations
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-ADM-001-01 | Normal | A store registration is in `Pending Approval` | Admin reviews the submission | The system displays submitted store details and current status. |
| AC-ADM-001-02 | Normal | A store registration is in `Pending Approval` | Admin approves it | The system sets status to Approved, records actor/timestamp, and makes store eligible for visibility/selling only when active. |
| AC-ADM-001-03 | Normal | A store registration is in `Pending Approval` | Admin rejects it | The system sets status to Rejected, records actor/timestamp, and keeps store non-visible/non-orderable. |
| AC-ADM-001-04 | Authorization | A non-admin user | They attempt to approve/reject a store | The system denies the action. |

#### US-ADM-002 — Manage store selling eligibility
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-ADM-002-01 | Normal | A store is approved and active | Admin sets the store to inactive | The store becomes non-orderable and is not shown as a sellable store to customers. |
| AC-ADM-002-02 | Normal | A store is inactive | Admin reactivates it (if allowed by policy) | The store becomes eligible for visibility/selling only if it is also approved. |
| AC-ADM-002-03 | Rule | A store is rejected or inactive | A customer attempts checkout/order placement | The system blocks order placement for that store. |

#### US-ADM-003 — Monitor platform operations
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-ADM-003-01 | Normal | Platform data exists | Admin opens monitoring views | The system shows stores, customers, products, orders, and payment transactions. |
| AC-ADM-003-02 | Normal | Admin views orders/payments | They inspect a record | The system shows key references (store, customer/order reference, amount, status, timestamps, gateway ref when available). |
| AC-ADM-003-03 | Authorization | A non-admin user | They attempt to access admin monitoring pages | The system denies access. |

#### US-ADM-004 — Manage categories (Proposed)
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-ADM-004-01 | Normal | Admin is authorized | They create/update/disable a category | The system saves the category change and makes it available for product classification/discount eligibility rules. |
| AC-ADM-004-02 | Validation | Admin submits invalid category data | Save action occurs | The system rejects invalid input with clear validation feedback. |

#### US-ADM-005 — RBAC enforcement
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-ADM-005-01 | Authorization | Users of different roles exist | They attempt role-restricted actions | The system permits only actions allowed by their role. |
| AC-ADM-005-02 | Security | A user attempts privilege escalation (e.g., customer accessing admin/store-manager action) | The request is submitted | The system denies the request and protects data from exposure. |

### 7.4 Delivery Operations Acceptance Criteria (Pending Alternatives)

#### US-DO-A-001 (Option A, pending)
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-DO-A-001-01 | Normal | Option A is selected and Store Manager owns the store order | Store Manager updates delivery status | The status is updated for that store order only and visible to authorized stakeholders. |
| AC-DO-A-001-02 | Authorization | Option A is selected | Another store's manager attempts to update the order | The system denies the update. |

#### US-DO-B-001 / US-DO-B-002 (Option B, pending)
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-DO-B-001-01 | Normal | Option B is selected and delivery user is authorized | They open assigned orders view | The system shows assigned/eligible cross-store orders without granting catalog-management permissions. |
| AC-DO-B-002-01 | Normal | Option B is selected and order is assigned | Delivery user updates delivery status | The system records actor/timestamp and updates visible status for customer/store/admin. |
| AC-DO-B-002-02 | Authorization | Option B is selected | Delivery user attempts to edit store catalog/product/inventory | The system denies the action. |

#### US-DO-C-001 / US-DO-C-002 (Option C, pending)
| AC ID | Type | Given | When | Then |
|---|---|---|---|---|
| AC-DO-C-001-01 | Normal | Option C is selected and Store Manager has prepared the order | Store Manager marks order ready for handoff | The system records handoff-ready status and exposes it to delivery operations. |
| AC-DO-C-002-01 | Normal | Option C is selected and order is handed off | Delivery operations updates pickup/delivery status | The system accepts post-handoff status updates only and records actor/timestamp. |
| AC-DO-C-002-02 | Validation | Option C is selected | Delivery operations attempts a pre-handoff status update not permitted to them | The system rejects the transition. |

## 8. Requirement Traceability

### 8.1 Business Requirements -> Functional Requirements (and Rules/NFRs)

| BRQ ID | Maps to FR/NFR/BR |
|---|---|
| BRQ-001 | FR-001, FR-002, NFR-001, NFR-002, NFR-003 |
| BRQ-002 | FR-003, FR-004, FR-005, BR-003, BR-005, NFR-011 |
| BRQ-003 | FR-006, FR-007, FR-008, BR-001, BR-002, NFR-023 |
| BRQ-004 | FR-009, FR-010, BR-008, BR-017, BR-018 |
| BRQ-005 | FR-011, FR-012, BR-009, BR-015, NFR-007, NFR-020, NFR-022 |
| BRQ-006 | FR-013, FR-014, NFR-033 |
| BRQ-007 | FR-020, FR-021, FR-040, FR-041, FR-SR-001..FR-SR-006, BR-003, BR-004 |
| BRQ-008 | FR-023, FR-024, FR-029, BR-013, BR-014, NFR-008 |
| BRQ-009 | FR-025, FR-026, FR-027, BR-011, BR-012, NFR-021 |
| BRQ-010 | FR-015, FR-028, BR-006, BR-007, BR-018 |
| BRQ-011 | FR-040, FR-041, FR-042, BR-003, BR-005 |
| BRQ-012 | FR-043, FR-044, FR-045, FR-046, FR-047, FR-049, NFR-020 |
| BRQ-013 | FR-048, FR-049 |
| BRQ-014 | FR-027, BR-011, FR-A-001/002 (alternative), UQ-001 |
| BRQ-015 | FR-B-001..B-003, FR-C-001..C-003, UQ-001 |
| BRQ-016 | BR-010, CR-002, CR-006, UQ-006 |
| BRQ-017 | FR-029, NFR-001..NFR-008, NFR-021, NFR-022 |

### 8.2 Functional Requirements -> User Stories

| FR IDs | User Story IDs |
|---|---|
| FR-001, FR-002 | US-CUST-001 |
| FR-003, FR-004 | US-CUST-002 |
| FR-005 | US-CUST-003 |
| FR-006, FR-007, FR-008 | US-CUST-004 |
| FR-009, FR-010 | US-CUST-005 |
| FR-011, FR-012 | US-CUST-006 |
| FR-013, FR-014 | US-CUST-007 |
| FR-015 | US-CUST-008 |
| FR-020, FR-021, FR-SR-001 | US-SM-001 |
| FR-SR-005, FR-SR-006 | US-SM-002 |
| FR-023, FR-024, FR-029 | US-SM-003, US-SM-007 |
| FR-025, FR-026 | US-SM-004 |
| FR-027 | US-SM-005, US-DO-A-001 (alternative context) |
| FR-028 | US-SM-006 |
| FR-040, FR-041 | US-ADM-001 |
| FR-042 | US-ADM-002 |
| FR-043, FR-044, FR-045, FR-046, FR-047, FR-049 | US-ADM-003 |
| FR-048 | US-ADM-004 |
| NFR-001, NFR-002, NFR-008 / RBAC scope | US-ADM-005, US-SM-007 |
| FR-A-001, FR-A-002 | US-DO-A-001 (Pending alternative) |
| FR-B-001, FR-B-003 | US-DO-B-001 (Pending alternative) |
| FR-B-002 | US-DO-B-002 (Pending alternative) |
| FR-C-001 | US-DO-C-001 (Pending alternative) |
| FR-C-002, FR-C-003 | US-DO-C-002 (Pending alternative) |

### 8.3 User Stories -> Acceptance Criteria

| User Story ID | Acceptance Criteria IDs |
|---|---|
| US-CUST-001 | AC-CUST-001-01..05 |
| US-CUST-002 | AC-CUST-002-01..03 |
| US-CUST-003 | AC-CUST-003-01..03 |
| US-CUST-004 | AC-CUST-004-01..04 |
| US-CUST-005 | AC-CUST-005-01..05 |
| US-CUST-006 | AC-CUST-006-01..04 |
| US-CUST-007 | AC-CUST-007-01..03 |
| US-CUST-008 | AC-CUST-008-01..03 |
| US-SM-001 | AC-SM-001-01..04 |
| US-SM-002 | AC-SM-002-01..02 |
| US-SM-003 | AC-SM-003-01..04 |
| US-SM-004 | AC-SM-004-01..04 |
| US-SM-005 | AC-SM-005-01..04 |
| US-SM-006 | AC-SM-006-01..04 |
| US-SM-007 | AC-SM-007-01..02 |
| US-ADM-001 | AC-ADM-001-01..04 |
| US-ADM-002 | AC-ADM-002-01..03 |
| US-ADM-003 | AC-ADM-003-01..03 |
| US-ADM-004 | AC-ADM-004-01..02 |
| US-ADM-005 | AC-ADM-005-01..02 |
| US-DO-A-001 | AC-DO-A-001-01..02 |
| US-DO-B-001 / US-DO-B-002 | AC-DO-B-001-01, AC-DO-B-002-01..02 |
| US-DO-C-001 / US-DO-C-002 | AC-DO-C-001-01, AC-DO-C-002-01..02 |

## 9. Risks and Dependencies

### 9.1 Dependencies (Planning View)
- **External:** SSLCommerz gateway (DEP-001), delivery fulfillment actors (DEP-006), optional notification provider (DEP-005).
- **Technical:** HTTPS hosting (DEP-003), persistent storage (DEP-004), timezone configuration (DEP-002).
- **Business/Policy:** delivery ownership decision (UQ-001), delivery charge rule (UQ-003), discount formula (UQ-004), payment edge-case handling (UQ-005/UQ-006).

### 9.2 Risks (Planning View)
- Delivery model ambiguity causing rework (R-001).
- Policy conflict for no-cancel/no-refund in operational failures (R-002).
- Payment inconsistency/duplicate callbacks (R-003).
- Stock oversell (R-004).
- Incorrect totals due to undefined delivery charge/discount rules (R-005, R-006).
- Store fraud/quality risk without verification criteria (R-007).
- Cross-store data leakage without strict ownership enforcement (R-008).

## 10. Unresolved Decisions

The following decisions remain open and must not be silently assumed. (Source: Product Discovery UQ-001..UQ-010 and SRS UQ/CR/MR items.)

| ID | Unresolved Decision | Impacted Areas | Priority |
|---|---|---|---|
| UQ-001 | Delivery ownership model: Option A (Store Manager-owned), Option B (Centralized delivery operations), or Option C (Hybrid) | Roles, permissions, status workflow, accountability, US-DO-* stories | High |
| UQ-002 | Exact order status list and allowed transitions | FR-013/026/027, NFR-021, AC-SM-004/005 | High |
| UQ-003 | Delivery charge rule (fixed/per-store/distance/threshold/free) and configuration owner | FR-010, BR-017, checkout totals | High |
| UQ-004 | Friday category discount type/calculation/rounding/stacking and effective window rules | FR-015/028, BR-018, pricing tests | High |
| UQ-005 | SSLCommerz flow details (order creation timing, callback/timeout handling, per-store transaction mapping) | FR-011/012, BR-015, NFR-022, EC-003 | High |
| UQ-006 | Operational handling under no-cancel/no-refund policy for payment failure, duplicate charge, out-of-stock, store rejection | BR-010, EC-003/EC-004, support/compliance | High |
| UQ-007 | Minimum required fields for customer registration, store registration, product creation, checkout delivery info | FR-001/009/020/023, FR-SR-002/003 | High |
| UQ-008 | Inventory reservation/deduction timing and oversell prevention strategy | FR-024, BR-013/014, EC-002 | High |
| UQ-009 | Store verification/approval criteria (KYC/documents/rejection reason disclosure) | FR-040/041, FR-SR-006, onboarding compliance | Medium |
| UQ-010 | Notification scope/channels (SMS/email/in-app) and events | DEP-005, US-SM-002/004/005, customer order updates | Medium |

## 11. Final Review Summary

### 11.1 Missing Requirements (Carried Forward)
- MR-001: Delivery ownership and execution model (A/B/C).
- MR-002: Delivery charge formula and configuration owner.
- MR-003: Final order status model and allowed transitions.
- MR-004: Discount type/calculation/rounding/stacking rules.
- MR-005: SSLCommerz order-creation/payment-confirmation timing and failure handling.
- MR-006: Operational exception handling under no-cancel/no-refund policy.
- MR-007: Stock reservation/deduction timing.
- MR-008: Minimum required fields and store verification/KYC requirements.
- MR-009: Admin category management scope/permissions details.
- MR-010: Notification requirements.

### 11.2 Conflicting / Ambiguous Requirements (Carried Forward)
- CR-001: Store Manager status handling (working assumption) vs centralized delivery operations role request (delivery ownership pending).
- CR-002: No-cancellation policy vs payment/order failure scenarios.
- CR-003: Status-transition requirement requested but no approved status model.
- CR-004: Friday discount confirmed but formula undefined.
- CR-005: Store-specific payment allocation confirmed but payment flow details undefined.
- CR-006: No-refund/no-cancellation policy may be operationally problematic in edge cases.

### 11.3 Readiness Statement
This document is ready for MVP planning and backlog refinement **with explicit unresolved decisions tracked**. Implementation sign-off should wait for resolution of high-priority items (UQ-001 to UQ-008), especially delivery ownership, order status transitions, payment flow, pricing rules, and stock handling.
