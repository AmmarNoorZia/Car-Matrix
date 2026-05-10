const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { sql, poolPromise } = require('../config/db');
const { protect } = require('../middleware/authMiddleware');

// GET /api/users/me  - current profile
router.get('/me', protect, async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('user_id', sql.Int, req.user.user_id)
      .query(`
        SELECT u.user_id, u.name, u.email, u.phone, u.cnic, u.role,
               u.registration_date,
               c.driving_license_number, c.license_upload_path, c.student_status,
               (SELECT owner_id FROM Car_Owners WHERE user_id = u.user_id) AS owner_id
        FROM Users u
        LEFT JOIN Customers c ON u.user_id = c.user_id
        WHERE u.user_id = @user_id
      `);
    if (!result.recordset[0]) return res.status(404).json({ message: 'User not found' });
    res.json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/users/me  - update profile / license
router.put('/me', protect, async (req, res) => {
  const { name, phone, driving_license_number, license_upload_path } = req.body;
  try {
    const pool = await poolPromise;

    if (phone && !/^0\d{10}$/.test(phone))
      return res.status(400).json({ message: 'Phone must be 11 digits starting with 0' });

    await pool.request()
      .input('user_id', sql.Int,     req.user.user_id)
      .input('name',    sql.VarChar, name)
      .input('phone',   sql.VarChar, phone)
      .query('UPDATE Users SET name = @name, phone = @phone WHERE user_id = @user_id');

    if (req.user.role === 'Customer') {
      await pool.request()
        .input('user_id', sql.Int,     req.user.user_id)
        .input('license', sql.VarChar, driving_license_number || null)
        .input('path',    sql.VarChar, license_upload_path    || null)
        .query(`
          UPDATE Customers
          SET driving_license_number = @license,
              license_upload_path    = @path
          WHERE user_id = @user_id
        `);
    }

    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/users/me/password  - change password
router.put('/me/password', protect, async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password)
    return res.status(400).json({ message: 'Current and new password required' });
  if (!/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(new_password))
    return res.status(400).json({ message: 'New password must be 8+ chars with 1 uppercase & 1 number' });

  try {
    const pool = await poolPromise;
    const r = await pool.request()
      .input('uid', sql.Int, req.user.user_id)
      .query('SELECT password_hash FROM Users WHERE user_id = @uid');
    const user = r.recordset[0];
    if (!user) return res.status(404).json({ message: 'User not found' });

    const ok = await bcrypt.compare(current_password, user.password_hash);
    if (!ok) return res.status(400).json({ message: 'Current password is incorrect' });

    const hash = await bcrypt.hash(new_password, 10);
    await pool.request()
      .input('uid',  sql.Int,     req.user.user_id)
      .input('hash', sql.VarChar, hash)
      .query('UPDATE Users SET password_hash = @hash WHERE user_id = @uid');

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
