const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");

const app = express();
const PORT = 3001;
const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'new_res2',
    password: 'postgres', // ضع الباسورد بتاع postgres
    port: 5432,
});
pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.error("❌ Connection failed:", err);
    } else {
        console.log("✅ Connected to PostgreSQL:", res.rows[0]);
    }
});

app.use(cors());
app.use(bodyParser.json());

// 🔐 Driver login
app.post("/driver/login", async (req, res) => {
    const { phone, password } = req.body;

    // ✅ 1) تأكد إن الاتنين مبعوتين
    if (!phone || !password) {
        return res.status(400).json({
            success: false,
            error: "phone and password are required",
        });
    }

    // ✅ 2) تأكد إن الباسورد 6 حروف/أرقام على الأقل (من ناحية السيرفر كمان)
    if (password.length < 6) {
        return res.status(400).json({
            success: false,
            error: "password must be at least 6 characters",
        });
    }

    try {
        // ✅ 3) ندوّر على السواق برقم التليفون + الباسورد
        const result = await pool.query(
            `
            SELECT id, name, phone
            FROM drivers
            WHERE phone = $1 AND password_hash = $2
            `,
            [phone, password]
        );

        // لو مفيش ولا صف → يا رقم غلط يا باسورد غلط
        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                error: "Invalid phone or password",
            });
        }

        const driver = result.rows[0];

        // ✅ 4) رجّع بيانات السواق الأساسية
        return res.json({
            success: true,
            driver: {
                id: driver.id,
                name: driver.name,
                phone: driver.phone,
            },
        });
    } catch (err) {
        console.error("❌ Login DB error:", err);
        return res.status(500).json({
            success: false,
            error: "Server error",
        });
    }
});


let drivers = {};

app.post("/driver/location", (req, res) => {
    const data = req.body;
    const driverId = data.driver_id || "unknown";

    drivers[driverId] = {
        order_id: data.order_id || null,
        driver_lat: data.driver_lat,
        driver_lng: data.driver_lng,
        dest_lat: data.dest_lat || null,
        dest_lng: data.dest_lng || null,
        leg: data.leg || null,
        timestamp: new Date().toISOString(),
    };

    console.log("📍 New driver update:", drivers[driverId]);
    res.json({ status: "ok", message: "Location updated" });
});

app.get("/drivers", (req, res) => {
    res.json(drivers);
});

// 👈 خلي السيرفر يسمع على كل الكروت
app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
