# MNA Computer Manufacturer — Technical Audit Report

_Audit date: 29 November 2026 · Scope: `backend/` (Express 5 + TypeScript + native MongoDB driver) এবং `frontend/` (CRA React 18)_

## Audit Coverage ও Limitation

**যা পড়া হয়েছে:** Backend `src/`-এর সব ৪৫টি file (route, controller, service, repository, validation, middleware, config), `legacy/index.js`, `package.json`, `tsconfig.json`। Frontend-এর routing, hooks, Admin ও User Dashboard, Payment/Checkout, Order, Product, User management, Login/Register/SocialLogin, Sidebar, Home-এর product ও review component।

**যা পড়া হয়নি বা আংশিক:** Footer, Hero, Banner, WhyChooseUs, ContactUs, Subscribe, CountDown, OfferDateline, GoogleLocationMap, Blog UI, Skeleton component ও CSS file (Order/Payment/Dashboard logic-এর সাথে সম্পর্কহীন)। Login/Register-এর UI markup skim করেছি, auth logic পুরো পড়েছি। `build/` ও `dist/` শুধু secret scan ও spot-check করা হয়েছে।

**Limitation:** Project install/run করা হয়নি (node_modules, live DB, Stripe/Firebase account নেই)। তাই প্রতিটি issue দুইভাবে চিহ্নিত:

- **Confirmed (code-trace):** Source code-এ প্রমাণ আছে, কিন্তু browser-এ execute করে দেখা হয়নি।
- **Potential Risk:** Code থেকে ঝুঁকি বোঝা যায়, কিন্তু নিশ্চিত করতে DB data / deployment / runtime দেখতে হবে।

Real DB-এর data, Firebase console config, এবং Render-এ কোন backend version (`src` নাকি `legacy`) চলছে তা যাচাই করা যায়নি। Stripe সংক্রান্ত recommendation Stripe-এর documented PaymentIntent + Webhook pattern অনুসারে; এই session-এ docs নতুন করে fetch করিনি।

---

## Part 1: Project Overview

### Architecture ও Technology Stack

| Layer    | Technology                                                                                                                                                                                                             |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React 18, react-router 6, react-query 3, react-hook-form, Tailwind + daisyUI 2, chart.js, Firebase Auth (email + Google + GitHub), Stripe Elements, Firebase Hosting                                                   |
| Backend  | Express 5, TypeScript (`tsx` dev, `tsc` build), native `mongodb` driver 6 (**Mongoose নেই**), zod 4, jsonwebtoken, helmet, morgan, stripe SDK, custom in-memory rate limiter; Render-এ host (`frontend/src/config.js`) |
| Database | MongoDB collections: `products`, `orders`, `payments`, `users`, `reviews`                                                                                                                                              |
| Payment  | Stripe PaymentIntent (card only, currency hard-coded `usd`)                                                                                                                                                            |

### Authentication Flow (বাস্তবে যেমন আছে)

Firebase-এ login → frontend `PUT /users?email=...` call করে (`hooks/useToken.jsx`) → backend নিজস্ব JWT (1h) দেয় → `localStorage.accessToken` → প্রতিটি request-এ `Bearer` header। Role `users.role` field-এ থাকে এবং `requireAdmin` প্রতি request-এ DB থেকে পড়ে (এটা ভালো design)।

### Folder Structure

- `backend/src/modules/{orders,payments,products,reviews,users}` — প্রতিটিতে route → controller → service → repository → validation (পরিষ্কার layering)
- `backend/src/{config,middlewares,routes,utils}` — env (zod), DB, auth, error, rate-limit, pagination
- `backend/dist/` — compiled output, repo-তে commit করা (`.gitignore`-এ `dist/` comment করা)
- `backend/legacy/index.js` — পুরনো insecure server (Part 2, BUG-022 দেখো)
- `frontend/src/Components/{Dashboard,Home,Shared,Login}`, `Pages`, `Routes`, `hooks`, `layouts`

### Frontend–Backend Communication

প্রতিটি component সরাসরি `fetch(BASE_URL + ...)` করে। কোনো API service layer, central error handler, বা token-refresh logic নেই। Token `localStorage`-এ, প্রতিটি component নিজে header বসায়।

### Main Modules

Product (list/create/delete), Order (create/list/cancel/ship/pay), Payment (create intent), User (signup-upsert/profile/make-admin/list), Review, Admin Dashboard, User Dashboard।

### Overall Code Quality

**Backend-এর ভালো দিক:** env validation (zod), graceful shutdown, `escapeRegex` দিয়ে regex search, sort field whitelist, user list-এ password projection, pagination `max(100)`, `requireAdmin` DB-তে role check, payment complete-এ MongoDB transaction + Stripe server-side retrieve, helmet, 1mb body limit।

**Backend-এর দুর্বলতা:** validation প্রায় সর্বত্র `z.record(z.string(), z.unknown())` — মানে কার্যত কোনো validation নেই; `AnyDoc = Record<string, any>` TypeScript-এর strict mode অকার্যকর করে দিচ্ছে; Inventory, order status, refund, webhook নেই।

**Frontend-এর দুর্বলতা:** API layer নেই, pagination code ৩ জায়গায় copy-paste, কিছু component-এ error/loading state নেই, একাধিক dead/broken flow (নিচে বিস্তারিত), automated test শুধু default `App.test.js`।

**সামগ্রিক মূল্যায়ন:** Backend-এর skeleton ভালো, কিন্তু Order–Payment–Auth-এর business logic-এ এমন কয়েকটি flaw আছে যেগুলো এখন production-এ গেলে অর্থ-ক্ষতি ও account takeover সম্ভব। **Production-ready নয়।**

---

## Part 2: Critical Issues

### Issue Summary

| ID      | Severity   | Type                                     | Title                                                                          |
| ------- | ---------- | ---------------------------------------- | ------------------------------------------------------------------------------ |
| BUG-001 | Critical   | Confirmed                                | Identity প্রমাণ ছাড়াই JWT issue (যেকোনো email-এর, admin সহ)                   |
| BUG-002 | Critical   | Confirmed                                | Order create-এ client-controlled `price`, `paid`, `shipment` (mass assignment) |
| BUG-003 | Critical   | Confirmed                                | Unit price বনাম total mismatch — টাকা কাটে, কিন্তু order paid হয় না           |
| BUG-004 | High       | Confirmed                                | PaymentIntent order-এর সাথে bind নয়; client-এর amount বিশ্বাস                 |
| BUG-005 | High       | Confirmed                                | Stripe Webhook নেই; CheckoutForm failure handling ভাঙা                         |
| BUG-006 | Critical   | Confirmed                                | Admin Orders-এ সব order "Paid"; unpaid order ship করা যায়                     |
| BUG-007 | High       | Confirmed                                | `RequireAdmin` কখনো children render করে না                                     |
| BUG-008 | Critical\* | Confirmed (account আছে কি না unverified) | Login page-এ admin demo credential hard-coded                                  |
| BUG-009 | High       | Confirmed                                | Profile update সবসময় 400 দেয়                                                 |
| BUG-010 | High       | Confirmed                                | Sidebar link ও route path mismatch (404)                                       |
| BUG-011 | High       | Confirmed                                | User Dashboard ভুল endpoint; Admin chart hard-coded; Revenue নেই               |
| BUG-012 | High       | Confirmed                                | Inventory/Stock logic নেই; cancel = hard delete; refund নেই                    |
| BUG-013 | High       | Confirmed                                | `GET /users/:email` unauthenticated — PII leak                                 |
| BUG-014 | Medium     | Confirmed                                | GitHub login-এ token আসে না; render-এর সময় `navigate()`                       |
| BUG-015 | Medium     | Confirmed / Potential                    | MyOrders: crash, pagination নেই, Cancel modal দেখা যায় না                     |
| BUG-016 | Medium     | Confirmed                                | ProductDetails order logic (off-by-one, decimal truncate)                      |
| BUG-017 | Medium     | Potential Risk                           | Currency `usd` বনাম BDT-scale price                                            |
| BUG-018 | Medium     | Confirmed                                | Product/Review validation নেই; Product edit endpoint নেই                       |
| BUG-019 | Medium     | Confirmed                                | Admin "Delete User" endpoint নেই; N+1 admin check                              |
| BUG-020 | Medium     | Confirmed                                | CORS fallback, token expiry 403, refresh নেই, localStorage                     |
| BUG-021 | Medium     | Confirmed                                | DB index/timestamp সমস্যা                                                      |
| BUG-022 | Low–Medium | Confirmed / Potential                    | Secret/config hygiene, legacy server, committed `dist/`                        |
| BUG-023 | Low        | Confirmed                                | React Query misuse, unrendered JSX                                             |
| BUG-024 | Low        | Confirmed                                | Register/Review form ছোট bug                                                   |

---

### BUG-001 — Identity প্রমাণ ছাড়াই JWT issue

**Module:** Authentication · **Type:** Confirmed · **Severity:** Critical

