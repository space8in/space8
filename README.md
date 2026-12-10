# 🎱 Billiards Lounge — Full-Stack Booking & Management System

A complete, production-grade full-stack web application for a premier luxury billiards lounge and entertainment parlour, built using the **MERN** stack (MongoDB, Express, React, Node.js) with a **Premium Burgundy & Gold** aesthetic.

Inspired by modern luxury cue-sports booking experiences, this platform provides real-time online table reservations, strict concurrency-safe double-booking prevention, dynamic game and table inventory, rate management, and a complete administrative suite.

---

## 🌟 Key Features

### 1. Public Lounge Experience
- **Luxury Hero & Brand Identity:** Premium typography (*Playfair Display* & *Inter*), dark burgundy gradients (`#800020`, `#4A0015`, `#180A10`), subtle gold highlights (`#D4AF70`), and tournament imagery.
- **Dynamic Games Directory (`/games`):** Live database retrieval of all active games (Snooker, 8-Ball Pool, PS5 Pods, Artisan Chess, Massage Recliners) with category filters, search, and pricing tags.
- **Individual Game Details (`/games/:slug`):** Equipment specifications (Strachan 6811 cloth, Aramith tournament balls, Simonis 860 cloth, 4K OLEDs), image gallery, bookable table rosters, and rules.
- **Rates Matrix (`/rates`):** Transparent pricing comparisons, peak vs. standard rates, weekend multipliers, and cancellation policy.
- **Lounge Story & Heritage (`/about`):** Club standards, equipment specifications, and player statistics.
- **Contact Desk (`/contact`):** Interactive inquiry form, reception telephone, WhatsApp integration, and FAQs.
- **Location & Transit Guide (`/location`):** Responsive Google Maps embed, driving directions, transit instructions, and valet parking details.

### 2. Live Online Booking Engine (`/book`)
- **Step 1 — Select Game:** Visual card selector with live base rates and durations.
- **Step 2 — Table Allocation:** Choose a specific table/station or opt for *"Auto-Assign Best Available Table"*.
- **Step 3 — Date Selection:** Calendar with advance booking limits (up to 14 days).
- **Step 4 — Duration Selection:** Configured increments (30 min, 1 hr, 1.5 hr, 2 hr, etc.).
- **Step 5 — Dynamic Slot Generation:** Server-calculated available time slots factoring in operating hours, break periods, holiday exceptions, and existing reservations.
- **Step 6 — Customer Contact:** Name, email, mobile number, and special seating requests (prefilled for logged-in users; guest bookings supported).
- **Step 7 — Coupon Code & Pricing Snapshot:** Real-time backend price recalculation with coupon discounts (`LOUNGE20`, `CUE50`). Never trusts client-side prices.
- **Step 8 — Concurrency-Safe Confirmation:** Atomic overlap check preventing duplicate reservations; generates unique booking references (e.g., `BL-20261109-7K9A`) and celebratory confetti.
- **Digital Confirmation Ticket (`/booking-confirmation/:ref`):** Printable ticket with reservation summary, arrival instructions, and directions.

### 3. Customer Account & Dashboard (`/my-bookings`)
- **Secure Authentication:** JWT authentication, bcrypt password hashing, input sanitization, and brute-force protection.
- **Reservation Tabs:** Filter by Upcoming, Past & Completed, or Cancelled sessions.
- **Self-Service Cancellation:** Cancel reservations directly from the dashboard if within the permitted cancellation window (e.g., at least 2 hours before start time). Immediately releases the table for others.
- **Profile Management (`/profile`):** Edit name, telephone, and change account passwords.

