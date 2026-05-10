const express = require('express');
const router = express.Router();
const { sql, poolPromise } = require('../config/db');
const { protect } = require('../middleware/authMiddleware');

// Helper: resolve customer_id for the authenticated user
async function getCustomerId(pool, userId) {
  const r = await pool.request()
    .input('uid', sql.Int, userId)
    .query('SELECT customer_id FROM Customers WHERE user_id = @uid');
  return r.recordset[0]?.customer_id || null;
}

// POST /api/bookings  - create booking via stored procedure
router.post('/', protect, async (req, res) => {
  const { car_id, driver_id, start_date, end_date, service_ids } = req.body;
  if (!car_id || !start_date || !end_date)
    return res.status(400).json({ message: 'car_id, start_date and end_date are required' });

  try {
    const pool = await poolPromise;
    const customer_id = await getCustomerId(pool, req.user.user_id);
    if (!customer_id) return res.status(403).json({ message: 'Only customers can book cars' });

    const result = await pool.request()
      .input('customer_id', sql.Int,     customer_id)
      .input('car_id',      sql.Int,     car_id)
      .input('driver_id',   sql.Int,     driver_id || null)
      .input('start_date',  sql.Date,    start_date)
      .input('end_date',    sql.Date,    end_date)
      .input('service_ids', sql.VarChar, service_ids || null)
      .execute('sp_CreateBooking');

    res.status(201).json(result.recordset[0]);
  } catch (err) {
    console.error('Create booking error:', err);
    res.status(400).json({ message: err.message });
  }
});

// GET /api/bookings/my  - the logged-in customer's bookings
router.get('/my', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const customer_id = await getCustomerId(pool, req.user.user_id);
    if (!customer_id) return res.json([]);

    const result = await pool.request()
      .input('cid', sql.Int, customer_id)
      .query(`SELECT * FROM vw_BookingDetails
               WHERE customer_id = @cid
               ORDER BY booking_date DESC`);
    res.json(result.recordset);
  } catch (err) {
    console.error('Fetch my bookings error:', err);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/bookings/:id  - single booking (owner customer or admin)
router.get('/:id', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query('SELECT * FROM vw_BookingDetails WHERE booking_id = @id');
    const booking = r.recordset[0];
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (req.user.role !== 'Admin' && booking.customer_user_id !== req.user.user_id)
      return res.status(403).json({ message: 'Access denied' });

    res.json(booking);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/bookings/:id/receipt  - retrievable receipt
router.get('/:id/receipt', protect, async (req, res) => {
  try {
    const pool = await poolPromise;

    const auth = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query('SELECT * FROM vw_BookingDetails WHERE booking_id = @id');
    const booking = auth.recordset[0];
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (req.user.role !== 'Admin' && booking.customer_user_id !== req.user.user_id)
      return res.status(403).json({ message: 'Access denied' });

    const recR = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`SELECT receipt_id, total_amount, rental_days, tax_amount, generated_date
               FROM Receipts WHERE booking_id = @id`);

    const services = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`SELECT bs.service_id, es.service_name, es.service_cost_type, bs.service_cost_snapshot
               FROM Booking_Services bs
               JOIN Extra_Services es ON bs.service_id = es.service_id
               WHERE bs.booking_id = @id`);

    res.json({
      booking,
      receipt:  recR.recordset[0] || null,
      services: services.recordset,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/bookings/:id/cancel
router.put('/:id/cancel', protect, async (req, res) => {
  try {
    const pool = await poolPromise;

    if (req.user.role !== 'Admin') {
      const own = await pool.request()
        .input('id',  sql.Int, req.params.id)
        .input('uid', sql.Int, req.user.user_id)
        .query(`SELECT 1 FROM Bookings b
                 JOIN Customers c ON b.customer_id = c.customer_id
                 WHERE b.booking_id = @id AND c.user_id = @uid`);
      if (!own.recordset.length)
        return res.status(403).json({ message: 'You can only cancel your own bookings' });
    }

    await pool.request()
      .input('booking_id', sql.Int, req.params.id)
      .execute('sp_CancelBooking');
    res.json({ message: 'Booking cancelled' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT /api/bookings/:id/complete  - admin only
router.put('/:id/complete', protect, async (req, res) => {
  if (req.user.role !== 'Admin')
    return res.status(403).json({ message: 'Admin access only' });
  const { payment_method, amount_paid } = req.body;
  try {
    const pool = await poolPromise;
    await pool.request()
      .input('booking_id',     sql.Int,     req.params.id)
      .input('payment_method', sql.VarChar, payment_method || 'Cash')
      .input('amount_paid',    sql.Decimal(18, 2), amount_paid)
      .execute('sp_CompleteBooking');
    res.json({ message: 'Booking completed' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