**File Path:** `backend/src/modules/users/user.route.ts`, `user.controller.ts`, `user.service.ts`; `frontend/src/hooks/useToken.jsx`

**Problem:** `PUT /users?email=<যেকোনো email>` কোনো authentication ছাড়াই খোলা। Backend শুধু email দেখে JWT sign করে ফেরত দেয়। Admin-এর email জানা থাকলে যে কেউ admin token পায় (`requireAdmin` শুধু token-এর email দিয়ে DB-তে role দেখে)।

**Root Cause:** Firebase-এ login হলো কি না backend সেটা যাচাই করে না। Backend Firebase ID token verify করে না; client-এর দেওয়া email-ই সত্য ধরে নেওয়া হয়েছে।

**Impact:** Full account takeover — যেকোনো user-এর order দেখা, admin হয়ে product delete, user-কে admin বানানো, সব Order-Payment data access। এছাড়া একই endpoint-এ `upsert` `$set: {...data}` থাকায় যে কারও profile data overwrite করা যায় (শুধু `role/isAdmin/_id` বাদ যায়)।

**Recommended Solution:**

1. `firebase-admin` যোগ করে `verifyIdToken(idToken)` করো। Client Firebase ID token পাঠাবে (`Authorization: Bearer <idToken>`), backend verified token থেকে `email` (এবং `email_verified`) নেবে — query/body থেকে কখনো নয়।
2. Route আলাদা করো: `POST /auth/session` (token exchange)। User create-এ `$setOnInsert: { role: "user", createdAt }` ব্যবহার করো, existing user-এর data `$set` করো না।
3. Body থেকে শুধু whitelist করা field (`name`) নাও।

**Code Reference:** `user.route.ts:19`, `user.service.ts` → `signup()` (লাইন ২৩–৩৬), `user.controller.ts` → `signup`, `useToken.jsx:12-24`।

---

### BUG-002 — Order create-এ mass assignment

**Module:** Order Management · **Type:** Confirmed · **Severity:** Critical

**File Path:** `backend/src/modules/orders/order.service.ts`, `order.validation.ts`, `order.controller.ts`

**Problem:** `createOrderSchema` যেকোনো key-value গ্রহণ করে, শুধু `customer` email যাচাই হয়। `create()` পুরো body সরাসরি `insertOne`। Client নিজেই `price`, `quantity`, `shouldPay`, `paid: true`, `transactionId`, `shipment: true` পাঠাতে পারে।

**Root Cause:** Server product-এর price DB থেকে আনে না; stock/min-quantity যাচাই করে না; field whitelist নেই।

**Impact:** (ক) `price: 1` দিয়ে order করে ১ ডলারের PaymentIntent দিয়ে "পরিশোধ" দেখানো যায় (`orderAmount()` order-এর নিজের `price` field-এর সাথে মেলায়), (খ) `paid: true` দিয়ে payment ছাড়াই paid order তৈরি, (গ) অস্তিত্বহীন product/অসীম quantity-র order।

**Recommended Solution:** Body থেকে শুধু `{ productId, quantity, address, contact }` নাও (strict zod schema)। Server-এ product load করে `price` snapshot, `quantity ≥ minOrderQuantity` ও `≤ availQuantity` যাচাই, `totalAmount` হিসাব, `paid:false`, `status:"pending"`, `createdAt` নিজে set করো। Stock reservation একই MongoDB transaction-এ (BUG-012)।

**Code Reference:** `order.service.ts:36-44` (`create`), `order.validation.ts:5-10`।

---

### BUG-003 — Unit price বনাম total mismatch

**Module:** Payment / Order · **Type:** Confirmed (code-trace) · **Severity:** Critical

**File Path:** `backend/src/modules/orders/order.service.ts`, `payments/payment.service.ts`; `frontend/src/Components/Dashboard/CheckoutForm.jsx`, `Home/ProductDetails.jsx`

**Problem:** Order-এ `price` = **per-unit** এবং `shouldPay` = **total** (`ProductDetails.jsx:61-62`)। Frontend PaymentIntent তৈরি করে `shouldPay` (total) দিয়ে। কিন্তু `completePayment` তুলনা করে `intent.amount !== orderAmount(order)` যেখানে `orderAmount` পড়ে `order.price` (per-unit)। যেহেতু frontend `quantity > minOrderQuantity` (strictly) চায়, practically quantity ≥ ২ — তাই প্রায় প্রতিটি payment-এ mismatch।

**Root Cause:** `orderAmount()` ভুল field (`price ?? totalPrice ?? total ?? amount`) পড়ছে; payable total-এর জন্য একটি canonical field নেই।

**Impact:** Stripe-এ customer-এর card থেকে টাকা কেটে যায়, backend 400 "amount does not match" দেয়, order unpaid থেকে যায়। Frontend response না দেখেই "Transaction successful" toast দেখায় (BUG-005) — customer ভাবে payment হয়েছে। Refund ও dispute ঝুঁকি।

**Recommended Solution:** Order-এ server-computed `totalAmount` (minor unit, integer) রাখো এবং শুধু সেটাই `createIntent` ও `completePayment` উভয়ে ব্যবহার করো। `price ?? totalPrice ?? total ?? amount` fallback chain বাদ দাও। Frontend শুধু `orderId` পাঠাবে (BUG-004)।

**Code Reference:** `order.service.ts:11-19` (`orderAmount`), `:91`; `payment.service.ts:22-29`; `CheckoutForm.jsx:18-24`; `ProductDetails.jsx:53-68`।

---

### BUG-004 — PaymentIntent order-এর সাথে bind নয়

**Module:** Payment Management · **Type:** Confirmed · **Severity:** High

**File Path:** `backend/src/modules/payments/payment.service.ts`, `payment.validation.ts`, `orders/order.service.ts`; `frontend/.../CheckoutForm.jsx`

**Problem:** `CheckoutForm` শুধু `{ shouldPay }` পাঠায়, `orderId` নয়। Backend `amount` client থেকে নেয়, intent-এ `metadata.orderId` থাকে না। `completePayment`-এ `if (intent.metadata.orderId && ...)` শর্তসাপেক্ষ — metadata না থাকলে check skip হয়। `payments.transactionId` ও `orders.transactionId`-এ unique index নেই; duplicate check transaction-এর ভেতরে read-then-write, তাই দুটি concurrent request ভিন্ন order-এ একই intent ব্যবহার করতে পারে।

**Impact:** একই customer-এর একই amount-এর একাধিক order একটি intent-এ "paid" করা সম্ভব; client ইচ্ছামতো amount-এ intent বানাতে পারে (BUG-002 এর সাথে মিলে অর্থ-ক্ষতি)।

**Recommended Solution:** `createIntent` শুধু `orderId` নেবে, amount server-এর order থেকে আসবে (`shouldPay/amount` field বাদ)। `metadata.orderId` mandatory এবং strict equality। `payments.transactionId`-এ unique index + `orders.transactionId` partial unique index। Stripe `idempotencyKey: "pi-" + orderId` ব্যবহার করে বারবার intent তৈরি আটকাও, বা order-এর existing intent reuse করো।

**Code Reference:** `payment.service.ts:11-47`, `order.service.ts:97-107`, `database.ts:49-58`।

---

### BUG-005 — Webhook নেই; CheckoutForm failure handling ভাঙা

**Module:** Payment Management · **Type:** Confirmed · **Severity:** High

**File Path:** `backend/src/routes/index.ts` (webhook route অনুপস্থিত); `frontend/src/Components/Dashboard/CheckoutForm.jsx`

**Problem:**

- Payment নিশ্চিত হয় শুধু browser `PUT /orders/:id` call করলে। Card charge হওয়ার পর tab বন্ধ/network drop হলে order unpaid থাকে।
- `confirmCardPayment` fail হলে `paymentIntent` `undefined`; কিন্তু code `else` branch-এর পরও চলে `paymentIntent.id` পড়তে গিয়ে **TypeError** (লাইন ৮১)।
- `paymentIntent.status === "succeeded"` যাচাই নেই (`requires_action` হতে পারে)।
- `PUT /orders/:id`-এর response check ছাড়াই `toast.success("Transaction successful")` (লাইন ৮৬–৯৮)।
- `createPaymentMethod` আলাদা call করা হয় যা অপ্রয়োজনীয় (লাইন ৪৬–৫২)।
- `useEffect` প্রতিবার নতুন PaymentIntent বানায় (React StrictMode-এ dev-এ দুইবার)।

**Recommended Solution:** `POST /webhooks/stripe` যোগ করো (`express.raw({type:'application/json'})` `express.json()`-এর **আগে** mount, `stripe.webhooks.constructEvent` দিয়ে signature verify, `payment_intent.succeeded` ও `payment_intent.payment_failed` handle)। Order paid-mark logic একটি shared function-এ রাখো যেটা webhook ও `PUT /orders/:id` উভয়ে ব্যবহার করে (idempotent)। Frontend শুধু `status === 'succeeded'` হলে এবং server confirm করলে success দেখাবে।

