const express = require('express');
const router = express.Router();
const { sql, poolPromise } = require('../config/db');
const { protect } = require('../middleware/authMiddleware');

// POST /api/reviews  - submit a review
router.post('/', protect, async (req, res) => {
  const { car_id, rating, review_text } = req.body;
  if (!car_id || !rating)
    return res.status(400).json({ message: 'car_id and rating are required' });
  if (rating < 1 || rating > 5)
    return res.status(400).json({ message: 'Rating must be between 1 and 5' });

  try {
    const pool = await poolPromise;

    const cust = await pool.request()
      .input('uid', sql.Int, req.user.user_id)
      .query('SELECT customer_id FROM Customers WHERE user_id = @uid');
    const customer_id = cust.recordset[0]?.customer_id;
    if (!customer_id) return res.status(403).json({ message: 'Customer access required' });

    // Verify a Completed booking exists for this customer + car
    const rented = await pool.request()
      .input('cid', sql.Int, customer_id)
      .input('car', sql.Int, car_id)
      .query(`SELECT TOP 1 1 FROM Bookings
               WHERE customer_id = @cid AND car_id = @car
                 AND booking_status = 'Completed'`);
    if (rented.recordset.length === 0)
      return res.status(403).json({
        message: 'You can only review cars you have successfully rented and returned'
      });

    await pool.request()
      .input('cid',    sql.Int,     customer_id)
      .input('car',    sql.Int,     car_id)
      .input('rating', sql.Int,     rating)
      .input('text',   sql.VarChar, review_text || null)
      .query(`
        IF NOT EXISTS (SELECT 1 FROM Reviews WHERE customer_id = @cid AND car_id = @car)
          INSERT INTO Reviews (customer_id, car_id, rating, review_text)
          VALUES (@cid, @car, @rating, @text)
        ELSE
          UPDATE Reviews
          SET rating = @rating, review_text = @text, review_date = GETDATE()
          WHERE customer_id = @cid AND car_id = @car
      `);

    res.status(201).json({ message: 'Review submitted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/reviews/car/:id  - reviews for a specific car
router.get('/car/:id', async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        SELECT r.review_id, r.rating, r.review_text, r.review_date,
               u.name AS customer_name
        FROM Reviews r
        JOIN Customers c ON r.customer_id = c.customer_id
        JOIN Users u     ON c.user_id     = u.user_id
        WHERE r.car_id = @id
        ORDER BY r.review_date DESC
      `);

    const stats = await pool.request()
      .input('id', sql.Int, req.params.id)
      .query(`
        SELECT ISNULL(AVG(CAST(rating AS FLOAT)), 0) AS avg_rating,
               COUNT(*) AS total_reviews
        FROM Reviews WHERE car_id = @id
      `);

    res.json({
      reviews: result.recordset,
      stats:   stats.recordset[0],
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/reviews/eligibility/:carId  - can the current user review this car?
router.get('/eligibility/:carId', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const cust = await pool.request()
      .input('uid', sql.Int, req.user.user_id)
      .query('SELECT customer_id FROM Customers WHERE user_id = @uid');
    const customer_id = cust.recordset[0]?.customer_id;
    if (!customer_id) return res.json({ can_review: false, existing: null });

    const r = await pool.request()
      .input('cid', sql.Int, customer_id)
      .input('car', sql.Int, req.params.carId)
      .query(`
        SELECT
          (SELECT TOP 1 1 FROM Bookings
            WHERE customer_id = @cid AND car_id = @car AND booking_status = 'Completed') AS has_completed,
          (SELECT TOP 1 review_id FROM Reviews WHERE customer_id = @cid AND car_id = @car) AS existing_review_id,
          (SELECT TOP 1 rating FROM Reviews WHERE customer_id = @cid AND car_id = @car) AS existing_rating,
          (SELECT TOP 1 review_text FROM Reviews WHERE customer_id = @cid AND car_id = @car) AS existing_text
      `);

    const row = r.recordset[0];
    res.json({
      can_review: !!row.has_completed,
      existing: row.existing_review_id ? {
        review_id: row.existing_review_id,
        rating:    row.existing_rating,
        review_text: row.existing_text,
      } : null,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
