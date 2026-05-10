const express = require('express');
const router  = express.Router();
const { sql, poolPromise } = require('../config/db');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// All routes below require login AND admin role
router.use(protect, adminOnly);

// ============================================================
//  DASHBOARD STATS
// ============================================================
router.get('/stats', async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM Bookings) AS total_bookings,
        (SELECT ISNULL(SUM(total_amount), 0)
           FROM Bookings WHERE booking_status = 'Completed') AS total_revenue,
        (SELECT COUNT(*) FROM Cars c
           JOIN Car_Status cs ON c.status_id = cs.status_id
           WHERE cs.status_name = 'Available' AND c.listing_status = 'Approved') AS active_cars,
        (SELECT COUNT(*) FROM Customers) AS total_customers,
        (SELECT COUNT(*) FROM Cars WHERE listing_status = 'Pending') AS pending_listings,
        (SELECT COUNT(*) FROM Driver_Applications WHERE status = 'Pending') AS pending_driver_apps
    `);
    res.json(r.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ============================================================
//  BOOKINGS
// ============================================================
router.get('/bookings', async (req, res) => {
  try {
    const pool = await poolPromise;
    const limit = parseInt(req.query.limit) || 200;
    const r = await pool.request()
      .input('limit', sql.Int, limit)
      .query(`SELECT TOP (@limit) * FROM vw_BookingDetails ORDER BY booking_date DESC`);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/bookings/:id/complete', async (req, res) => {
  const { payment_method, amount_paid } = req.body;
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('booking_id',     sql.Int,            req.params.id)
      .input('payment_method', sql.VarChar,        payment_method || 'Cash')
      .input('amount_paid',    sql.Decimal(18, 2), amount_paid)
      .execute('sp_CompleteBooking');
    res.json({ message: 'Booking completed successfully' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ============================================================
//  CARS  (NOTE: Cars table has no driver_id column —
//         drivers are linked to BOOKINGS, not Cars.)
// ============================================================
router.get('/cars', async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request().query(`
      SELECT c.car_id, c.brand, c.model, c.year,
             c.category_id, c.transmission_type, c.fuel_type,
             c.price_per_day, c.seating_capacity, c.description,
             c.image_url, c.status_id, c.admin_id, c.owner_id,
             c.listing_status, c.rejection_reason, c.created_at,
             cc.category_name, cs.status_name,
             CASE WHEN c.owner_id IS NULL THEN 'Platform' ELSE 'Community' END AS source,
             u.name AS owner_name
      FROM Cars c
      JOIN Car_Categories cc ON c.category_id = cc.category_id
      JOIN Car_Status     cs ON c.status_id   = cs.status_id
      LEFT JOIN Car_Owners co ON c.owner_id  = co.owner_id
      LEFT JOIN Users u       ON co.user_id  = u.user_id
      ORDER BY c.car_id DESC
    `);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/cars', async (req, res) => {
  const {
    brand, model, year, category_id,
    transmission_type, fuel_type,
    price_per_day, seating_capacity,
    description, image_url
  } = req.body;
  try {
    const pool = await poolPromise;

    const adminR = await pool.request()
      .input('uid', sql.Int, req.user.user_id)
      .query('SELECT admin_id FROM Admins WHERE user_id = @uid');
    const admin_id = adminR.recordset[0]?.admin_id;
    if (!admin_id) return res.status(403).json({ message: 'Admin record not found' });

    const statusR = await pool.request()
      .query(`SELECT status_id FROM Car_Status WHERE status_name = 'Available'`);
    const status_id = statusR.recordset[0]?.status_id;

    await pool.request()
      .input('category_id',       sql.Int,            category_id)
      .input('status_id',         sql.Int,            status_id)
      .input('admin_id',          sql.Int,            admin_id)
      .input('brand',             sql.VarChar,        brand)
      .input('model',             sql.VarChar,        model)
      .input('year',              sql.Int,            year)
      .input('transmission_type', sql.VarChar,        transmission_type)
      .input('fuel_type',         sql.VarChar,        fuel_type)
      .input('price_per_day',     sql.Decimal(18, 2), price_per_day)
      .input('seating_capacity',  sql.Int,            seating_capacity)
      .input('description',       sql.VarChar,        description || null)
      .input('image_url',         sql.VarChar,        image_url   || null)
      .query(`
        INSERT INTO Cars
          (category_id, status_id, admin_id, brand, model, year,
           transmission_type, fuel_type, price_per_day,
           seating_capacity, description, image_url, listing_status)
        VALUES
          (@category_id, @status_id, @admin_id, @brand, @model, @year,
           @transmission_type, @fuel_type, @price_per_day,
           @seating_capacity, @description, @image_url, 'Approved')
      `);
    res.status(201).json({ message: 'Car added successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/cars/:id', async (req, res) => {
  const {
    brand, model, year, category_id,
    transmission_type, fuel_type,
    price_per_day, seating_capacity,
    description, image_url
  } = req.body;
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('car_id',            sql.Int,            req.params.id)
      .input('category_id',       sql.Int,            category_id)
      .input('brand',             sql.VarChar,        brand)
      .input('model',             sql.VarChar,        model)
      .input('year',              sql.Int,            year)
      .input('transmission_type', sql.VarChar,        transmission_type)
      .input('fuel_type',         sql.VarChar,        fuel_type)
      .input('price_per_day',     sql.Decimal(18, 2), price_per_day)
      .input('seating_capacity',  sql.Int,            seating_capacity)
      .input('description',       sql.VarChar,        description || null)
      .input('image_url',         sql.VarChar,        image_url   || null)
      .query(`
        UPDATE Cars
        SET category_id = @category_id,
            brand = @brand, model = @model, year = @year,
            transmission_type = @transmission_type,
            fuel_type = @fuel_type,
            price_per_day = @price_per_day,
            seating_capacity = @seating_capacity,
            description = @description,
            image_url = @image_url
        WHERE car_id = @car_id
      `);
    res.json({ message: 'Car details updated' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch('/cars/:id/status', async (req, res) => {
  const { status_name } = req.body;
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('car_id',      sql.Int,     req.params.id)
      .input('status_name', sql.VarChar, status_name)
      .query(`
        UPDATE Cars
        SET status_id = (SELECT status_id FROM Car_Status WHERE status_name = @status_name)
        WHERE car_id = @car_id
      `);
    res.json({ message: 'Car status updated' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/cars/:id', async (req, res) => {
  try {
    const pool = await poolPromise;

    const check = await pool.request()
      .input('car_id', sql.Int, req.params.id)
      .query(`SELECT COUNT(*) AS cnt FROM Bookings
               WHERE car_id = @car_id AND booking_status IN ('Confirmed','Pending')`);
    if (check.recordset[0].cnt > 0)
      return res.status(400).json({ message: 'Cannot remove — car has active bookings' });

    await pool.request()
      .input('car_id', sql.Int, req.params.id)
      .query('DELETE FROM Cars WHERE car_id = @car_id');
    res.json({ message: 'Car removed from fleet' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ============================================================
//  CAR LISTINGS (community-submitted cars awaiting approval)
// ============================================================
router.get('/listings', async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request().query(`
      SELECT c.car_id, c.brand, c.model, c.year, c.transmission_type, c.fuel_type,
             c.price_per_day, c.seating_capacity, c.description, c.image_url,
             c.listing_status, c.rejection_reason, c.created_at,
             cc.category_name,
             co.owner_id, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
      FROM Cars c
      JOIN Car_Categories cc ON c.category_id = cc.category_id
      JOIN Car_Owners co     ON c.owner_id    = co.owner_id
      JOIN Users u           ON co.user_id    = u.user_id
      ORDER BY
        CASE c.listing_status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 ELSE 2 END,
        c.created_at DESC
    `);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/listings/:id/approve', async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`UPDATE Cars
              SET listing_status = 'Approved', rejection_reason = NULL
              WHERE car_id = @id AND owner_id IS NOT NULL`);
    if (r.rowsAffected[0] === 0)
      return res.status(404).json({ message: 'Listing not found' });
    res.json({ message: 'Listing approved' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/listings/:id/reject', async (req, res) => {
  const { reason } = req.body;
  try {
    const pool = await poolPromise;
    const r = await pool.request()
      .input('id',     sql.Int,     req.params.id)
      .input('reason', sql.VarChar, reason || 'Did not meet quality standards')
      .query(`UPDATE Cars
              SET listing_status = 'Rejected', rejection_reason = @reason
              WHERE car_id = @id AND owner_id IS NOT NULL`);
    if (r.rowsAffected[0] === 0)
      return res.status(404).json({ message: 'Listing not found' });
    res.json({ message: 'Listing rejected' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ============================================================
//  CUSTOMERS
// ============================================================
router.get('/customers', async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request().query(`
      SELECT
        u.user_id, u.name, u.email, u.phone, u.cnic,
        u.registration_date, u.is_active,
        c.student_status,
        (SELECT COUNT(*) FROM Bookings b
           WHERE b.customer_id = c.customer_id) AS booking_count
      FROM Users u
      JOIN Customers c ON u.user_id = c.user_id
      ORDER BY u.registration_date DESC
    `);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch('/users/:id/status', async (req, res) => {
  const { is_active } = req.body;
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('uid',       sql.Int, req.params.id)
      .input('is_active', sql.Bit, is_active ? 1 : 0)
      .query('UPDATE Users SET is_active = @is_active WHERE user_id = @uid');
    res.json({ message: 'User status updated' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ============================================================
//  DRIVERS
// ============================================================
router.get('/drivers', async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request().query(`
      SELECT * FROM Drivers ORDER BY driver_id DESC
    `);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/drivers', async (req, res) => {
  const { name, phone, license_number, charge_per_day } = req.body;
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('name',           sql.VarChar,        name)
      .input('phone',          sql.VarChar,        phone)
      .input('license_number', sql.VarChar,        license_number)
      .input('charge_per_day', sql.Decimal(18, 2), charge_per_day)
      .query(`INSERT INTO Drivers (name, phone, license_number, charge_per_day)
               VALUES (@name, @phone, @license_number, @charge_per_day)`);
    res.status(201).json({ message: 'Driver added' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch('/drivers/:id/status', async (req, res) => {
  const { availability_status } = req.body;
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('driver_id',           sql.Int,     req.params.id)
      .input('availability_status', sql.VarChar, availability_status)
      .query(`UPDATE Drivers SET availability_status = @availability_status
               WHERE driver_id = @driver_id`);
    res.json({ message: 'Driver status updated' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ============================================================
//  DRIVER APPLICATIONS
// ============================================================
router.get('/driver-applications', async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request().query(`
      SELECT * FROM Driver_Applications
      ORDER BY
        CASE status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 ELSE 2 END,
        applied_at DESC
    `);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/driver-applications/:id/approve', async (req, res) => {
  try {
    const pool = await poolPromise;
    const adminR = await pool.request()
      .input('uid', sql.Int, req.user.user_id)
      .query('SELECT admin_id FROM Admins WHERE user_id = @uid');
    const admin_id = adminR.recordset[0]?.admin_id;
    if (!admin_id) return res.status(403).json({ message: 'Admin record not found' });

    const result = await pool.request()
      .input('application_id', sql.Int, req.params.id)
      .input('admin_id',       sql.Int, admin_id)
      .execute('sp_ApproveDriverApplication');
    res.json({
      message: 'Driver approved and account created',
      ...result.recordset[0],
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.post('/driver-applications/:id/reject', async (req, res) => {
  const { reason } = req.body;
  try {
    const pool = await poolPromise;
    const adminR = await pool.request()
      .input('uid', sql.Int, req.user.user_id)
      .query('SELECT admin_id FROM Admins WHERE user_id = @uid');
    const admin_id = adminR.recordset[0]?.admin_id;
    if (!admin_id) return res.status(403).json({ message: 'Admin record not found' });

    await pool.request()
      .input('application_id', sql.Int,     req.params.id)
      .input('admin_id',       sql.Int,     admin_id)
      .input('reason',         sql.VarChar, reason || null)
      .execute('sp_RejectDriverApplication');
    res.json({ message: 'Application rejected' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ============================================================
//  REVENUE REPORT
// ============================================================
router.get('/revenue', async (req, res) => {
  const { from_date, to_date } = req.query;
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('from_date', sql.Date, from_date || null)
      .input('to_date',   sql.Date, to_date   || null)
      .execute('sp_RevenueReport');
    res.json({
      summary:     result.recordsets[0]?.[0] || null,
      by_category: result.recordsets[1]      || [],
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