**Code Reference:** `CheckoutForm.jsx:46-99`, `app.ts:18` (global `express.json()`)।

---

### BUG-006 — Admin Orders-এ সব order "Paid"

**Module:** Order Management / Admin Dashboard · **Type:** Confirmed · **Severity:** Critical

**File Path:** `frontend/src/Components/Dashboard/ManageAllOrders/ManageAllOrdersRow.jsx`; `backend/src/modules/orders/order.service.ts`

**Problem:** `const isPaid = paid || shouldPay > 0;` — `shouldPay` প্রতিটি order-এ > 0, তাই সব order "Paid" দেখায় ও "Pending → ship" button আসে। "Cancel" button (unpaid branch) কখনো render হয় না। Backend `markShipment` order paid কি না যাচাই করে না, এবং `shipment` শুধু boolean।

**Impact:** Admin না জেনে অপরিশোধিত order ship করে ফেলতে পারে — সরাসরি আর্থিক ক্ষতি।

**Recommended Solution:** Frontend: `const isPaid = paid === true`। Backend `markShipment`: `{ _id, paid: true, status: "processing" }` filter দিয়ে atomic `updateOne`, না মিললে 409। দীর্ঘমেয়াদে `status` enum ও transition map (Part 3, Order)।

**Code Reference:** `ManageAllOrdersRow.jsx:53`, `order.service.ts:58-66`।

---

### BUG-007 — `RequireAdmin` কখনো children render করে না

**Module:** Authentication / Frontend · **Type:** Confirmed (static) · **Severity:** High

**File Path:** `frontend/src/Components/Login/RequireAdmin.jsx`, `hooks/useAdmin.jsx`

**Problem:** `if (admin) return <Navigate to="/admin/dashboard" />; if (!admin) return <Navigate to="/dashboard" />; return children;` — দুই branch-ই redirect, `return children` unreachable। `/admin/dashboard` route নিজেই `RequireAdmin`-এর ভেতরে, তাই admin নিজের route-এ redirect হয় এবং `<Navigate>` কিছু render করে না — **Admin Panel blank (বা loop)** হওয়ার কথা। এছাড়া `useAdmin`: (ক) `.catch` নেই, request fail করলে `adminLoading` চিরকাল `true` → অনন্ত Loading; (খ) `localStorage.accessToken` পড়ে, কিন্তু token আসে `useToken` থেকে — race হলে `Bearer null` → 403 → admin=false।

**Impact:** Admin dashboard অ্যাক্সেস অনির্ভরযোগ্য। (Security দিকটা ঠিক আছে — আসল enforcement backend-এ।)

**Recommended Solution:** `if (!user) → /login; if (!admin) → /dashboard; return children;`। Admin status একবার (AuthContext বা react-query cache) fetch করো, `try/catch` + error state দাও, token না থাকলে request-ই পাঠিও না। Runtime-এ browser-এ যাচাই করা উচিত।

**Code Reference:** `RequireAdmin.jsx:21-29`, `useAdmin.jsx:8-28`।

---

### BUG-008 — Login page-এ admin demo credential

**Module:** Authentication · **Type:** Confirmed in source; Firebase-এ account আছে কি না **যাচাই করা যায়নি** · **Severity:** Critical (যদি account থাকে)

**File Path:** `frontend/src/Pages/Login.jsx`

**Problem:** `admin@computermanufacturer.com` / `Admin123` এবং user credential UI-তে "fill" button সহ দেখানো হয়। Production-এ এই account থাকলে যে কেউ admin।

**Recommended Solution:** Production build থেকে এই block সরাও (`NODE_ENV` guard বা পুরোপুরি delete)। Account থাকলে এখনই password পরিবর্তন করে real admin আলাদা account-এ নাও।

**Code Reference:** `Login.jsx:23-36`।

---

### BUG-009 — Profile update সবসময় 400

**Module:** User Management · **Type:** Confirmed · **Severity:** High

**File Path:** `frontend/src/Components/Dashboard/MyProfile.jsx`, `backend/src/modules/users/user.validation.ts`

**Problem:** Frontend `{education, address, contact, linkedIn, portfolio}` পাঠায়। Backend `profileSchema` `.strict()` এবং শুধু `education, address, contact, linkedIn, faceBook, hobby` মানে। `portfolio` unknown key → zod error → 400। UI-তে `faceBook/hobby` নেই।

**Impact:** কোনো user (admin সহ) profile save করতে পারে না — feature পুরোপুরি ভাঙা।

**Recommended Solution:** একটি contract ঠিক করো (`portfolio` যোগ বা frontend-এ `faceBook/hobby`), field-গুলোয় string + max length দাও (`z.string().trim().max(200)`), `contact`-এ phone regex।

**Code Reference:** `MyProfile.jsx:36-42`, `user.validation.ts:16-25`।

---

### BUG-010 — Sidebar link ও route path mismatch

**Module:** Frontend UI / Routing · **Type:** Confirmed · **Severity:** High

**File Path:** `frontend/src/Components/Shared/DashboardSidebar.jsx`, `Routes/AppRoutes.jsx`

**Problem:** Sidebar: `/dashboard/my-orders`, `/dashboard/add-review`। Route: `myOrders`, `addReview`। User-এর "My Orders" ও "Add A Review" link NotFound page-এ যায়। (Order-এর "pay" button `/dashboard/payment/:id`-এ ঠিকই যায়, কিন্তু My Orders-এ সাইডবার থেকে পৌঁছানো যায় না।)

**Recommended Solution:** Route path kebab-case করো (`my-orders`, `add-review`) অথবা sidebar মেলাও; path constant এক জায়গায় রাখো।

**Code Reference:** `DashboardSidebar.jsx:81-90`, `AppRoutes.jsx:103-105`।

---

### BUG-011 — Dashboard Statistics ভুল / নকল

**Module:** Dashboard · **Type:** Confirmed · **Severity:** High

**File Path:** `frontend/src/Components/Dashboard/UserDashboard/UserStatsCards.jsx`, `AdminDashboard/BarChart.jsx`, `AdminStatsCards.jsx`, `AdminDashboard.jsx`, `UserDashboard.jsx`

**Problem:**

- **User Dashboard** `GET /orders` call করে — এটা admin-only; সাধারণ user 403 পায়, `meta.total` undefined → "Total Orders" সবসময় **0**। সঠিক endpoint `GET /order?customer=<email>`।
- "Total Reviews" সব user-এর মোট review (`/reviews`), নিজের নয়।
- **Admin BarChart** hard-coded data (`Feb–May: [10,7,10,15]` ইত্যাদি) — "Monthly overview of registrations, orders and reviews" লেখা থাকলেও real data নয়।
- **Revenue, Paid/Unpaid, Pending shipment** — কোনো stat নেই (Backend-এ stats endpoint নেই)।
- Admin stats ৪টি list endpoint call করে শুধু `meta.total`-এর জন্য — প্রতিবার ১০টি full order ও user document (PII সহ) নামে। কোনো `isError` state নেই।
- `<PageTitle ... />;` শুধু expression, return/render হয় না — title সেট হয় না (দুই dashboard-এই)।
- Calendar "view your schedule" বলে, কিন্তু কিছুই করে না।

**Recommended Solution:** Backend-এ `GET /admin/stats` (admin-only) — MongoDB `$facet` aggregation: totalOrders, paidOrders, revenue (`$sum` paid `totalAmount`), customers, products, monthly orders/revenue (`$group` by `createdAt` month)। `GET /me/stats` user-এর জন্য। Frontend শুধু এই endpoint ব্যবহার করবে, loading/error/empty state সহ। Chart real data থেকে।

**Code Reference:** `UserStatsCards.jsx:7-20`, `BarChart.jsx:63-95`, `AdminStatsCards.jsx:12-35`, `AdminDashboard.jsx:9`।

---

### BUG-012 — Inventory/Stock, Order Status, Cancel, Refund

**Module:** Inventory / Order · **Type:** Confirmed (absence verified by grep) · **Severity:** High

**File Path:** `backend/src/modules/orders/*`, `products/*`

**Problem:**

- Backend-এ `availQuantity`/`minOrderQuantity` কোথাও ব্যবহৃত নয় — order হলে stock কমে না, cancel হলে ফেরত আসে না। Stock check শুধু frontend-এ (bypass করা যায়)। Overselling নিশ্চিত।
- Order status শুধু দুটি boolean (`paid`, `shipment`) — Pending/Processing/Shipped/Delivered/Cancelled নেই; transition validation নেই; Delivered ধাপ নেই।
- `DELETE /order/:id` = **hard delete**, order history হারায়। Paid order কখনো cancel হয় না (admin-ও না), refund flow নেই — Stripe-এ টাকা কেটে অর্ডার আটকে যায়।
- Shipping charge, tax, discount, invoice — কিছুই implement করা নেই (total = price × qty)।
- `createdAt/updatedAt` order-এ নেই।

