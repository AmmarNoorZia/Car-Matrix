const express = require('express');
const router = express.Router();
const { sql, poolPromise } = require('../config/db');
const { protect } = require('../middleware/authMiddleware');

// Helper: resolve owner_id for a user (or null if not an owner)
async function getOwnerId(pool, userId) {
  const r = await pool.request()
    .input('uid', sql.Int, userId)
    .query('SELECT owner_id FROM Car_Owners WHERE user_id = @uid');
  return r.recordset[0]?.owner_id || null;
}

// POST /api/owners/apply  - become a car owner (existing user upgrade)
router.post('/apply', protect, async (req, res) => {
  const { bank_account } = req.body;
  try {
    const pool = await poolPromise;

    // Must be a Customer
    const u = await pool.request()
      .input('uid', sql.Int, req.user.user_id)
      .query('SELECT role FROM Users WHERE user_id = @uid');
    if (u.recordset[0]?.role !== 'Customer')
      return res.status(403).json({ message: 'Only customer accounts can become owners' });

    const existing = await getOwnerId(pool, req.user.user_id);
    if (existing) return res.status(400).json({ message: 'You are already registered as an owner' });

    const r = await pool.request()
      .input('uid',  sql.Int,     req.user.user_id)
      .input('bank', sql.VarChar, bank_account || null)
      .query(`INSERT INTO Car_Owners (user_id, bank_account)
               OUTPUT INSERTED.owner_id
               VALUES (@uid, @bank)`);
    res.status(201).json({
      message: 'You are now registered as a car owner',
      owner_id: r.recordset[0].owner_id,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/owners/me  - dashboard data for the logged-in owner
router.get('/me', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request()
      .input('uid', sql.Int, req.user.user_id)
      .query(`SELECT * FROM vw_OwnerDashboard WHERE user_id = @uid`);
    if (!r.recordset[0]) return res.status(404).json({ message: 'Not registered as owner' });
    res.json(r.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/owners/cars  - the logged-in owner's cars
router.get('/cars', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const owner_id = await getOwnerId(pool, req.user.user_id);
    if (!owner_id) return res.json([]);

    const r = await pool.request()
      .input('oid', sql.Int, owner_id)
      .query(`
        SELECT c.car_id, c.brand, c.model, c.year,
               c.transmission_type, c.fuel_type, c.price_per_day,
               c.seating_capacity, c.description, c.image_url,
               c.listing_status, c.rejection_reason, c.created_at,
               cc.category_name, cs.status_name
        FROM Cars c
        JOIN Car_Categories cc ON c.category_id = cc.category_id
        JOIN Car_Status     cs ON c.status_id   = cs.status_id
        WHERE c.owner_id = @oid
        ORDER BY c.created_at DESC
      `);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/owners/cars  - submit a new car for approval
router.post('/cars', protect, async (req, res) => {
  const {
    brand, model, year, category_id,
    transmission_type, fuel_type,
    price_per_day, seating_capacity,
    description, image_url,
  } = req.body;
  if (!brand || !model || !year || !category_id || !price_per_day)
    return res.status(400).json({ message: 'Missing required fields' });

  try {
    const pool = await poolPromise;
    const owner_id = await getOwnerId(pool, req.user.user_id);
    if (!owner_id) return res.status(403).json({ message: 'Register as an owner first' });

    const statusR = await pool.request()
      .query(`SELECT status_id FROM Car_Status WHERE status_name = 'Available'`);
    const status_id = statusR.recordset[0]?.status_id;

    await pool.request()
      .input('category_id',       sql.Int,            category_id)
      .input('status_id',         sql.Int,            status_id)
      .input('owner_id',          sql.Int,            owner_id)
      .input('brand',             sql.VarChar,        brand)
      .input('model',             sql.VarChar,        model)
      .input('year',              sql.Int,            year)
      .input('transmission_type', sql.VarChar,        transmission_type)
      .input('fuel_type',         sql.VarChar,        fuel_type)
      .input('price_per_day',     sql.Decimal(18, 2), price_per_day)
      .input('seating_capacity',  sql.Int,            seating_capacity || 5)
      .input('description',       sql.VarChar,        description || null)
      .input('image_url',         sql.VarChar,        image_url   || null)
      .query(`
        INSERT INTO Cars
          (category_id, status_id, owner_id, brand, model, year,
           transmission_type, fuel_type, price_per_day,
           seating_capacity, description, image_url, listing_status)
        VALUES
          (@category_id, @status_id, @owner_id, @brand, @model, @year,
           @transmission_type, @fuel_type, @price_per_day,
           @seating_capacity, @description, @image_url, 'Pending')
      `);
    res.status(201).json({ message: 'Listing submitted — awaiting admin approval' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/owners/cars/:id  - remove your own listing (only if no active bookings)
router.delete('/cars/:id', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const owner_id = await getOwnerId(pool, req.user.user_id);
    if (!owner_id) return res.status(403).json({ message: 'Register as an owner first' });

    const own = await pool.request()
      .input('cid', sql.Int, req.params.id)
      .input('oid', sql.Int, owner_id)
      .query('SELECT 1 FROM Cars WHERE car_id = @cid AND owner_id = @oid');
    if (!own.recordset.length) return res.status(403).json({ message: 'Not your car' });

    const active = await pool.request()
      .input('cid', sql.Int, req.params.id)
      .query(`SELECT COUNT(*) AS cnt FROM Bookings
               WHERE car_id = @cid AND booking_status IN ('Pending','Confirmed')`);
    if (active.recordset[0].cnt > 0)
      return res.status(400).json({ message: 'Cannot delete — car has active bookings' });

    await pool.request()
      .input('cid', sql.Int, req.params.id)
      .query('DELETE FROM Cars WHERE car_id = @cid');
    res.json({ message: 'Listing removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/owners/earnings  - earnings ledger
router.get('/earnings', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const owner_id = await getOwnerId(pool, req.user.user_id);
    if (!owner_id) return res.json([]);

    const r = await pool.request()
      .input('oid', sql.Int, owner_id)
      .query(`
        SELECT oe.earning_id, oe.booking_id, oe.car_id,
               oe.booking_total, oe.commission, oe.owner_payout,
               oe.payout_status, oe.created_at, oe.paid_at,
               c.brand + ' ' + c.model + ' (' + CAST(c.year AS VARCHAR) + ')' AS car_name
        FROM Owner_Earnings oe
        JOIN Cars c ON oe.car_id = c.car_id
        WHERE oe.owner_id = @oid
        ORDER BY oe.created_at DESC
      `);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/owners/bookings  - bookings on this owner's cars
router.get('/bookings', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const owner_id = await getOwnerId(pool, req.user.user_id);
    if (!owner_id) return res.json([]);

    const r = await pool.request()
      .input('oid', sql.Int, owner_id)
      .query(`
        SELECT b.*
        FROM vw_BookingDetails b
        JOIN Cars c ON b.car_id = c.car_id
        WHERE c.owner_id = @oid
        ORDER BY b.booking_date DESC
      `);
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
