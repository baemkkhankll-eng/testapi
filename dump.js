const express = require('express');
const cors = require('cors');
const Datastore = require('nedb-promises');
const axios = require('axios');
const cheerio = require('cheerio');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 🔒 ตั้งค่า CORS ให้หน้าเว็บ HTML จากทุกที่สามารถยิง API เข้ามาได้โดยไม่ติด Error
app.use(cors({
    origin: '*', 
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// ==========================================
// 1. SETUP ฐานข้อมูลจำลอง (Database)
// ==========================================
const db = new Datastore({ filename: 'users.db', autoload: true });

async function seedDatabase() {
    const count = await db.count({});
    if (count === 0) {
        await db.insert([
            { username: 'admin_ghost', password_hash: '$2b$12$K3vX9yZ...', role: 'owner', hwid: '9A8B-7C6D', status: 'active' },
            { username: 'hyzen_user', password_hash: '$2b$12$QwErtY1...', role: 'member', hwid: '1A2B-3C4D', status: 'active' }
        ]);
        console.log('🌱 Seeded initial backup data.');
    }
}
seedDatabase();

// ==========================================
// 2. MIDDLEWARE (ระบบรักษาความปลอดภัย)
// ==========================================
const authAdmin = (req, res, next) => {
    const adminToken = req.headers['authorization'];
    // ใช้ค่าจาก Render หรือถ้าลืมตั้งจะใช้ค่าเริ่มต้นด้านหลัง
    const SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'GhostSyncDumpKey2026!#';

    if (!adminToken || adminToken !== SECRET_KEY) {
        return res.status(403).json({ success: false, message: 'Unauthorized access! รหัสผ่านไม่ถูกต้อง' });
    }
    next();
};

// ==========================================
// 3. API ENDPOINTS (เส้นทางดึงข้อมูล)
// ==========================================

// 📌 [GET] หน้าแรกสุด (ป้องกันปัญหา Cannot GET /)
app.get('/', (req, res) => {
    res.send('🔮 GhostSync & Hyzen Store - Advanced API Server is Online and Running!');
});

// 📌 [GET] Endpoint 1: ดัมพ์ข้อมูลผู้ใช้จากฐานข้อมูล
app.get('/api/dump/users', authAdmin, async (req, res) => {
    try {
        const users = await db.find({});
        res.json({
            success: true,
            type: 'database_dump',
            total: users.length,
            data: users
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// 📌 [GET] Endpoint 2: ดึงโครงสร้างเว็บ HTML และลิงก์ CSS (Web Scraper)
app.get('/api/dump/web', authAdmin, async (req, res) => {
    const targetUrl = req.query.url;

    if (!targetUrl) {
        return res.status(400).json({ success: false, message: 'Please provide a target URL! (?url=...)' });
    }

    try {
        const response = await axios.get(targetUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
        });

        const $ = cheerio.load(response.data);
        const cssLinks = [];
        
        $('link[rel="stylesheet"]').each((i, el) => {
            cssLinks.push($(el).attr('href'));
        });

        res.json({
            success: true,
            type: 'web_structure_dump',
            target: targetUrl,
            html_preview: response.data.substring(0, 2000), // ส่งไปแค่ 2000 ตัวอักษรกันเว็บค้าง
            detected_css_links: cssLinks
        });
    } catch (error) {
        res.status(500).json({ success: false, message: `Failed to dump web: ${error.message}` });
    }
});

// 📌 [GET] Endpoint 3: ดึงซอร์สโค้ดไฟล์สคริปต์ดิบ (Script Dumper)
app.get('/api/dump/script', authAdmin, async (req, res) => {
    const targetUrl = req.query.url;

    if (!targetUrl) {
        return res.status(400).json({ success: false, message: 'Please provide a raw script URL! (?url=...)' });
    }

    try {
        const response = await axios.get(targetUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
        });

        res.json({
            success: true,
            type: 'script_dump',
            target: targetUrl,
            script_content: response.data 
        });
    } catch (error) {
        res.status(500).json({ success: false, message: `Failed to dump script: ${error.message}` });
    }
});

// ==========================================
// 4. สั่งเปิดเซิร์ฟเวอร์
// ==========================================
app.listen(PORT, () => {
    console.log(`🚀 API Server is running on port ${PORT}`);
});
