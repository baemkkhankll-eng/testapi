const express = require('express');
const cors = require('cors');
const Datastore = require('nedb-promises');
const axios = require('axios');
const cheerio = require('cheerio');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 1. ฐานข้อมูลจำลองเก็บข้อมูลผู้ใช้และรหัสผ่าน
const db = new Datastore({ filename: 'users.db', autoload: true });

app.use(cors());
app.use(express.json());

// ใส่ข้อมูลจำลองถ้าระบบว่าง
async function seedDatabase() {
    const count = await db.count({});
    if (count === 0) {
        await db.insert([
            { username: 'admin_ghost', password_hash: '$2b$12$K3vX9yZ...', role: 'owner' },
            { username: 'hyzen_user', password_hash: '$2b$12$QwErtY1...', role: 'member' }
        ]);
    }
}
seedDatabase();

// 🔒 Middleware ตรวจสอบรหัสผ่านลับ (SECRET_KEY)
const authAdmin = (req, res, next) => {
    const adminToken = req.headers['authorization'];
    const SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'MY_SUPER_SECRET_KEY_123';

    if (!adminToken || adminToken !== SECRET_KEY) {
        return res.status(403).json({ success: false, message: 'Unauthorized access!' });
    }
    next();
};

// หน้าแรกต้อนรับ
app.get('/', (req, res) => {
    res.send('🔮 GhostSync & Hyzen Store - Advanced Dump API Online!');
});

// 📌 [GET] Endpoint 1: ดัมพ์ข้อมูลผู้ใช้และรหัสผ่านจากฐานข้อมูลของเราเอง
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

// 📌 [GET] Endpoint 2: ดึงโครงสร้างโค้ด HTML/CSS จากหน้าเว็บภายนอก (Web Scraper)
// วิธีใช้: /api/dump/web?url=https://example.com
app.get('/api/dump/web', authAdmin, async (req, res) => {
    const targetUrl = req.query.url;

    if (!targetUrl) {
        return res.status(400).json({ success: false, message: 'Please provide a target URL! (?url=...)' });
    }

    try {
        // ยิง HTTPS Request ไปอ่านหน้าเว็บเป้าหมาย
        const response = await axios.get(targetUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
        });

        const $ = cheerio.load(response.data);
        
        // ดึงแท็ก <style> หรือลิงก์ CSS ออกมาดู
        const cssLinks = [];
        $('link[rel="stylesheet"]').each((i, el) => {
            cssLinks.push($(el).attr('href'));
        });

        res.json({
            success: true,
            type: 'web_structure_dump',
            target: targetUrl,
            html_preview: response.data.substring(0, 2000), // ส่งตัวอย่างโค้ด HTML 2000 ตัวอักษรแรก
            detected_css_links: cssLinks
        });

    } catch (error) {
        res.status(500).json({ success: false, message: `Failed to dump web: ${error.message}` });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
});
