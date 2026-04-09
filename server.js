const express = require('express');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const QRCode = require('qrcode');
const { DB } = require('./database');

const app = express();
const db = new DB();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── EVENT ROUTES ─────────────────────────────────────────

app.get('/api/event', async (req, res) => {
  try {
    const event = await db.getLatestEvent();
    if (!event) return res.status(404).json({ error: 'No event found. Run: npm run seed' });

    const categories = await db.getCategoriesForEvent(event.id);
    res.json({ ...event, categories });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── REGISTRATION ROUTES ──────────────────────────────────

app.post('/api/register', async (req, res) => {
  try {
    const {
      event_id, category_id, dancer_name, real_name,
      email, phone, team_name, team_members,
      registration_type
    } = req.body;

    if (!event_id || !category_id || !dancer_name || !real_name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const event = await db.getEvent(event_id);
    if (!event) return res.status(404).json({ error: 'Event not found' });

    const category = await db.getCategory(category_id);
    if (!category) return res.status(404).json({ error: 'Category not found' });

    // Check capacity
    const currentCount = await db.countRegistrationsForCategory(category_id);
    if (currentCount >= category.max_entries) {
      return res.status(400).json({ error: 'Category is full' });
    }

    const regType = registration_type || 'pre';
    const fee = regType === 'pre' ? event.pre_reg_fee : event.door_fee;

    // Find or create participant
    let participant = await db.findParticipant(dancer_name, real_name);
    if (!participant) {
      participant = {
        id: uuidv4(),
        dancer_name,
        real_name,
        email: email || null,
        phone: phone || null,
        created_at: new Date().toISOString()
      };
      await db.addParticipant(participant);
    }

    // Create registration
    const regId = uuidv4();
    const qrCode = `ANATANO-${regId.slice(0, 8).toUpperCase()}`;

    const registration = {
      id: regId,
      event_id,
      category_id,
      participant_id: participant.id,
      team_name: team_name || null,
      team_members: team_members ? JSON.stringify(team_members) : null,
      registration_type: regType,
      payment_status: 'unpaid',
      payment_amount: fee,
      checkin_status: 'not_checked_in',
      checkin_time: null,
      qr_code: qrCode,
      created_at: new Date().toISOString()
    };

    await db.addRegistration(registration);

    res.json({
      registration_id: regId,
      qr_code: qrCode,
      payment_amount: fee,
      registration_type: regType,
      category: category.name,
      dancer_name
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Simulate online payment
app.post('/api/pay/:registration_id', async (req, res) => {
  try {
    const reg = await db.getRegistration(req.params.registration_id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });

    await db.updateRegistration(reg.id, { payment_status: 'paid_online' });
    res.json({ success: true, payment_status: 'paid_online' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── PASS / QR ROUTES ─────────────────────────────────────

app.get('/api/pass/:registration_id', async (req, res) => {
  try {
    const reg = await db.getRegistration(req.params.registration_id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });

    const enriched = await db.enrichRegistration(reg);

    const qrDataUrl = await QRCode.toDataURL(reg.qr_code, {
      width: 280,
      margin: 2,
      color: { dark: '#000000', light: '#FFFFFF' }
    });

    res.json({ ...enriched, qr_image: qrDataUrl });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Look up registration by QR code
app.get('/api/lookup/:qr_code', async (req, res) => {
  try {
    const reg = await db.getRegistrationByQR(req.params.qr_code);
    if (!reg) return res.status(404).json({ error: 'QR code not found' });

    res.json(await db.enrichRegistration(reg));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Check in a participant
app.post('/api/checkin/:qr_code', async (req, res) => {
  try {
    const reg = await db.getRegistrationByQR(req.params.qr_code);
    if (!reg) return res.status(404).json({ error: 'QR code not found' });

    const enriched = await db.enrichRegistration(reg);

    if (reg.checkin_status === 'checked_in') {
      return res.status(400).json({ error: 'Already checked in', registration: enriched });
    }

    await db.updateRegistration(reg.id, {
      checkin_status: 'checked_in',
      checkin_time: new Date().toISOString()
    });

    res.json({
      success: true,
      dancer_name: enriched.dancer_name,
      category: enriched.category_name,
      payment_status: reg.payment_status,
      payment_amount: reg.payment_amount
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Mark cash payment collected
app.post('/api/collect-cash/:registration_id', async (req, res) => {
  try {
    const reg = await db.getRegistration(req.params.registration_id);
    if (!reg) return res.status(404).json({ error: 'Registration not found' });

    await db.updateRegistration(reg.id, { payment_status: 'paid_cash' });
    res.json({ success: true, payment_status: 'paid_cash' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── DASHBOARD ROUTES ─────────────────────────────────────

app.get('/api/dashboard/:event_id', async (req, res) => {
  try {
    const regs = await db.getRegistrationsForEvent(req.params.event_id);
    const registrations = await db.enrichRegistrations(regs);

    const stats = {
      total: registrations.length,
      checked_in: registrations.filter(r => r.checkin_status === 'checked_in').length,
      paid_online: registrations.filter(r => r.payment_status === 'paid_online').length,
      paid_cash: registrations.filter(r => r.payment_status === 'paid_cash').length,
      unpaid: registrations.filter(r => r.payment_status === 'unpaid').length,
      revenue_collected: registrations
        .filter(r => r.payment_status !== 'unpaid')
        .reduce((sum, r) => sum + r.payment_amount, 0),
      revenue_pending: registrations
        .filter(r => r.payment_status === 'unpaid')
        .reduce((sum, r) => sum + r.payment_amount, 0),
      by_category: {}
    };

    const categories = [...new Set(registrations.map(r => r.category_name))];
    for (const cat of categories) {
      const catRegs = registrations.filter(r => r.category_name === cat);
      stats.by_category[cat] = {
        total: catRegs.length,
        checked_in: catRegs.filter(r => r.checkin_status === 'checked_in').length,
        paid: catRegs.filter(r => r.payment_status !== 'unpaid').length,
        unpaid: catRegs.filter(r => r.payment_status === 'unpaid').length
      };
    }

    res.json({ registrations, stats });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── PAGES ────────────────────────────────────────────────

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'public', 'register.html')));
app.get('/pass/:id', (req, res) => res.sendFile(path.join(__dirname, 'public', 'pass.html')));
app.get('/checkin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'checkin.html')));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));

// ─── START ────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n  🎤 Anatano Event is running at http://localhost:${PORT}\n`);
  console.log(`  Participant pages:`);
  console.log(`    Home:       http://localhost:${PORT}/`);
  console.log(`    Register:   http://localhost:${PORT}/register`);
  console.log(`\n  Staff pages:`);
  console.log(`    Check-in:   http://localhost:${PORT}/checkin`);
  console.log(`    Dashboard:  http://localhost:${PORT}/dashboard\n`);
});