**Recommended Solution (existing architecture রেখে):** Order-এ `status` enum ও `statusHistory[]`, `createdAt`। Order create ও cancel MongoDB transaction-এ: `products.updateOne({_id, availQuantity: {$gte: qty}}, {$inc: {availQuantity: -qty}})` — `matchedCount===0` হলে 409 (race-safe)। Cancel = `status:"cancelled"` (delete নয়) + stock `$inc` ফেরত; paid হলে `stripe.refunds.create({payment_intent})` ও `payments`-এ refund record। Transition map: `pending→paid→processing→shipped→delivered`, `pending|paid→cancelled`।

**Code Reference:** `order.service.ts:46-66` (cancel, markShipment), `order.repository.ts:68-69`, `grep availQuantity backend/src` → কোনো ফল নেই।

---

### BUG-013 — `GET /users/:email` unauthenticated

**Module:** Customer Management / Security · **Type:** Confirmed · **Severity:** High

**File Path:** `backend/src/modules/users/user.route.ts`, `user.repository.ts`

**Problem:** Route-এ `verifyJWT` নেই। যে কেউ যেকোনো email দিয়ে address, contact, role, education ইত্যাদি পায় (projection শুধু password-সংক্রান্ত field বাদ দেয়)। `GET /users/admin/:email` যেকোনো logged-in user দিয়ে অন্য কারো admin status জানা যায় (Low)।

**Recommended Solution:** `verifyJWT` + `requireOwnerOrAdmin(req, email)`; response-এ allow-list projection। `useAdmin`-এর জন্য `GET /me` (token থেকে email) বানাও, যা `{role}` ফেরত দেয়।

**Code Reference:** `user.route.ts:17`, `user.repository.ts:53-68`।

---

### BUG-014 — GitHub login-এ token নেই; render-এ `navigate()`

**Module:** Authentication · **Type:** Confirmed · **Severity:** Medium

**File Path:** `frontend/src/Components/Login/SocialLogin.jsx`, `hooks/useToken.jsx`

**Problem:** `useToken(googleUser, githubUser)` — hook শুধু প্রথম argument নেয় (`user?.user?.email`)। GitHub login করলে `googleUser` undefined → token আসে না → পুরনো/ভুল token। `navigate(from)` render-এর সময় সরাসরি call হয় (token আসার **আগেই**) → dashboard-এ গিয়ে প্রথম request `Bearer null`। `useToken` fail হলে `localStorage`-এ literal string `"undefined"` বসে। `<Loading />;` return করা হয় না।

**Recommended Solution:** `useToken(googleUser || githubUser)`; navigate শুধু `useEffect`-এ token পেলে; token না এলে localStorage-এ কিছু সেট করবে না; একটি `AuthProvider`-এ Firebase user → token exchange → role সব একসাথে handle করো (BUG-001-এর fix-এর সাথে)।

**Code Reference:** `SocialLogin.jsx:25-33`, `useToken.jsx:7-27`।

---

### BUG-015 — MyOrders সমস্যা

**Module:** User Dashboard / Order · **Type:** Confirmed (1, 2) / Potential (3) · **Severity:** Medium

**File Path:** `frontend/src/Components/Dashboard/MyOrders.jsx`, `OrderDeleteModal.jsx`

**Problem:**

1. `console.log("orders: ", orders?.data[0])` — error response (`{message}`) এলে `orders.data` undefined, `undefined[0]` → **TypeError, white screen** (403/401-এর পথেও)। এছাড়া order (ঠিকানা, ফোন সহ) console-এ লগ হয়।
2. `page/limit` পাঠানো হয় না — backend default `limit=10`; ১০টির বেশি order থাকলে বাকিগুলো **দেখাই যায় না**।
3. Delete button শুধু state সেট করে; `OrderDeleteModal` daisyUI checkbox-toggle ধরনের (`modal-toggle`), কিন্তু কোনো `label htmlFor` দিয়ে checkbox check হয় না — modal দেখা না যাওয়ার সম্ভাবনা বেশি। Browser-এ যাচাই দরকার।
4. Token expire হলে শুধু এই component handle করে (signOut); বাকি component silent fail।

**Recommended Solution:** `console.log` মুছো, `orders?.data?.[0]`। Pagination যোগ করো (অন্য table-এর মতো)। Modal-কে controlled React state (`open={!!deleteOrder}`) বানাও। Central `apiFetch` wrapper-এ 401 handling।

**Code Reference:** `MyOrders.jsx:25,42,111-113`, `OrderDeleteModal.jsx:26-30`।

---

### BUG-016 — ProductDetails order logic

**Module:** Order / Frontend · **Type:** Confirmed · **Severity:** Medium

**File Path:** `frontend/src/Components/Home/ProductDetails.jsx`

**Problem:**

- `quantity > parseInt(minOrderQuantity)` (strict) — ঠিক minimum quantity দিলে "less than minimum" error। `quantity` state শুরুতে `0` অথচ input-এ default `minOrderQuantity` দেখায় — mismatch।
- `parseInt(price)` দশমিক কেটে দেয় (`49.99 → 49`); price DB-তে string (AddAProduct number input string পাঠায়)।
- Server response `data.acknowledged` না হলে কিছুই দেখায় না (429, 403, 400 সব silent)। Double-click-এ দুটি order। Order সফল হলে Payment page-এ redirect নেই।
- `product` load/error state নেই; product না এলে `NaN` দিয়ে compare।

**Recommended Solution:** `quantity >= min`, state-এ initial = min, submit-এ button disable, error toast, সফল হলে `navigate('/dashboard/payment/' + insertedId)`। Price/total frontend-এ শুধু display; order create backend-এ হিসাব হবে (BUG-002)।

**Code Reference:** `ProductDetails.jsx:10,53-68,86-90`।

---

### BUG-017 — Currency: `usd` বনাম BDT-scale price

**Module:** Payment · **Type:** Potential Risk (DB data দেখা যায়নি) · **Severity:** Medium

**File Path:** `backend/.../payment.service.ts`, `order.service.ts`; `frontend/src/assets/data/products.json` (unused seed)

**Problem:** Stripe currency hard-coded `usd`, UI সর্বত্র `$`। কিন্তু seed file-এ price যেমন `149500` (RTX 3080), min order `5` — এটি BDT স্কেলের দাম মনে হয়। DB-তে একই মান থাকলে customer-কে **$149,500 × quantity** charge করা হবে; backend-এর সীমা `999999.99` পেরোলে order-ই pay করা যাবে না।

**Recommended Solution:** Business-এর আসল currency ঠিক করো; price field integer minor unit (`priceMinor`) + `currency` field; Stripe currency config থেকে। দাম DB-তে যাচাই করো।

**Code Reference:** `payment.service.ts:40-45`, `order.service.ts:91`।

---

### BUG-018 — Product/Review validation নেই; Product edit নেই

**Module:** Product Management / Reviews · **Type:** Confirmed · **Severity:** Medium

**File Path:** `backend/src/modules/products/product.validation.ts`, `reviews/review.validation.ts`, `frontend/.../AddAProduct.jsx`

**Problem:** `productSchema`/`reviewSchema` = যেকোনো object। Admin ভুল করে (বা compromised token দিয়ে) negative price, string quantity, অতিরিক্ত field দিতে পারে। `AddAProduct` number input-এর মান **string** হিসেবে পাঠায় (`valueAsNumber` নেই) → DB-তে `"price": "49.99"`। Review-এ `ratings` যাচাই নেই (যেকোনো মান), একজন বহুবার review দিতে পারে, review কোনো product/order-এর সাথে যুক্ত নয় (verified purchase নেই)। Product **edit (PUT/PATCH) endpoint নেই** — দাম/স্টক পরিবর্তন করতে delete + re-add করতে হয়, এবং delete করলে পুরনো order-এর `product` reference ঝুলে যায়। `category`/`brand` search করা হয়, অথচ product form-এ এই field নেই।

**Recommended Solution:** Strict zod schema (`name`, `price` positive number, `availQuantity`/`minOrderQuantity` int, `img` URL, `category`, `brand`, `description` max length); `PATCH /products/:id` (admin); soft-delete (`isActive:false`)। Review: `rating` int 1–5, `productId`, unique `(customer, productId)` index।

**Code Reference:** `product.validation.ts:3-5`, `review.validation.ts:3-5`, `AddAProduct.jsx:37-44`, `product.repository.ts:16-18`।

---

### BUG-019 — Admin "Delete User" endpoint নেই; N+1 admin check

**Module:** Admin Management · **Type:** Confirmed · **Severity:** Medium

**File Path:** `frontend/.../MakeAdmin/AdminPanel.jsx`, `backend/.../user.route.ts`

**Problem:** Frontend `DELETE /users/:id` call করে; backend-এ এমন route নেই → সবসময় 404 ("Route not found") → "Failed to delete user"। প্রতিটি table row `useAdmin(user)` দিয়ে আলাদা `GET /users/admin/:email` পাঠায় (১০টি row = ১০টি extra request), অথচ `GET /users` response-এ `role` আছেই। Demote (admin সরানো) বা নিজেকে demote থেকে বাঁচানোর logic নেই।