### 4. Complete Admin Dashboard Suite (`/admin`)
- **Executive Analytics Overview:** Real-time KPI cards (today's bookings, today's revenue, month's revenue, active games, live occupied vs. free tables) and interactive charts (daily revenue trend area chart, popular games bar chart, booking status pie chart).
- **Game Management (`/admin/games`):** Add, edit, deactivate, or archive games. Configure cover photos, URL slugs, allowed durations, slot increments, and pricing without editing source code.
- **Table / Resource Management (`/admin/resources`):** Manage physical assets per game (Snooker Table 1, Pool Table 2, PS5 Pod 1). Schedule maintenance blocks to automatically block slots during table repairs or cloth re-felting.
- **Bookings Management (`/admin/bookings`):** Full-text search by customer name, reference, phone, or email. Filter by date, game, or status. Manual walk-in reservation creation, status overrides (Confirm, Complete, Cancel, No-Show), and one-click CSV export.
- **Visual Booking Calendar (`/admin/calendar`):** Interactive Month, Week, and Day grid with color-coded reservation blocks and quick-inspection modals.
- **Rates Management (`/admin/rates`):** Adjust base rates, per-hour or per-30-min units, peak-hour surcharges, and weekend multipliers. Preserves historical booking pricing snapshots.
- **Business Hours & Exceptions (`/admin/hours`):** 7-day operating hours, closed toggles, and holiday date exceptions.
- **Customer Directory (`/admin/customers`):** View customer rosters, booking frequencies, and toggle account activation.
- **Promo Codes & Marketing (`/admin/offers`):** Create coupons with percentage or fixed deductions, maximum discounts, minimum spend, and redemption limits.
- **Content Management (`/admin/content`):** Modify lounge display name, hero headlines, background images, address, phone, and social links.
- **Photo Gallery Management (`/admin/gallery`):** Upload ambiance and equipment photos, add captions, and set homepage featured status.
- **Notification Settings (`/admin/notifications`):** Email dispatch triggers (confirmations, cancellations, reminders) and SMTP health status.
- **Lounge Settings (`/admin/settings`):** Manage currency, time zone, deposit toggles, and cancellation cut-off hours.

---

## 🎨 Design System — Premium Burgundy Palette

The interface strictly adopts a luxury burgundy and gold theme:

| Design Token | Hex Code | Role |
| :--- | :--- | :--- |
| **Primary Burgundy** | `#800020` | Main brand color, buttons, highlighted badges, headers |
| **Dark Burgundy** | `#4A0015` | Background gradients, deep accents |
| **Deep Background** | `#180A10` | Base page background |
| **Secondary Background** | `#251018` | Navigation, card surfaces, table headers |
| **Card Background** | `#30151F` | Content containers, modal dialogs |
| **Accent Gold** | `#D4AF70` | Premium highlights, prices, badges, CTAs |
| **Main Text** | `#FFF7F2` | High contrast primary typography |
| **Secondary Text** | `#C8B8BF` | Subtitles, labels, descriptions |
| **Border Color** | `#59303F` | Refined container borders and dividers |
| **Success** | `#25855A` | Confirmed bookings, available states |
| **Danger** | `#D64545` | Cancellations, error indicators |

**Typography:** *Playfair Display* for luxury headings and *Inter* for crisp body and UI elements.

---

## 🛠️ Technology Stack

### Backend
- **Node.js** & **Express.js** (REST API architecture)
- **MongoDB** & **Mongoose** (Document database with embedded and Atlas support)
- **JWT (JSON Web Tokens)** & **bcryptjs** (Stateless authentication & password hashing)
- **express-validator** (Request validation and sanitization)
- **Helmet** & **CORS** (Security headers and explicit origin whitelist)
- **express-rate-limit** (Rate limiting on sensitive authentication and booking endpoints)
- **mongodb-memory-server** (Automatic fallback for zero-configuration local development)
- **Nodemailer** (Transactional email notifications)

### Frontend
- **React.js** (Vite build tool)
- **React Router DOM** (Client-side routing)
- **Axios** (Configured HTTP client with JWT interceptors)
- **Lucide React** (Consistent luxury iconography)
- **Recharts** (Interactive administrative charts)
- **React Hot Toast** (Themed notification toasts)
- **Canvas Confetti** (Delightful booking confirmation celebration)
- **Custom CSS Design System** (Zero Tailwind CSS, 100% custom reusable utility classes and CSS variables)

---

## 📁 Project Directory Structure

```text
Space8/
├── client/                     # Frontend Vite + React Application
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   └── layout/         # Navbar, Footer, AdminLayout
│   │   ├── context/            # AuthContext, SettingsContext
│   │   ├── pages/              # Public & Customer Pages (Home, Games, Details, Book, etc.)
│   │   │   └── admin/          # Admin Suite (Dashboard, Games, Bookings, Calendar, etc.)
│   │   ├── services/           # api.js, gameService, bookingService, adminService
│   │   ├── styles/             # theme.css (Burgundy design tokens & components)
│   │   ├── App.jsx             # Route definitions & guards
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── server/                     # Backend Node.js + Express API
│   ├── config/                 # db.js (MongoDB Atlas & in-memory fallback)
│   ├── controllers/            # 13 REST controllers (auth, games, bookings, etc.)
│   ├── middleware/             # authMiddleware, errorHandler, rateLimiter
│   ├── models/                 # Mongoose models (User, Game, Resource, Booking, etc.)
│   ├── routes/                 # Express route definitions
│   ├── scripts/                # seed.js (Database initialization)
│   ├── services/               # availabilityService, pricingService, emailService
│   ├── tests/                  # run-tests.js, e2e-integration.js
│   ├── utils/                  # helpers.js (Booking references, time math)
│   ├── app.js                  # Express app setup, static client serving in production
│   ├── server.js               # Entrypoint & HTTP listener
│   ├── .env.example
│   └── package.json
│
├── package.json                # Monorepo orchestration scripts
└── README.md
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: v18.0.0 or later (v22+ recommended)
- **npm**: v9.0.0 or later
- *(Optional)* **MongoDB**: Local MongoDB or MongoDB Atlas URI. If omitted, the server automatically starts an embedded in-memory MongoDB instance for development!

---

### Step 1: Install Dependencies

From the project root:
```bash
# Install root, backend, and frontend packages
npm run install:all
```
*(Alternatively, run `npm install` inside both `server/` and `client/` directories).*

---

### Step 2: Environment Variables Setup

Default `.env` files with safe development presets are included.

**Backend (`server/.env`):**
```env
SERVER_PORT=5000
NODE_ENV=development
MONGODB_URI=
JWT_SECRET=billiards_lounge_super_secret_jwt_key_2026_change_in_production
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173
ADMIN_NAME=Lounge Super Admin
ADMIN_EMAIL=admin@billiardslounge.com
ADMIN_PASSWORD=Admin@12345
```

**Frontend (`client/.env`):**
```env
VITE_API_URL=/api
```

---

### Step 3: Seed the Database

Run the database seed script to populate initial games, tables, business hours, and the administrator account:
```bash
npm run seed
```

This initializes:
1. **Super Admin Account:**
   - **Email:** `admin@billiardslounge.com`
   - **Password:** `Admin@12345`
2. **Initial Games & Tables:**
   - **Snooker Championship** (3 championship tables, ₹250/hr)
   - **8-Ball Tournament Pool** (4 tournament slate tables, ₹150/hr)
   - **PS5 Next-Gen Gaming Pod** (2 private bays with 4K OLEDs, ₹100/hr)
   - **Artisan Chess Lounge** (2 Staunton wooden sets, ₹50/hr)
   - **Zero-Gravity Massage Recliner** (2 4D therapeutic recliners, ₹50/30m)
3. **Operating Hours:** Open 7 days a week (10:00 AM – 11:30 PM, extended on weekends).
4. **Promo Codes:** `LOUNGE20` (20% off) and `CUE50` (₹50 flat off).
5. **Site Settings & Photo Gallery:** Pre-populated with luxury content.

---

### Step 4: Run the Application in Development Mode

Run both the Express backend and Vite frontend concurrently:
```bash
npm run dev
```

- **Frontend Client:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:5000](http://localhost:5000)
- **Admin Portal:** Navigate to [http://localhost:5173/admin](http://localhost:5173/admin) and sign in using the administrator credentials.

---

### Step 5: Run Automated Tests

To run the complete automated test suite (unit, concurrency, pricing, and 15 end-to-end integration scenarios):
```bash
npm run test:server
```

---

## 🔒 Concurrency & Double-Booking Prevention Strategy

Preventing two customers from simultaneously reserving the same table for overlapping times is handled at multiple backend levels:
1. **Strict Timestamp Intervals:** Every reservation stores explicit UTC `startAt` and `endAt` timestamps.
2. **Atomic Overlap Validation:** The reservation query checks:
   ```javascript
   {
     resourceId: assignedResource._id,
     bookingStatus: { $in: ['confirmed', 'pending'] },
     startAt: { $lt: requestedEndAt },
     endAt: { $gt: requestedStartAt }
   }
   ```
3. **Compound Database Indexes:** Compound index on `{ resourceId: 1, bookingStatus: 1, startAt: 1, endAt: 1 }` enables sub-millisecond conflict queries.
4. **Re-Verification at Insertion:** Overlap checks are performed immediately before the document insert, returning an HTTP `409 Conflict` if another transaction claimed the slot in the same microsecond.
5. **Safe Cancellation:** When a customer or admin cancels a booking, its status transitions to `cancelled`, safely and immediately releasing the table while preserving complete audit and revenue history.

---

## 📡 REST API Reference Summary

### Authentication (`/api/auth`)
- `POST /register`: Register customer account
- `POST /login`: Authenticate and receive JWT
- `GET /me`: Get authenticated user profile
- `PUT /profile`: Update name & phone
- `PUT /change-password`: Update password
- `POST /forgot-password`: Dispatch reset token
- `POST /reset-password`: Reset password using token

### Games & Inventory (`/api/games`)
- `GET /`: Get all active games (with search, category filter, sort)
- `GET /slug/:slug`: Get detailed game info with bookable tables
- `GET /admin/all`: [Admin] Get all games (including inactive)
- `POST /admin`: [Admin] Create a new game with initial tables
- `PUT /admin/:id`: [Admin] Edit game configuration
- `DELETE /admin/:id`: [Admin] Safely delete or archive game
- `PATCH /admin/:id/status`: [Admin] Toggle active status

### Tables & Stations (`/api/resources`)
- `GET /game/:gameId`: Get active tables for a game
- `GET /admin/all`: [Admin] Get all tables with maintenance details
- `POST /admin`: [Admin] Create a table or station
- `PUT /admin/:id`: [Admin] Update table information
- `DELETE /admin/:id`: [Admin] Delete or deactivate table
- `POST /admin/:id/maintenance`: [Admin] Schedule maintenance block
- `DELETE /admin/:id/maintenance/:mId`: [Admin] Remove maintenance block

### Booking & Availability (`/api/availability` & `/api/bookings`)
- `GET /api/availability`: Calculate free candidate slots given game, date, and duration
- `POST /api/availability/calculate-price`: Backend price preview with promo code validation
- `POST /api/bookings`: Create confirmed reservation with concurrency lock
- `GET /api/bookings/my`: [Customer] List customer's own reservations
- `GET /api/bookings/:identifier`: Lookup booking by reference or ID
- `PATCH /api/bookings/:id/cancel`: Cancel reservation within policy deadline
- `GET /api/bookings/admin/list`: [Admin] Search, filter, and paginate all bookings
- `POST /api/bookings/admin/create`: [Admin] Manual walk-in reservation
- `PATCH /api/bookings/admin/:id/status`: [Admin] Update status (confirm, cancel, complete, no-show)
- `GET /api/bookings/admin/export/csv`: [Admin] Export reservations to CSV

### Admin Analytics & Settings (`/api/admin/dashboard` & `/api/site-settings`)
- `GET /api/admin/dashboard/stats`: Live KPI counts and revenue figures
- `GET /api/admin/dashboard/revenue`: 14-day daily revenue trend
- `GET /api/admin/dashboard/popular-games`: Booking volume per game
- `GET /api/site-settings`: Public website content, branding, and FAQs
- `PUT /api/site-settings/admin`: [Admin] Update website content without code changes
- `GET /api/rates`: Current pricing matrix
- `PUT /api/rates/admin/:gameId`: [Admin] Update game tariffs
- `GET /api/business-hours`: Operating hours and holiday exceptions
- `PUT /api/business-hours/admin`: [Admin] Update 7-day schedule

---

## 🚢 Production Deployment

### 1. Build the Frontend
```bash
npm run build
```
This produces optimized production assets in `client/dist/`.

### 2. Run the Full-Stack Server in Production
In production, Express serves the built frontend from `client/dist/` automatically:
```bash
cd server
export NODE_ENV=production
export SERVER_PORT=5000
export MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.mongodb.net/billiards_lounge
node server.js
```
The entire application will be live at `http://localhost:5000`.

### 3. Deployment Targets
- **Render / Railway / DigitalOcean App Platform:** Connect GitHub repository, set Root Directory to `server/`, build command `cd ../client && npm install && npm run build && cd ../server && npm install`, start command `node server.js`.
- **MongoDB Atlas:** Create a free M0 cluster on [mongodb.com/atlas](https://www.mongodb.com/atlas), whitelist your server IP, and set `MONGODB_URI` in environment variables.

---

## 📄 License
This project is proprietary software developed for **Billiards Lounge & Gaming Parlour**. All rights reserved &copy; 2026.

