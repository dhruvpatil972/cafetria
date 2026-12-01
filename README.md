# THE CAMPUS TABLE — *"Good Food. Better Days."*

A full-stack, 3D scroll-driven **Cafeteria Management Platform** engineered as a boutique hospitality brand website paired with a real-time Kitchen Display System (KDS), ingredient-level inventory ledger, and operations analytics dashboard.

Built upon and preserving the original second-year DSA prototype in [`../legacy-c-prototype/cafeteria_management.c`](../legacy-c-prototype/cafeteria_management.c).

---

## Visual Design Identity
- **Forest Green (`#203D32`)**: Navigation, primary CTAs, featured editorial bands, active states.
- **Warm Cream (`#F5F0E6`)**: Customer-facing editorial canvas & subtle grain backdrop.
- **Terracotta (`#D87956`)**: Highlights, pricing accents, key action triggers.
- **Muted Gold (`#D8B86A`)**: Subtle premium badges, stars, and 3D sculptural accents.
- **Charcoal (`#292B27`)**: Typography, KDS high-contrast display, and Admin sidebar.
- **Typography**: `DM Serif Display` (editorial headings) · `Inter` (UI & body) · `Manrope` (dashboard metrics & tabular numbers).

---

## Project Folder Structure

```text
campus-table/
├── .env.example                 # Environment variable template
├── package.json                 # Unified workspace scripts (dev, build, test, lint, db:setup)
├── README.md                    # Complete engineering & viva documentation
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # Relational database schema (Users, Menu, Ingredients, Recipes, Orders, Feedback)
│   │   ├── migrations/          # SQLite Prisma migrations
│   │   └── seed.ts              # Deterministic idempotent seed script
│   └── src/
│       ├── config/env.ts        # Central environment & brand defaults
│       ├── db/prisma.ts         # PrismaClient singleton
│       ├── dsa/                 # Genuine DSA implementations + unit tests
│       │   ├── circularQueue.ts # Fixed-capacity FIFO CircularOrderQueue (front, rear, count)
│       │   ├── linkedList.ts    # Dynamic SinglyLinkedHistoryList (head, tail, O(1) append)
│       │   ├── algorithms.ts    # Linear Search O(M), Insertion Sort O(M²), Merge Sort O(M log M)
│       │   ├── dsaRuntime.ts    # Live runtime sync with SQLite orders
│       │   └── __tests__/dsa.test.ts
│       ├── middleware/          # JWT cookie/Bearer authentication + RBAC guards + Zod error handler
│       ├── services/            # Atomic transactions (orderService, inventoryService, sseService)
│       └── routes/              # REST API endpoints (auth, menu, orders, inventory, feedback, analytics, staff)
└── frontend/
    ├── public/images/           # Art-directed food & interior photography
    └── src/
        ├── config/brand.ts      # Central brand identity config
        ├── context/             # AuthContext & CartContext (live stock cap + coupon + sample tax)
        ├── components/motion/   # Three.js HeroCanvas3D, Lenis + GSAP SmoothScroll, TiltCard3D, MagneticButton
        └── pages/               # HomePage, MenuPage, TrackOrderPage, LoginPage, KitchenPage, AdminPage
```

---

## Quick Start (Local Development)

### 1. Install dependencies & initialize database
```bash
cd /Users/dhruvpatil/musicbox/oops/campus-table
npm install
npm --prefix backend install
npm --prefix frontend install
npm run db:setup
```

### 2. Run API + Frontend together
```bash
npm run dev
```
- **Customer Website**: http://localhost:5173
- **Backend REST API**: http://localhost:4000/api/health

### 3. Run Typecheck, Tests & Production Build
```bash
npm run lint     # TypeScript checks for both backend and frontend
npm test         # Runs DSA unit tests + End-to-end API integration tests
npm run build    # Compiles backend dist/ and frontend dist/
```

---

## Demo Accounts (Password: `Campus@2026`)
One-click login cards are also available directly on `/login`:

| Role | Email | Access Scope |
| :--- | :--- | :--- |
| **Admin** | `admin@campustable.edu` | Full Analytics, Menu & Recipe CRUD, Inventory, Orders, Staff & DSA Telemetry |
| **Counter Staff** | `staff@campustable.edu` | Order Management, Cancellations/Stock Reversal, Replenishment |
| **Kitchen Chef** | `kitchen@campustable.edu` | Live FIFO Kitchen Display System (`/kitchen`) |
| **Student** | `student@campustable.edu` | Ordering, Token Tracking & Meal Feedback |

Promo Codes for Cart Testing: **`CAMPUS10`** (10% off above ₹120) · **`WELCOME25`** (₹25 off above ₹150).

