import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import bcrypt from 'bcrypt';

const router = express.Router();

// Get all drivers
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM drivers ORDER BY id ASC'
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get drivers error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch drivers' });
  }
});

// Get single driver (with ID validation)
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ID is a number
    if (isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        error: 'Invalid driver ID'
      });
    }

    const result = await pool.query(
      'SELECT * FROM drivers WHERE id = $1',
      [parseInt(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Driver not found' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Get driver error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch driver' });
  }
});

// Create new driver
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { name, phone, vehicle_type, license_plate, status, password } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({
        success: false,
        error: 'Name, phone and password are required'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO drivers (name, phone, vehicle_type, license_plate, status, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [name, phone, vehicle_type || null, license_plate || null, status || 'available', hashedPassword]
    );

    res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'تم إضافة السائق بنجاح'
    });
  } catch (error) {
    console.error('Create driver error:', error);
    res.status(500).json({ success: false, error: 'Failed to create driver' });
  }
});

// Update driver
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, vehicle_type, license_plate, status } = req.body;

    if (isNaN(parseInt(id))) {
      return res.status(400).json({ success: false, error: 'Invalid driver ID' });
    }

    const result = await pool.query(
      `UPDATE drivers 
       SET name = $1, phone = $2, vehicle_type = $3, 
           license_plate = $4, status = $5
       WHERE id = $6
       RETURNING *`,
      [name, phone, vehicle_type, license_plate, status, parseInt(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Driver not found' });
    }

    res.json({
      success: true,
      data: result.rows[0],
      message: 'تم تحديث بيانات السائق'
    });
  } catch (error) {
    console.error('Update driver error:', error);
    res.status(500).json({ success: false, error: 'Failed to update driver' });
  }
});

// Delete driver
/*router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    if (isNaN(parseInt(id))) {
      return res.status(400).json({ success: false, error: 'Invalid driver ID' });
    }
    
    // Check if driver has active orders
    const activeOrders = await pool.query(
      `SELECT COUNT(*) as count FROM orders 
       WHERE driver_id = $1 AND status NOT IN ('Delivered', 'Cancelled')`,
      [parseInt(id)]
    );
    
    if (parseInt(activeOrders.rows[0].count) > 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'لا يمكن حذف السائق لديه طلبات نشطة' 
      });
    }
    
    const result = await pool.query(
      'DELETE FROM drivers WHERE id = $1 RETURNING *',
      [parseInt(id)]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Driver not found' });
    }
    
    res.json({ 
      success: true,
      message: 'تم حذف السائق بنجاح'
    });
  } catch (error) {
    console.error('Delete driver error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete driver' });
  }
});*/
// Delete driver
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (isNaN(parseInt(id))) {
      return res.status(400).json({ success: false, error: 'Invalid driver ID' });
    }

    const result = await pool.query(
      'DELETE FROM drivers WHERE id = $1 RETURNING *',
      [parseInt(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Driver not found' });
    }

    res.json({
      success: true,
      message: 'تم حذف السائق بنجاح'
    });
  } catch (error) {
    console.error('Delete driver error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete driver' });
  }
});

// Update driver location (for mobile app)
router.put('/:id/location', async (req, res) => {
  try {
    const { id } = req.params;
    const { latitude, longitude } = req.body;

    if (isNaN(parseInt(id))) {
      return res.status(400).json({ success: false, error: 'Invalid driver ID' });
    }

    await pool.query(
      'UPDATE drivers SET latitude=$1, longitude=$2, last_updated=NOW() WHERE id=$3',
      [latitude, longitude, parseInt(id)]
    );

    res.json({ success: true, message: 'Driver location updated ✅' });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({ success: false, error: 'Failed to update location' });
  }
});

export default router;
