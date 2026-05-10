const express = require('express');
const router = express.Router();
const { sql, poolPromise } = require('../config/db');

// GET /api/cars/search  - search via stored procedure
router.get('/search', async (req, res) => {
  const { start, end, category, transmission, fuel, minPrice, maxPrice, minSeats } = req.query;
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('start_date',   sql.Date,           start ? start : null)
      .input('end_date',     sql.Date,           end   ? end   : null)
      .input('category_id',  sql.Int,            category    || null)
      .input('transmission', sql.VarChar,        transmission || null)
      .input('fuel_type',    sql.VarChar,        fuel        || null)
      .input('min_price',    sql.Decimal(18, 2), minPrice    || null)
      .input('max_price',    sql.Decimal(18, 2), maxPrice    || null)
      .input('min_seats',    sql.Int,            minSeats    || null)
      .execute('sp_SearchAvailableCars');
    res.json(result.recordset);
  } catch (err) {
    console.error('Search cars error:', err);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/cars/:id  - detail
router.get('/:id', async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('car_id', sql.Int, req.params.id)
      .query(`
        SELECT c.*, cc.category_name, cs.status_name,
               CASE WHEN c.owner_id IS NULL THEN 'Platform' ELSE 'Community' END AS source,
               u.name AS owner_name,
               ISNULL(AVG(CAST(r.rating AS FLOAT)), 0) AS avg_rating,
               COUNT(r.review_id) AS total_reviews
        FROM Cars c
        JOIN Car_Categories cc ON c.category_id = cc.category_id
        JOIN Car_Status     cs ON c.status_id   = cs.status_id
        LEFT JOIN Car_Owners co ON c.owner_id  = co.owner_id
        LEFT JOIN Users u       ON co.user_id  = u.user_id
        LEFT JOIN Reviews   r   ON c.car_id    = r.car_id
        WHERE c.car_id = @car_id
        GROUP BY c.car_id, c.category_id, c.status_id, c.admin_id, c.owner_id,
                 c.brand, c.model, c.year, c.transmission_type, c.fuel_type,
                 c.price_per_day, c.seating_capacity, c.description, c.image_url,
                 c.listing_status, c.rejection_reason, c.created_at,
                 cc.category_name, cs.status_name, u.name
      `);
    if (!result.recordset[0]) return res.status(404).json({ message: 'Car not found' });
    res.json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/cars/categories  - dropdown helper
router.get('/meta/categories', async (req, res) => {
  try {
    const pool = await poolPromise;
    const r = await pool.request().query('SELECT * FROM Car_Categories ORDER BY category_name');
    res.json(r.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