---

## Database Schema & Inventory Atomicity
- **Recipe-Driven Stock**: Each `MenuItem` links to `Ingredient` rows via `MenuItemIngredient`. Live available servings = $\min(\lfloor \text{currentStock} / \text{quantityRequired} \rfloor)$.
- **Atomic Order Placement**: Inside `prisma.$transaction`, the backend checks circular queue capacity, verifies cross-item ingredient availability, deducts ingredients, logs `InventoryMovement (ORDER_DEDUCT)`, and creates `Order`, `OrderItem`, and `Payment` atomically.
- **Single-Reversal Cancellation**: Cancelling an eligible order (`PLACED`, `PREPARING`, or `READY`) restores exact deducted quantities once (`stockReversed = true`) and logs `InventoryMovement (CANCEL_REVERSAL)`.
- **Configurable Tax Note**: The default `5.0%` tax rate is explicitly labeled as a configurable academic demonstration setting.

---

## API Routes Summary
- `GET /api/config/public` — Brand config & sample tax rate
- `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/menu`, `GET /api/menu/dsa-search?code=1001`, `POST /api/menu`, `PATCH /api/menu/:id`, `DELETE /api/menu/:id`
- `POST /api/orders`, `POST /api/orders/validate-coupon`, `GET /api/orders/track/:tokenNumber`, `GET /api/orders/stream` (SSE)
- `GET /api/orders`, `PATCH /api/orders/:id/status`, `POST /api/orders/kitchen/advance-next`
- `GET /api/inventory`, `POST /api/inventory/ingredients`, `PATCH /api/inventory/ingredients/:id`, `POST /api/inventory/ingredients/:id/replenish`
- `GET /api/feedback`, `POST /api/feedback`
- `GET /api/analytics/overview`, `PATCH /api/analytics/config`
- `GET /api/staff`, `POST /api/staff`, `PATCH /api/staff/:id`

---

## DSA Implementations & Complexity (`backend/src/dsa/`)
1. **Circular Queue (`CircularOrderQueue<T>`)**: Fixed-capacity ring buffer with `front`, `rear`, and `count` pointers. `enqueue`, `dequeue`, `peek`, `isEmpty`, `isFull` execute in **$\mathcal{O}(1)$** without array shifting.
2. **Singly Linked List (`SinglyLinkedHistoryList<T>`)**: Dynamic node chain with `head` and `tail` pointers. Appending completed orders executes in **$\mathcal{O}(1)$**; traversal/cleanup executes in **$\mathcal{O}(H)$**.
3. **Array of Structures & Searching/Sorting (`algorithms.ts`)**:
   - **Linear Search**: `linearSearchByCode()` searches menu records in **$\mathcal{O}(M)$** and returns visited indices & comparison counts.
   - **Insertion Sort**: Sorts menu items by price in **$\mathcal{O}(M)$** best / **$\mathcal{O}(M^2)$** worst.
   - **Merge Sort**: Sorts popular items in **$\mathcal{O}(M \log M)$** deterministic time.

---

## Live Faculty Demonstration Script (3 Minutes)
1. **Customer Experience (`/`)**: Scroll through the pinned 3D hero, moving marquee, horizontal *Today's Specials* showcase, and live category/search filters.
2. **DSA Verification (`/menu`)**: Test the *DSA Linear Search by Item Code* (`1003`) and *Insertion Sort / Merge Sort* dropdowns to show comparison counts live.
3. **Place Order**: Add a *Classic Veg Burger* + *Estate Cold Coffee*, apply coupon `CAMPUS10`, choose Dine-In Table `5`, and place order. Note the generated Token (e.g. `#5008`).
4. **Kitchen Display (`/kitchen`)**: Sign in via 1-click *Kitchen Chef* on `/login` — observe `#5008` in the FIFO queue and advance it `PLACED -> PREPARING -> READY -> COMPLETED`.
5. **Tracking, Receipt & Feedback (`/track/5008`)**: Show live status update, print-friendly itemized receipt, and submit a 5-star review.
6. **Admin Operations (`/admin`)**: Sign in as *Admin Manager* — inspect updated revenue chart, low-stock ingredient movement ledger, feedback list, and the live **Circular Queue Ring Buffer & Linked List** visualizers in *DSA Telemetry*.

---

## Known Limitations
- Default local storage uses zero-config SQLite (`file:./dev.db`); switching `provider` to `postgresql` in `prisma/schema.prisma` enables multi-instance cloud PostgreSQL deployment.
- Tax calculation (`5.0%`) is a configurable sample placeholder for classroom demonstration.
