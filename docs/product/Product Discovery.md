# Product Discovery — Pick&Pack

**Document status:** Approved Stage 01 baseline (preserved) with confirmed clarifications recorded  
**Project:** Pick&Pack  
**Date:** 2026-12-17  
**Mode:** Documentation only (no application code, no dependencies installed)

## 1. Product Understanding
**Pick&Pack** is a planned full-stack, multi-vendor online grocery ordering and delivery platform. It connects customers with multiple grocery stores in a single marketplace where customers can discover stores, browse/search products, place orders, and track fulfillment. Store Managers operate their own store catalog and orders, while Administrators oversee platform activity.

### Business Purpose
- **Customers:** Provide a convenient, easy-to-understand way to buy groceries online from available stores.
- **Store Managers/Store Owners:** Provide a digital storefront to manage products, inventory, and customer orders without building a separate system.
- **Platform Operator (Administrator/Business):** Operate a controlled marketplace with visibility into stores, users, products, orders, and payment transactions.

### MVP Goal
Deliver a simple-to-medium, secure, optimized, accessible, and fully responsive MVP that supports the core grocery ordering journey end-to-end for the confirmed roles.

## 2. Stakeholders
| Stakeholder | Role / Interest | Status |
|---|---|---|
| Customer | Registers/logs in, browses stores/products, searches, manages cart, checks out, pays, tracks orders/history | Confirmed (MVP) |
| Store Manager | Registers store (pending admin approval), manages products/inventory, receives/confirms/prepares orders, updates delivery status | Confirmed (MVP) |
| Administrator | Reviews/approves stores, monitors users/stores/products/orders/payment transactions, oversees platform activity | Confirmed (MVP) |
| Platform Owner/Business Operator | Defines business policies, growth, and commercial model | Likely (needs confirmation) |
| Delivery Personnel / Courier | Physically performs delivery (if applicable) | Pending clarification |
| Centralized Delivery Operations Role/Team | Possible cross-store delivery/status management | Pending clarification (alternative model only) |
| Payment Provider (SSLCommerz) | Online payment processing and transaction status | Confirmed integration (MVP) |
| Customer Support / Dispute Handler | Handles issues/disputes (if any process exists) | Likely (process TBD) |
| External Service Providers | SMS/email/maps/hosting/etc. for notifications, address support, operations | Likely (specifics TBD) |

## 3. Core Problem
Grocery shopping and small-store online selling are fragmented. Customers often need to visit multiple stores or use inconsistent ordering channels, while product availability and order progress can be unclear. Small/medium grocery stores may lack an affordable way to manage online catalogs, inventory, and orders.

Pick&Pack addresses this by providing:
- A single customer-facing marketplace for multiple grocery stores.
- Store-facing tools for product, inventory, and order operations.
- Platform-level administration for governance and monitoring.
- Order visibility from placement through store-managed status updates (MVP working assumption).

## 4. Confirmed MVP Scope (Stage 01 + Clarifications)

### 4.1 Customer (MVP)
- Register and log in.
- Explore available grocery stores and browse their products.
- Search for products.
- Add preferred items to the shopping cart.
- Proceed to checkout and provide delivery information.
- View subtotal, discount, delivery charge, and final payable amount.
- Select Cash on Delivery or complete payment through SSLCommerz.
- Track orders and view order history after successful order placement.

### 4.2 Store Manager (MVP)
- Register a store through a dedicated store registration form.
- After submission, store status is **Pending Approval**.
- Manage store products and inventory (for approved/authorized store context).
- Receive orders placed for their store.
- Confirm orders, prepare products, and update delivery statuses.
- Configure Friday category discounts (MVP confirmed ownership).

### 4.3 Administrator (MVP)
- Review and approve/reject submitted stores.
- Monitor stores, customers, products, orders, and payment transactions.
- Manage users, stores, categories, and platform activities (as applicable to MVP governance).

