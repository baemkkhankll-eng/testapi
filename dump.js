const express = require('express');
const cors = require('cors'); // 👈 ตรวจดูว่ามีบรรทัดนี้ไหม
const Datastore = require('nedb-promises');
const axios = require('axios');
const cheerio = require('cheerio');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 🔒 เปิดใช้งาน CORS แบบเต็มรูปแบบเพื่อให้หน้าเว็บ HTML ยิงเข้ามาได้
app.use(cors({
    origin: '*', // อนุญาตทุกช่องทางรวมถึงไฟล์จากคอมพิวเตอร์
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

const db = new Datastore({ filename: 'users.db', autoload: true });

// นำข้อมูลเข้าฐานข้อมูลจำลอง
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

// Middleware ตรวจสอบสิทธิ์
const authAdmin = (req, res, next) => {
    const adminToken = req.headers['authorization'];
    const SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'MY_SUPER_SECRET_KEY_123';

    if (!adminToken || adminToken !== SECRET_KEY) {
        return res.status(403).json({ success: false, message: 'Unauthorized access!' });
    }
    next();
};

// 📌 เพิ่มเส้นทางนี้เพื่อไม่ให้ขึ้น Cannot GET / บนหน้าแรก Render
app.get('/', (req, res) => {
    res.send('🔮 GhostSync & Hyzen Store - Advanced Dump API Online!');
});

// 📌 ดัมพ์ข้อมูลผู้ใช้
app.get('/api/dump/users', authAdmin, async (req, res) => {
    try {
        const users = await db.find({});
        res.json({ success: true, type: 'database_dump', total: users.length, data: users });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// 📌 ดึงหน้าเว็บภายนอก
app.get('/api/dump/web', authAdmin, async (req, res) => {
    const targetUrl = req.query.url;
    if (!targetUrl) return res.status(400).json({ success: false, message: 'Please provide url' });

    try {
        const response = await axios.get(targetUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        const $ = cheerio.load(response.data);
        const cssLinks = [];
        $('link[rel="stylesheet"]').each((i, el) => { cssLinks.push($(el).attr('href')); });

        res.json({
            success: true,
            type: 'web_structure_dump',
            target: targetUrl,
            html_preview: response.data.substring(0, 2000),
            detected_css_links: cssLinks
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