**Recommended Solution:** `user.role` সরাসরি ব্যবহার করো, `useAdmin` row থেকে বাদ। Delete চাইলে `DELETE /users/:id` (admin-only, নিজেকে/শেষ admin-কে মুছা নিষিদ্ধ, বা soft-disable), না চাইলে button সরাও।

**Code Reference:** `AdminPanel.jsx:11,67`।

---

### BUG-020 — CORS, token expiry ও storage

**Module:** Authentication / API Security · **Type:** Confirmed · **Severity:** Medium

**File Path:** `backend/src/app.ts`, `config/env.ts`, `middlewares/auth.middleware.ts`

**Problem:**

- `CLIENT_URL` optional; unset থাকলে `cors({origin: true})` — যেকোনো origin।
- Expired/invalid token-এ `403` (উচিত `401`) — frontend expiry আর forbidden আলাদা করতে পারে না।
- Token ১ ঘণ্টার, refresh নেই; নতুন token শুধু login-এর সময় আসে → ১ ঘণ্টা পর `MyOrders` ছাড়া সব component silently ব্যর্থ।
- JWT `localStorage`-এ (XSS হলে চুরি) — Medium।
- `error.middleware` `process.env.NODE_ENV` ব্যবহার করে, validated `env` নয়; non-production-এ 500 error-এর পূর্ণ message client-এ যায়।

**Recommended Solution:** `CLIENT_URL` mandatory করো (production-এ), multiple origin allow-list। `verifyJWT`-এ `TokenExpiredError → 401`। Frontend-এ `apiFetch` wrapper: 401 হলে Firebase `getIdToken(true)` দিয়ে নতুন backend token নাও, retry। দীর্ঘমেয়াদে httpOnly cookie।

**Code Reference:** `app.ts:17`, `env.ts:23`, `auth.middleware.ts:44-46`।

---

### BUG-021 — Database index, timestamp ও query

**Module:** Database · **Type:** Confirmed · **Severity:** Medium

**File Path:** `backend/src/config/database.ts`, `orders/order.repository.ts`, `products/product.repository.ts`, `frontend/src/Pages/AllProduct.jsx`

**Problem:**

- `users.email` index **unique নয়** + signup `upsert` → race-এ duplicate user সম্ভব; কোড `findOne({email})` ধরে নেয় একজনই।
- `payments.transactionId`, `orders.transactionId`, `orders.createdAt`, `products` কোনো index নেই; `$regex ... "i"` সার্চ collection scan করে।
- `products`, `orders`, `payments`-এ `createdAt` set হয় না। `AllProduct` `sortBy=createdAt` পাঠায় — field নেই, তাই sort কার্যত অকার্যকর ("Newest" মিথ্যা)। Order list সর্টও `_id` fallback।
- Admin Orders search placeholder "customer or product", কিন্তু backend `customer` ও `transactionId`-এ search করে — product name-এ নয়।
- `payments`-এ `...payment` (client body) spread হয়; unknown field DB-তে ঢোকে।
- Orders-এ product snapshot (name/price/img) আছে, কিন্তু `product` field ObjectId না string — type অসামঞ্জস্য।

**Recommended Solution:** `users.email` unique, `payments.transactionId` unique, `orders` `{customer:1, createdAt:-1}`, `{status:1, createdAt:-1}`; products-এ text index। সব insert-এ `createdAt/updatedAt` server-এ। `payment` record build করার সময় body spread বাদ দাও।

**Code Reference:** `database.ts:49-58`, `order.service.ts:136-146`, `AllProduct.jsx` (`sortBy: "createdAt"`)।

---

### BUG-022 — Secret/config hygiene, legacy server

**Module:** DevOps / Security · **Type:** Confirmed (1–3) / Potential (4) · **Severity:** Low–Medium

**Problem:**

1. imgbb API key `b81832e4…` সরাসরি `AddAReview.jsx`-এ hard-coded (ও bundle-এ); `AddAProduct` env ব্যবহার করে — অসামঞ্জস্য। Client-side upload key মূলত exposed থাকে; তাই **rotate** করো ও ভবিষ্যতে server-side signed upload বিবেচনা করো। Review-এ upload fail হলে কোনো error message নেই।
2. Build bundle-এ Stripe `pk_test_...` — build পুরনো (Oct 2026) হতে পারে, তবু production-এ live key-এর build নিশ্চিত করো। (Firebase web key public হওয়ার কথা, সমস্যা নয়; Firebase Auth-এ authorized domain সীমিত রাখো।)
3. `backend/dist/` commit করা (`.gitignore`-এ comment) — `src` থেকে পিছিয়ে পড়তে পারে। `dist/`-এর ৩টি file spot-check-এ `src`-এর সাথে মিল ছিল।
4. `backend/legacy/index.js` insecure (`POST /order` auth ছাড়া, `PUT /orders/:id` যেকোনো user paid করতে পারে, admin check নেই, `shouldPay * 100` সরাসরি)। এটি Render-এ deploy আছে কি না **যাচাই করা যায়নি**; থাকলে Critical। এছাড়া `ObjectId(id)` `new` ছাড়া — mongodb v6-এ কাজই করবে না।
5. `.env` file ZIP-এ নেই (ভালো); কোনো `sk_` বা MongoDB URI পাওয়া যায়নি।

**Recommended Solution:** `legacy/` মুছো/archive করো; `dist/` gitignore; imgbb key rotate; CI-তে secret scan; Render-এ কোন entrypoint চলছে নিশ্চিত করো।

---

### BUG-023 — React Query misuse, unrendered JSX

**Module:** Frontend · **Type:** Confirmed · **Severity:** Low

**Problem:** `AddAProduct` ও `AddAReview` `useQuery("products"/"reviews", () => { fetch(...) })` — braces আছে কিন্তু `return` নেই, তাই query `undefined` ফেরত দেয়; একই key Home/AdminStats ব্যবহার করে → cache-এ `undefined` বসতে পারে, অপ্রয়োজনীয় request ও Loading flash। `Sidebar`-এ `<DashboardSidebarSkeleton />;` ও `SocialLogin`-এ `<Loading />;` render হয় না। Pagination logic তিনটি component-এ copy-paste (Products, Orders, Users)। কোনো query-তে `staleTime` নেই; mutation-এর পর `invalidateQueries` নেই (Admin stats পুরনো থাকে)।

**Recommended Solution:** অপ্রয়োজনীয় `useQuery` মুছো; query key factory (`['products', params]`); `usePagination`/`<Pagination>` shared component; `apiFetch` + custom hooks (`useOrders`, `useProducts`)।

---

### BUG-024 — Register ও Review form-এর ছোট bug

**Module:** Authentication / Reviews · **Type:** Confirmed · **Severity:** Low

**Problem:** Register: `name` শুধু Firebase `displayName`-এ যায়; backend `users`-এ শুধু `{email}` তাই Manage Users-এ নাম খালি। `sendEmailVerification` পাঠানো হয়, কিন্তু verify না করেই login/JWT পাওয়া যায় (backend `email_verified` দেখে না)। `onSubmit`-এ createUser ও useToken দুটিই `navigate` করে (double navigation)। AddAReview: `useForm({ value })` ভুল key (হবে `defaultValues`), `user?.name` (Firebase-এ `displayName`) — name prefill কাজ করে না; review `customerName` server-এ token থেকে নেওয়া উচিত।

**Recommended Solution:** BUG-001 fix-এর সময় verified Firebase token থেকে `name/email_verified` সংরক্ষণ করো; `email_verified` না হলে order/payment বন্ধ রাখো।

---

## Part 3: Module-wise Audit

### Dashboard

- **Bugs:** BUG-011 (ভুল endpoint, hard-coded chart, PageTitle)।
- **Missing:** Revenue/Paid-Unpaid/Pending/Low-stock cards, date-wise/monthly/yearly stats, Recent Orders; error ও empty state।
- **Improvement:** `GET /admin/stats` + `GET /me/stats` (single aggregation), `staleTime` ও `invalidateQueries`। Dashboard এখন ১ ঘণ্টা পর token expire-এ চুপচাপ 0 দেখায়।

### Payment

- **Bugs:** BUG-003, 004, 005, 017।
- **Positive:** Server-side `paymentIntents.retrieve`, status/currency/amount যাচাই, transaction + duplicate-intent check — ভিত্তি ভালো।
- **Missing:** Webhook, refund, payment `status`/failure record (`payments`-এ শুধু success), idempotency, receipt/invoice, `/payments` admin history, `createdAt`।

### Order

- **Bugs:** BUG-002, 003, 006, 012, 015, 016।
- **Missing:** status enum, order number (Order ID শুধু Mongo `_id`), shipping/tax/discount, invoice, order detail page, admin order detail/filters/date sort, customer cancel-reason, notifications।

