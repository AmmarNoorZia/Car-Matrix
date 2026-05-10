<<<<<<< HEAD
# CarMatrix — Online Rent-a-Car Management System

CarMatrix is a full-stack rental platform with a defining **Community Car Sharing** layer:
alongside the platform's own fleet, individual customers can list their personal vehicles,
admins approve them, and owners earn from each booking with an automatic 85 / 15 split.

> Built as a Database Management Systems semester project — focuses on relational design,
> stored procedures, triggers, views, and transactional integrity.

---

## ✦ Features

### Customer
- Search the fleet by date range, category, transmission, fuel, price, and seats
- Book a car with optional add-on services (driver, GPS, child seat, insurance, fuel)
- View bookings, generate itemised receipts, leave star ratings & reviews
- **Become a Host** — register as a community owner and list your own cars

### Owner (Community Car Sharing)
- One-click registration as a host (Customer → Owner upgrade)
- Submit cars for approval; track Pending / Approved / Rejected status
- Owner Dashboard: total earnings, approved listings, booking history, payout ledger
- Automatic 85% payout per completed booking (15% platform commission)

### Admin
- Overview dashboard with revenue, fleet, customer, and pending-review metrics
- Manage platform-owned cars and view community listings side-by-side
- **Approve / reject community listings** with rejection reasons
- Review driver applications, manage drivers, view all bookings
- Generate revenue reports filtered by date range (with tax breakdown)

### Driver
- Apply to drive, dashboard with assigned bookings

---

## ✦ Tech Stack

| Layer        | Tools                                                       |
|--------------|-------------------------------------------------------------|
| Frontend     | React 19 · React Router · Vite · Axios · custom dark theme  |
| Backend      | Node.js · Express · JWT · bcryptjs                          |
| Database     | Microsoft SQL Server (Windows Authentication via ODBC)      |
| Driver       | `mssql/msnodesqlv8` (ODBC Driver 17 for SQL Server)         |

---

## ✦ Project Structure

```
CAR-MATRIX-main/
├── client/                   React + Vite frontend
│   └── src/
│       ├── pages/             Customer pages
│       │   ├── admin/         Admin panel pages
│       │   └── owner/         Community owner pages
│       ├── components/
│       └── context/           Auth & Theme providers
├── server/                    Node + Express API
│   ├── routes/                auth · cars · bookings · admin · owners · drivers · users · reviews · services
│   ├── middleware/
│   └── config/
└── CarMatrix_Setup.sql        ★ Single-file DB setup (schema + SPs + views + seed)
```

---

## ✦ Getting Started

### Prerequisites
- Node.js v18+
- SQL Server (with `ODBC Driver 17 for SQL Server` installed)
- Windows Authentication enabled (the connection uses `Trusted_Connection=yes`)

### 1. Database Setup

Open SQL Server Management Studio and run the consolidated setup script:

```
CarMatrix_Setup.sql
```

This single file:
- Drops/recreates all tables (Users · Cars · Bookings · Drivers · Car_Owners · Owner_Earnings · Reviews · Services · Receipts · …)
- Creates indexes, views, triggers
- Creates all stored procedures (`sp_CreateBooking`, `sp_CompleteBooking`, `sp_CancelBooking`, `sp_SearchAvailableCars`, `sp_RevenueReport`, etc.)
- Seeds reference data, an admin account, a sample customer & driver, and 8 sample platform cars

The script defaults to creating database `carm`. To use a different name, change the `USE carm` line at the top.

> The legacy files (`ProjectSQLQuery1.sql`, `ProjectSQLQuery2.sql`, `UpdateSp.sql`, `FullSeed.sql`, `SeedCars.sql`, `SeedCarsWithImages.sql`) are kept for reference only. **You only need to run `CarMatrix_Setup.sql`.**

### 2. Backend

```bash
cd server
npm install
```

Copy `.env.example` to `.env` and adjust as needed:

```env
DB_SERVER=localhost
DB_NAME=carm
JWT_SECRET=replace-with-a-long-random-secret
PORT=5000
```

Run:

```bash
npm run dev
```

### 3. Frontend

```bash
cd ../client
npm install
npm run dev
```

The client runs on `http://localhost:5173` and proxies `/api` calls to `http://localhost:5000`.

---

## ✦ Demo Credentials

| Role     | Email                  | Password       |
|----------|------------------------|----------------|
| Admin    | `admin@carmatrix.com`  | `Admin@123`    |
| Customer | `ali@example.com`      | `Customer@123` |

The customer account can be upgraded to a community host from the navbar (**Become a Host**).

---

## ✦ Database Highlights

- **Relational integrity** via FK constraints and a `CK_Cars_Ownership` check (a car must have either an `admin_id` or `owner_id`).
- **Trigger** `trg_PreventDoubleBooking` rejects overlapping bookings on the same car at insert time.
- **Stored procedure** `sp_CreateBooking` runs in a transaction: validates dates, locks the car, sums service fees via `STRING_SPLIT`, applies tax, generates a receipt.
- **Stored procedure** `sp_CompleteBooking` frees the car & driver, generates the receipt, and creates an `Owner_Earnings` row when the car is community-owned.
- **View** `vw_BookingDetails` denormalises bookings for the API — exposing `car_id`, customer info, payment status, and image_url in one read.
- **View** `vw_OwnerDashboard` aggregates each owner's lifetime stats with correlated subqueries.

---

## ✦ Community Car Sharing Flow

```
Customer ─► /owner/register ──► POST /api/owners/apply
                                       │
                                       ▼
                              Car_Owners row created
                              (commission_rate = 15%)

Owner ──► /owner/dashboard ──► POST /api/owners/cars
                                       │
                                       ▼
                              listing_status = 'Pending'

Admin ──► /admin (Listings) ──► POST /api/admin/listings/:id/approve
                                       │
                                       ▼
                              listing_status = 'Approved'
                              Car appears in customer search

Customer ──► booking flow ──► sp_CreateBooking
                                       │
                              Admin completes ▼
                                       │
                              sp_CompleteBooking
                                       │
                                       ▼
                              Owner_Earnings row inserted
                              (commission = 15% · payout = 85%)
                              Owner sees payout in dashboard
```

---

## ✦ License
ISC — semester project, free to study and adapt.
=======
# Car-Matrix
DB Project 
>>>>>>> 9f146cbe24a7238dd87f03e64cdd9a46e8af9c7d
