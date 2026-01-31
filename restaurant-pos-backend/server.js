import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import pool from "./db.js";

// Import all routes
import driverRoutes from "./routes/driverRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import menuRoutes from "./routes/menuRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import hallRoutes from './routes/hallRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import driverLocationRoutes from './routes/driverLocationRoutes.js';
import statisticsRoutes from './routes/statisticsRoutes.js';
import expensesRoutes from './routes/expensesRoutes.js';
import kitchenRoutes from './routes/kitchenRoutes.js';
import printerRoutes from './routes/printerRoutes.js';
import zoneRoutes from './routes/zoneRoutes.js';
import employeeRoutes from './routes/employeeRoutes.js';
// Add import
import reportRoutes from './routes/reportRoutes.js';
// Add import
import recipeRoutes from './routes/recipeRoutes.js';
// Add import
import inventoryRoutes from './routes/inventoryRoutes.js';

import shiftRoutes from './routes/shiftRoutes.js';

import userRoutes from './routes/userRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import activityRoutes from './routes/activityRoutes.js';

// Add route




// Add this line with your other routes:



// Add this line with your other routes


dotenv.config();

const app = express();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Test database connection
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('❌ Database connection failed:', err);
  } else {
    console.log('✅ Database connected successfully');
  }
});

// Routes
app.use("/api/drivers", driverRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/customers", customerRoutes);
app.use('/api/halls', hallRoutes);
app.use('/api', adminRoutes);
app.use('/api/tracking', driverLocationRoutes);
app.use('/api/statistics', statisticsRoutes);
app.use('/api/expenses', expensesRoutes);
app.use('/api/kitchens', kitchenRoutes);
app.use('/api/printers', printerRoutes);
app.use('/api/zones', zoneRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/recipes', recipeRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/shifts', shiftRoutes);


app.use('/api/users', userRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/activity', activityRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "Restaurant POS Backend is running ✅",
    version: "1.0.0",
    endpoints: {
      drivers: "/api/drivers",
      orders: "/api/orders",
      auth: "/api/auth",
      menu: "/api/menu",
      customers: "/api/customers",
      admin: "/api/admin"
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Something went wrong!',
    message: err.message
  });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});