### Product

- **Bugs:** BUG-018, 021 (`createdAt`)। `GET /products/:id` public নেই — `ProductDetails` login ছাড়া দেখা যায় না (`/product/purchase/:id` verifyJWT)। সার্চ-এ category/brand আছে কিন্তু data নেই।
- **Missing:** Edit, categories, multiple images, SKU, low-stock alert।

### Inventory

- সম্পূর্ণ অনুপস্থিত (BUG-012): decrement/restore, reservation, low-stock, stock history।

### Authentication

- **Bugs:** BUG-001, 007, 008, 014, 020, 024।
- **Missing:** Firebase Admin verification, refresh strategy, email-verified enforcement, logout-এ server-side কিছু নেই, "Forgot password" link `/forgot-password` route নেই (`Login.jsx:197` → NotFound)।

### User / Customer Management

- BUG-009, 013, 019। `GET /users` response-এ `data` (address/contact সহ) — admin-only ঠিক আছে। User disable/delete, order history per customer নেই।

### Admin Management

- Promote আছে (`PUT /users/admin/:id`); demote/audit log নেই; একজন admin আরেক admin-কে ছাড়া কিছু করতে পারে না — মানে প্রথম admin DB-তে manual বসাতে হয় (ঠিক আছে, document করো)।

### API

- সব route ফাইল পর্যালোচিত; Part 4-এর table দেখো। Response shape অসামঞ্জস্য: কিছু `{success,message,data,meta}`, কিছু raw Mongo result (`insertedId`, `acknowledged`, `modifiedCount`) — frontend সরাসরি Mongo internals-এর উপর নির্ভরশীল।

### Database

- BUG-021। Native driver ধরে audit: `ObjectId` যাচাই `objectId()` helper দিয়ে ভালো; `withTransaction` replica set/Atlas দরকার (আপনার Atlas URI থাকায় সম্ভবত ঠিক — যাচাই করা যায়নি)। Schema validation (`$jsonSchema`) বা zod-based model নেই।

### Frontend UI

- Responsive Tailwind/daisyUI ভালো, skeleton component আছে। সমস্যা: Admin table-এ `isFetching` হলেই skeleton (পাতা বদলালে flicker), `ManageAllOrders`-এ price/date/address/transaction column নেই, Blog content web-development সংক্রান্ত (computer hardware নয়), Home-এর "Annual Revenue 10316200" ও "Happy Clients" static সংখ্যা (`AllData.js`) — বাস্তব data নয়, ভুল তথ্য প্রদর্শন।

---

## Part 4: API Audit Report

Backend-এর সব route (`src/routes/index.ts` ও প্রতিটি `*.route.ts`) পর্যালোচিত। Auth কলামে: **Public** = কোনো middleware নেই।

| API Endpoint                    | Method | Auth        | Issue                                                                                                     | Severity | Recommendation                                                                                                               |
| ------------------------------- | ------ | ----------- | --------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `/users?email=`                 | PUT    | **Public**  | Identity proof ছাড়া JWT issue; query-তে email (log-এ PII); upsert-এ arbitrary field overwrite (BUG-001)  | Critical | `POST /auth/session` + Firebase `verifyIdToken`; `$setOnInsert` role=user                                                    |
| `/order`                        | POST   | JWT         | Body অবাধে `insertOne`: price/paid/shipment client-controlled; stock যাচাই নেই (BUG-002)                  | Critical | Strict schema `{productId, quantity, address, contact}`; server-side pricing + stock `$inc` transaction; `201` + `{orderId}` |
| `/orders/:id`                   | PUT    | Owner/Admin | `completePayment`: unit-price বনাম total mismatch; intent order-এ bound নয়; naming অস্পষ্ট (BUG-003/004) | Critical | `POST /orders/:id/payment/confirm` (idempotent) + Stripe webhook; `totalAmount` ব্যবহার                                      |
| `/order/:id`                    | PUT    | Admin       | Ship করার সময় paid/status যাচাই নেই; method দিয়ে action বোঝা যায় না (BUG-006)                          | Critical | `PATCH /orders/:id/status` `{status}` + transition map; filter `{paid:true}`                                                 |
| `/create-payment-intent`        | POST   | JWT         | `amount/shouldPay` client থেকে; `orderId` optional; idempotency নেই; root-এ mount (BUG-004)               | High     | `POST /orders/:id/payment-intent` — amount সবসময় DB থেকে; `idempotencyKey`                                                  |
| `/webhooks/stripe`              | POST   | Signature   | **অনুপস্থিত** (BUG-005)                                                                                   | High     | Raw body + `constructEvent`; `payment_intent.succeeded/failed`, `charge.refunded`                                            |
| `/users/:email`                 | GET    | **Public**  | PII leak (BUG-013)                                                                                        | High     | `verifyJWT` + owner/admin; `GET /me`                                                                                         |
| `/order/:id`                    | DELETE | Owner/Admin | Hard delete; stock restore/refund নেই; paid cancel অসম্ভব (BUG-012)                                       | High     | `POST /orders/:id/cancel` → status=cancelled, stock ফেরত, প্রয়োজনে Stripe refund                                            |
| `/users/:email`                 | PUT    | Owner/Admin | Frontend-এর `portfolio` key-তে সবসময় 400 (BUG-009)                                                       | High     | Contract মেলাও; field-wise length validation                                                                                 |
| `/users/:id`                    | DELETE | —           | Frontend call করে, backend-এ **নেই** (BUG-019)                                                            | Medium   | বানাও (soft-disable, self/last-admin protection) নয়তো UI সরাও                                                               |
| `/products`                     | POST   | Admin       | যেকোনো body; string number; category/brand নেই (BUG-018)                                                  | Medium   | Strict zod, `createdAt`, number coercion                                                                                     |
| `/products/:id`                 | PATCH  | —           | **অনুপস্থিত** — edit/stock adjust করা যায় না                                                             | Medium   | Admin `PATCH` (price, availQuantity, minOrderQuantity …)                                                                     |
| `/products/:id`                 | DELETE | Admin       | Hard delete পুরনো order reference ভাঙে                                                                    | Medium   | Soft delete `isActive:false`                                                                                                 |
| `/product/purchase/:purchaseId` | GET    | JWT         | `/product` বনাম `/products` অসামঞ্জস্য; product detail দেখতে login লাগে                                   | Low      | Public `GET /products/:id`; পুরনো route deprecate                                                                            |
| `/reviews`                      | POST   | JWT         | Validation নেই, rating unchecked, duplicate, product-এর সাথে link নেই (BUG-018)                           | Medium   | `{productId, rating 1–5, comment}` + unique index                                                                            |
| `/reviews`                      | GET    | Public      | ঠিক আছে; শুধু default `limit=10`                                                                          | Low      | Product-wise filter যোগ                                                                                                      |
| `/users/admin/:email`           | GET    | JWT         | যেকোনো user অন্যের admin status দেখে; row-wise N+1 (BUG-019)                                              | Low      | `GET /me` → `{role}`                                                                                                         |
| `/users/admin/:id`              | PUT    | Admin       | Demote নেই; audit log নেই                                                                                 | Low      | `PATCH /users/:id/role` `{role}` + audit                                                                                     |
| `/users`                        | GET    | Admin       | ঠিক; কিন্তু dashboard শুধু count-এর জন্য পুরো page আনে                                                    | Low      | `GET /admin/stats`                                                                                                           |
| `/orders`                       | GET    | Admin       | Search `customer/transactionId`-এ (UI বলে product); `createdAt` sort কার্যকর নয়; status filter নেই       | Low      | status/date/paid filter, `createdAt` set করো                                                                                 |
| `/order`                        | GET    | JWT         | `customer` query অপ্রয়োজনীয় (token-ই যথেষ্ট); frontend pagination ব্যবহার করে না (BUG-015)              | Low      | `GET /me/orders?page=`                                                                                                       |
| `/order/:id`                    | GET    | Owner/Admin | ঠিক                                                                                                       | —        | Response shape standardize                                                                                                   |
| `/products`                     | GET    | Public      | Regex search index ছাড়া; `sortBy=createdAt` no-op                                                        | Low      | Text index, `createdAt`                                                                                                      |
| `/`                             | GET    | Public      | Health text; `/health` বানাও (DB ping)                                                                    | Low      | `GET /health`                                                                                                                |

**সাধারণ API পর্যবেক্ষণ:** (১) Response shape মিশ্র: `{success,message,data,meta}` বনাম raw Mongo result (`acknowledged`, `insertedId`, `modifiedCount`) — frontend Mongo internals-এ বাঁধা। সব response `{success, data}`/`{success, message}` করো। (২) `PUT` দিয়ে signup/payment/ship — HTTP verb semantic ভুল; `POST`/`PATCH` ব্যবহার করো। (৩) Status code: `verifyJWT` expired-এ 403, কিছু controller `{message}` (success ছাড়া) ফেরত দেয় (`orderController.myOrders` 403)। (৪) Error response-এ `success:false` থাকলেও frontend অনেক জায়গায় `res.ok` দেখে না।