## 5. Confirmed Business Decisions
| ID | Decision | Status |
|---|---|---|
| PD-001 | Platform type: multi-vendor grocery marketplace | Confirmed |
| PD-002 | MVP launch coverage: all over Bangladesh | Confirmed |
| PD-003 | Currency: BDT (Bangladeshi Taka) | Confirmed |
| PD-004 | Language: English | Confirmed |
| PD-005 | Cart/order rule: one store per cart/order; selecting a different store requires separate store-specific cart or separate checkout | Confirmed |
| PD-006 | Each store has its own order, payment allocation, inventory handling, and delivery process | Confirmed |
| PD-007 | Refund policy: no refund (MVP, as stated) | Confirmed (policy as stated; operational edge cases need clarification) |
| PD-008 | Cancellation policy: no cancellation (MVP, as stated) | Confirmed (policy as stated; operational edge cases need clarification) |
| PD-009 | Discounts: Friday discount per product category | Confirmed |
| PD-010 | Friday discount configuration owner: Store Manager | Confirmed |
| PD-011 | Discount timezone: Bangladesh timezone (Asia/Dhaka) | Confirmed |
| PD-012 | Delivery status in MVP: status option only, managed by Store Manager for now (to be updated later) | Confirmed (working assumption) |
| PD-013 | Store registration: Store Manager self-registers via dedicated form; status starts as Pending Approval; Admin review required before visibility/order eligibility; rejected/inactive stores cannot sell products | Confirmed |
| PD-014 | Non-functional goals: fully secured, optimized, easy to access/understand, fully responsive | Confirmed |

## 6. Assumptions (Working, Not Final Decisions)
- **A-001:** “Product manager” mentioned earlier refers to Store Manager for MVP delivery-status updates.
- **A-002:** Customers will primarily use mobile and desktop web browsers; responsive web UI is required.
- **A-003:** A store must be approved and active before its products are visible and orderable.
- **A-004:** Inventory accuracy is important and stock changes must be reflected in ordering behavior.
- **A-005:** SSLCommerz is used for online payment; Cash on Delivery is available as an alternative payment method.
- **A-006:** Order/payment/audit records must be retained for admin monitoring.
- **A-007:** Friday discount applies based on Bangladesh timezone (Asia/Dhaka) and category-level configuration (exact calculation rules TBD).

## 7. Unresolved Questions / Pending Decisions
| ID | Item | Why it matters | Status |
|---|---|---|---|
| UQ-001 | Delivery ownership/execution model (Store Manager-owned vs Centralized delivery operations vs Hybrid) | Impacts roles, permissions, workflows, status transitions, and accountability | Pending clarification |
| UQ-002 | Who physically performs delivery (store staff, platform courier, third-party) | Impacts operations, tracking, delivery charges, and support | Pending clarification |
| UQ-003 | Delivery charge rules (fixed/per store/distance/threshold/free) | Required for accurate checkout totals and order records | Pending clarification |
| UQ-004 | Friday discount type and calculation (percentage/fixed, stacking rules, rounding) | Required for testable pricing behavior | Pending clarification |
| UQ-005 | Payment handling for store-specific orders (especially if multiple store checkouts/payments occur) | Impacts SSLCommerz flow, transaction records, and failure handling | Pending clarification |
| UQ-006 | Operational handling for no-cancel/no-refund policy in edge cases (payment failure, out-of-stock, store rejection, duplicate order) | Impacts order integrity, user trust, and support/compliance | Pending clarification |
| UQ-007 | Store onboarding verification details (KYC/business documents/approval criteria) | Impacts admin workflow and compliance | Pending clarification |
| UQ-008 | Inventory deduction timing and oversell prevention strategy | Impacts stock consistency and customer experience | Pending clarification |
| UQ-009 | Customer/support dispute process | Impacts operations and post-order issue handling | Pending clarification |
| UQ-010 | Minimum required fields for registration, store form, checkout, and product/catalog data | Required for complete validation and implementation planning | Pending clarification |

## 8. Delivery Ownership Alternatives (Documented, Not Decided)
The delivery ownership model is **not finalized**. The SRS documents all three alternatives:

### Option A — Store Manager-owned delivery (per store)
- **Summary:** Each Store Manager handles delivery/fulfillment and status updates for their own store orders.
- **Implications:** Simple role model; no centralized dispatch; delivery SLA/quality varies by store; admin monitoring is read-only.

### Option B — Centralized delivery operations
- **Summary:** A dedicated platform delivery-operations role/team manages delivery execution and status updates across stores.
- **Implications:** Requires new role/permissions and assignment workflows; better cross-store control; higher operational complexity.

### Option C — Hybrid
- **Summary:** Store Manager confirms/prepares; centralized delivery-operations handles pickup/delivery/status after handoff.
- **Implications:** Requires handoff state and shared visibility; balanced responsibility; more complex status model and coordination.

**Decision:** Pending clarification (do not implement as a final model yet).

## 9. Stage 01 Outcome
Stage 01 product discovery is complete for planning baseline purposes. Confirmed findings are preserved in this document and used as the foundation for Stage 02 requirements engineering (`docs/product/Software Requirements Specification.md`). Unresolved items remain explicitly open and must not be assumed as decided.