---

## Part 5: Security Audit

### Authentication

- **S-1 (Critical)** Identity যাচাই ছাড়া JWT — BUG-001।
- **S-2 (Critical\*)** Login page-এ admin credential — BUG-008।
- **S-3 (Medium)** Email verification enforce হয় না; token refresh নেই; JWT `localStorage`-এ; expired token 403 — BUG-020/024।
- **S-4 (Medium)** GitHub login token flow ভাঙা, `"undefined"` string storage — BUG-014।

### Authorization

- **S-5 (Critical)** Backend `markShipment` paid না দেখেই ship — BUG-006।
- **S-6 (High)** `GET /users/:email` Public — BUG-013।
- **S-7 (Low)** যেকোনো user অন্যের admin status দেখতে পারে।
- **ভালো দিক:** `requireAdmin` প্রতি request-এ DB role দেখে; order/ profile-এ `requireOwnerOrAdmin`; `myOrders`-এ email token-এর সাথে মেলানো হয়; user list-এ password projection।

### Payment Security

- **S-8 (Critical)** Client-controlled price/paid — BUG-002।
- **S-9 (High)** Intent order-এ bind নয়, duplicate/concurrency unique index ছাড়া — BUG-004।
- **S-10 (High)** Webhook নেই; frontend success দেখায় সার্ভার confirm ছাড়া — BUG-005।
- **S-11 (Medium)** Currency/amount scale ঝুঁকি — BUG-017।
- **ভালো দিক:** Stripe server-side `retrieve`; `status==='succeeded'`, currency, amount, customer email যাচাই; transaction; Stripe secret শুধু backend-এ; card data সরাসরি Stripe Elements-এ (PCI scope কম)।

### Input Validation

- **S-12 (Medium)** `z.record(z.string(), z.unknown())` — Order, Product, Review, Signup: mass assignment/NoSQL operator-key injection-এর পথ (যেমন `$`-prefixed key insertOne-এ MongoDB নিজে reject করে, কিন্তু nested garbage ঢোকে)। BUG-018।
- **ভালো দিক:** `objectId()` strict; query `escapeRegex`; sort whitelist; pagination `max(100)`; `express.json` 1mb।

### Data Exposure

- **S-13 (High)** PII Public API — BUG-013।
- **S-14 (Low)** `console.log` order data (`MyOrders.jsx:42`); email/URL query logging (`morgan combined`) — `PUT /users?email=`, `GET /order?customer=`।
- **S-15 (Low–Medium)** Admin dashboard শুধু count-এর জন্য PII সহ user/order list নামায়।
- **S-16 (Low)** imgbb key hard-coded; Stripe pk_test bundle-এ — BUG-022।

### Infrastructure / Config

- **S-17 (Medium)** `CLIENT_URL` unset হলে CORS open — BUG-020।
- **S-18 (Low)** Rate limiter in-memory (multi-instance-এ কার্যকর নয়); key-তে path (`/order/:id`) অন্তর্ভুক্ত, তাই id বদলে সীমা এড়ানো যায়; login brute-force Firebase-এ, এখানে নয়।
- **S-19 (Potential)** `legacy/index.js` deploy থাকলে সব উপরের ঝুঁকি আরও খারাপ — BUG-022।

---

## Part 6: Performance & Optimization

1. **Admin Dashboard:** ৪টি list API (full document, PII সহ) শুধু count-এর জন্য → একটি `/admin/stats` aggregation (`$facet`) যথেষ্ট। Client-এ `staleTime: 60_000`।
2. **N+1:** Manage Users-এ প্রতি row-তে `GET /users/admin/:email` — `role` ইতিমধ্যে response-এ আছে (প্রতি page-এ ১০টি অতিরিক্ত request)।
3. **MongoDB:** Regex `"i"` search index পায় না → text index বা prefix search; `orders{customer, createdAt}` compound index; `payments.transactionId` unique। `find + countDocuments` `Promise.all` ঠিক আছে; বড় collection-এ `countDocuments` ব্যয়বহুল — cursor-based pagination বিবেচনা করো।
4. **React Query:** সব query-তে default `staleTime=0` → প্রতি mount/focus-এ refetch; global `QueryClient` default (`staleTime`, `retry`) সেট করো; mutation-এ `invalidateQueries`।
5. **Re-render/flicker:** table `isFetching` হলেই skeleton দেখায় (`keepPreviousData` সত্ত্বেও) — `isLoading` শুধু; `useAdmin` একই hook বহু component-এ আলাদা fetch (Sidebar, Banner, RequireAdmin, প্রতি table row) → AuthContext।
6. **Bundle:** `build/main.js` ≈ ১ MB (firebase, chart.js, swiper, daisyUI, react-day-picker, google maps)। Dashboard/Admin route `React.lazy` + `Suspense`; images WebP আছে (ভালো), banner lazy-load।
7. **Payment page:** প্রতি mount-এ নতুন PaymentIntent — reuse/idempotency।
8. **Unused assets:** `src/assets/data/products.json` (৪৩ KB, কোথাও import নেই), `build/product.json`, `review.json` পুরনো — মুছো।

---

## Part 7: Missing Features & Improvements

**Production-এর আগে অপরিহার্য:**

- Firebase Admin token verification (`verifyIdToken`) ও `email_verified` enforcement
- Server-side order pricing ও stock reservation (MongoDB transaction)
- Order `status` lifecycle ও `statusHistory`, order number (`MNA-2026-000123`), timestamps
- Stripe Webhook (`payment_intent.succeeded/payment_failed`, `charge.refunded`) ও refund flow
- Payment record-এ `status`, `failureReason`, `createdAt`; admin-এর Payments/Transactions page
- `GET /admin/stats` (revenue, paid/unpaid, pending shipment, monthly/yearly)
- Product edit (`PATCH`), soft delete, category/brand/SKU field

**পরবর্তী ধাপ:**

- Invoice/receipt (PDF), shipping charge, tax, discount/coupon calculation (এখন total = price × qty)
- Email/SMS notification (order placed, paid, shipped)
- Cart (বর্তমানে একবারে একটি product order)
- Order detail page, admin order filters (status/date/paid), CSV export
- Low-stock alert ও stock history; user disable/soft-delete; admin audit log
- Forgot-password route (`/forgot-password` link আছে, route নেই)
- OpenAPI/Swagger doc, ESLint + unit/integration test (এখন শুধু default `App.test.js`), CI (typecheck + test + secret scan)
- `AnyDoc`/`Record<string, any>` সরিয়ে typed domain model (`zod` schema থেকে `z.infer`)
- Structured logging (pino), request-id, error monitoring (Sentry)
- Rate limiter Redis-backed (multi-instance হলে)

---

## Part 8: Priority-based Action Plan

Presevation নীতি: বিদ্যমান `route → controller → service → repository` architecture অক্ষুণ্ণ রেখে প্রতিটি fix করা যায় — কোনো full rewrite দরকার নেই।

### P0 — Critical, Immediately Fix

| #   | Task                                                                                       | Module      | File Path                                                                                                   | Ref         |
| --- | ------------------------------------------------------------------------------------------ | ----------- | ----------------------------------------------------------------------------------------------------------- | ----------- |
| 1   | Firebase ID token verify করে তবেই JWT দাও; `PUT /users` public route বন্ধ                  | Auth        | `backend/src/modules/users/{user.route,user.controller,user.service}.ts`, `frontend/src/hooks/useToken.jsx` | BUG-001     |
| 2   | Order create whitelist + server-side price/total/stock check                               | Order       | `orders/order.service.ts`, `order.validation.ts`                                                            | BUG-002     |
| 3   | `totalAmount` canonical করো; intent `orderId` দিয়ে তৈরি, metadata mandatory, unique index | Payment     | `payments/payment.service.ts`, `orders/order.service.ts`, `database.ts`, `frontend/.../CheckoutForm.jsx`    | BUG-003/004 |
| 4   | `isPaid = paid === true`; backend ship শুধু paid order-এ                                   | Order/Admin | `ManageAllOrdersRow.jsx`, `order.service.ts`                                                                | BUG-006     |
| 5   | Demo credential সরাও, admin password বদলাও; Render-এ legacy server চলছে কি না যাচাই        | Auth/DevOps | `frontend/src/Pages/Login.jsx`, `backend/legacy/index.js`                                                   | BUG-008/022 |
| 6   | `GET /users/:email`-এ auth + owner/admin                                                   | Users       | `users/user.route.ts`                                                                                       | BUG-013     |

### P1 — High, Fix Before Production

| #   | Task                                                                             | Module          | File Path                                                                        | Ref     |
| --- | -------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------- | ------- |
| 7   | Stripe webhook + idempotent paid-mark; CheckoutForm error/`status` handling      | Payment         | `backend/src/routes/index.ts`, `app.ts`, `CheckoutForm.jsx`                      | BUG-005 |
| 8   | `RequireAdmin` ও `useAdmin` ঠিক করা (`AuthContext`)                              | Auth/Frontend   | `Login/RequireAdmin.jsx`, `hooks/useAdmin.jsx`                                   | BUG-007 |
| 9   | Inventory decrement/restore, order status enum, cancel (soft) + refund           | Inventory/Order | `orders/*`, `products/*`                                                         | BUG-012 |
| 10  | Dashboard real stats endpoint; User Dashboard endpoint ঠিক; chart real data      | Dashboard       | `AdminStatsCards.jsx`, `UserStatsCards.jsx`, `BarChart.jsx`, নতুন `stats` module | BUG-011 |
| 11  | Profile field contract মেলানো                                                    | Users           | `MyProfile.jsx`, `user.validation.ts`                                            | BUG-009 |
| 12  | Sidebar vs route path মেলানো                                                     | Frontend        | `DashboardSidebar.jsx`, `AppRoutes.jsx`                                          | BUG-010 |
| 13  | Unique indexes (`users.email`, `payments.transactionId`) + `createdAt` সর্বত্র   | Database        | `config/database.ts`, সব `*.service.ts`                                          | BUG-021 |
| 14  | CORS fix, `401` for expiry, token refresh via Firebase `getIdToken`              | API/Auth        | `app.ts`, `auth.middleware.ts`, frontend `apiFetch`                              | BUG-020 |
| 15  | Currency/price unit নির্ধারণ ও migration                                         | Payment/Product | `payment.service.ts`, DB data                                                    | BUG-017 |
| 16  | GitHub token + render-এ `navigate`                                               | Auth            | `SocialLogin.jsx`, `useToken.jsx`                                                | BUG-014 |
| 17  | Strict zod schema: Product, Review, Profile                                      | API             | `*.validation.ts`, `AddAProduct.jsx`                                             | BUG-018 |
| 18  | MyOrders crash/pagination/modal ঠিক                                              | Order UI        | `MyOrders.jsx`, `OrderDeleteModal.jsx`                                           | BUG-015 |
| 19  | ProductDetails: min-quantity off-by-one, decimal price, error feedback, redirect | Order UI        | `Home/ProductDetails.jsx`                                                        | BUG-016 |

### P2 — Medium, Recommended Improvement

| #   | Task                                                                                 | Module   | File Path                                                                  |
| --- | ------------------------------------------------------------------------------------ | -------- | -------------------------------------------------------------------------- |
| 20  | `apiFetch` wrapper, shared `<Pagination>`, query-key factory, বাড়তি `useQuery` মোছা | Frontend | `frontend/src/api/*` (নতুন), `AddAProduct.jsx`, `AddAReview.jsx` (BUG-023) |
| 21  | User delete/disable endpoint বা UI সরানো; role-এ demote; audit log                   | Admin    | `AdminPanel.jsx`, `user.route.ts` (BUG-019)                                |
| 22  | Product `PATCH`, soft delete, category/brand, public `GET /products/:id`             | Product  | `products/*`                                                               |
| 23  | `email_verified` enforcement; name backend-এ সংরক্ষণ                                 | Auth     | `Register.jsx`, `user.service.ts` (BUG-024)                                |
| 24  | Response shape standardize (`{success,data}`), `PUT`→`PATCH/POST`                    | API      | সব controller                                                              |
| 25  | `legacy/` ও commit করা `dist/` সরানো; imgbb key rotate; secret scan CI               | DevOps   | `backend/legacy`, `backend/dist`, `AddAReview.jsx` (BUG-022)               |
| 26  | Unit/integration test: payment confirm, order create, auth middleware                | QA       | `backend/test/*` (নতুন)                                                    |

### P3 — Low, Optional Optimization

| #   | Task                                                                        | File Path                                             |
| --- | --------------------------------------------------------------------------- | ----------------------------------------------------- |
| 27  | Route-level code splitting (`React.lazy`)                                   | `Routes/AppRoutes.jsx`                                |
| 28  | Static "Annual Revenue / Happy Clients" ও web-dev blog content বদলানো/সরানো | `assets/data/AllData.js`, `Components/Blogs/Blog.jsx` |
| 29  | Calendar widget কাজে লাগানো বা সরানো; `PageTitle` render ঠিক                | `Admin/UserDashboard.jsx`, `Calender.jsx`             |
| 30  | Redis rate limit, structured logging, OpenAPI                               | `middlewares/rate-limit.middleware.ts`                |
| 31  | Unused `products.json`, `build/*.json` মোছা                                 | `frontend/src/assets/data/products.json`              |

### Reference sketch — BUG-002/012 (order create + stock, native driver)

```ts
// orders/order.service.ts (সংক্ষিপ্ত রূপরেখা)
create: async (
  email: string,
  input: {
    productId: string;
    quantity: number;
    address: string;
    contact: string;
  },
) => {
  const session = getMongoClient().startSession();
  try {
    return await session.withTransaction(async () => {
      const product = await productRepository.findById(
        input.productId,
        session,
      );
      if (!product || product.isActive === false)
        throw new ApiError(404, "Product not found");
      if (input.quantity < Number(product.minOrderQuantity))
        throw new ApiError(400, "Below minimum order quantity");

      const dec = await getCollections().products.updateOne(
        { _id: product._id, availQuantity: { $gte: input.quantity } },
        { $inc: { availQuantity: -input.quantity } },
        { session },
      );
      if (!dec.matchedCount) throw new ApiError(409, "Insufficient stock");

      const unitPriceMinor = Math.round(Number(product.price) * 100);
      const doc = {
        customer: email,
        product: product._id,
        productName: product.name,
        quantity: input.quantity,
        unitPriceMinor,
        totalAmountMinor: unitPriceMinor * input.quantity,
        address: input.address,
        contact: input.contact,
        paid: false,
        status: "pending",
        createdAt: new Date(),
      };
      const r = await getCollections().orders.insertOne(doc, { session });
      return { orderId: r.insertedId };
    });
  } finally {
    await session.endSession();
  }
};
```

---

## Part 9: Overall Project Evaluation

_(নিচের রেটিং আমার পেশাদার মূল্যায়ন, যা শুধু পর্যালোচিত code-এর উপর ভিত্তি করে; runtime/DB/deployment দেখা হয়নি।)_

| Area                 | Rating | মূল্যায়ন                                                                                                                               |
| -------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Architecture Quality | 7 / 10 | Backend layering পরিষ্কার, env validation, graceful shutdown ভালো। Frontend-এ API/service layer ও auth context নেই।                     |
| Code Maintainability | 6 / 10 | Backend পড়া সহজ; `AnyDoc` ও `z.record(unknown)` type safety নষ্ট করছে। Frontend-এ duplicate pagination/auth hook, dead code, test নেই। |
| Security             | 2 / 10 | JWT issuance-এ identity proof নেই, mass assignment, public PII, demo admin credential — সবই exploit-যোগ্য।                              |
| Performance          | 5 / 10 | ছোট স্কেলে চলবে; stats ও N+1, index, bundle size উন্নতিযোগ্য।                                                                           |
| Business Logic       | 3 / 10 | Payment-order amount mismatch, stock/status/refund নেই, admin UI-তে সব order "Paid"।                                                    |
| API Design           | 5 / 10 | Resource module ভালো; verb/naming/response shape অসামঞ্জস্য, কিছু endpoint অনুপস্থিত।                                                   |
| Production Readiness | 2 / 10 | P0 ও P1 শেষ না হলে real টাকা নেওয়া উচিত নয়।                                                                                           |

**সারকথা:** Project-এর কাঠামো ঠিক আছে এবং P0–P1 তালিকা একে একে ঠিক করলে production-ready করা সম্ভব; পুরো rewrite দরকার নেই। সবচেয়ে বড় ঝুঁকি তিনটি: (১) যে কেউ যেকোনো user/admin হতে পারে (BUG-001), (২) client-এর দেওয়া দাম/paid status (BUG-002), (৩) Stripe-এ টাকা কেটে অর্ডার unpaid থাকা (BUG-003)। এই তিনটি আগে ঠিক করো।

### Audit-এর অবস্থান ও বাকি কাজ

Context/token সীমার কারণে audit থামেনি — Part 1–9 সম্পূর্ণ। যা **পড়া হয়নি** (Coverage অংশ দেখো): Footer, Hero, Banner, WhyChooseUs, ContactUs, Subscribe, CountDown, OfferDateline, GoogleLocationMap, Blog UI, Skeleton ও CSS file — এগুলোর business logic নেই। যা **যাচাই করা যায়নি**: runtime behavior (এখানে সবকিছু code-trace), DB-র আসল data/price/currency, Firebase console config (admin account, authorized domains), Render-এ কোন entrypoint deploy, Atlas replica-set (transaction-এর জন্য)। Stripe-এর সুপারিশ documented pattern অনুযায়ী; implementation-এর আগে Stripe-এর current docs মিলিয়ে নাও।
