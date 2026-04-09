const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const path = require('path');
const fs = require('fs');

// Initialize Firebase Admin
// Option 1: Service account key file (local dev)
// Option 2: Application Default Credentials (deployed on GCP/Cloud Run)
let app;
const keyPath = path.join(__dirname, 'serviceAccountKey.json');

if (fs.existsSync(keyPath)) {
  const serviceAccount = require(keyPath);
  app = initializeApp({ credential: cert(serviceAccount) });
} else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  app = initializeApp();
} else {
  // Fallback: try default credentials (works on Cloud Run, Firebase Hosting, etc.)
  app = initializeApp();
}

const firestore = getFirestore(app);

class DB {
  constructor() {
    this.db = firestore;
  }

  // ─── EVENTS ───────────────────────────────────────────

  async getLatestEvent() {
    const snap = await this.db.collection('events')
      .orderBy('created_at', 'desc').limit(1).get();
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() };
  }

  async getEvent(id) {
    const doc = await this.db.collection('events').doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  }

  async addEvent(event) {
    await this.db.collection('events').doc(event.id).set(event);
  }

  // ─── CATEGORIES ───────────────────────────────────────

  async getCategoriesForEvent(eventId) {
    const snap = await this.db.collection('categories')
      .where('event_id', '==', eventId)
      .orderBy('sort_order').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }

  async getCategory(id) {
    const doc = await this.db.collection('categories').doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  }

  async addCategory(cat) {
    await this.db.collection('categories').doc(cat.id).set(cat);
  }

  // ─── PARTICIPANTS ─────────────────────────────────────

  async findParticipant(dancerName, realName) {
    const snap = await this.db.collection('participants')
      .where('dancer_name', '==', dancerName)
      .where('real_name', '==', realName)
      .limit(1).get();
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() };
  }

  async addParticipant(p) {
    await this.db.collection('participants').doc(p.id).set(p);
  }

  // ─── REGISTRATIONS ───────────────────────────────────

  async getRegistration(id) {
    const doc = await this.db.collection('registrations').doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  }

  async getRegistrationByQR(qrCode) {
    const snap = await this.db.collection('registrations')
      .where('qr_code', '==', qrCode)
      .limit(1).get();
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() };
  }

  async getRegistrationsForEvent(eventId) {
    const snap = await this.db.collection('registrations')
      .where('event_id', '==', eventId).get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }

  async countRegistrationsForCategory(catId) {
    const snap = await this.db.collection('registrations')
      .where('category_id', '==', catId).get();
    return snap.size;
  }

  async addRegistration(reg) {
    await this.db.collection('registrations').doc(reg.id).set(reg);
  }

  async updateRegistration(id, updates) {
    await this.db.collection('registrations').doc(id).update(updates);
  }

  // ─── ENRICH (join data) ───────────────────────────────

  async enrichRegistration(reg) {
    const [participant, category, event] = await Promise.all([
      this.db.collection('participants').doc(reg.participant_id).get(),
      this.db.collection('categories').doc(reg.category_id).get(),
      this.db.collection('events').doc(reg.event_id).get()
    ]);

    const p = participant.exists ? participant.data() : {};
    const c = category.exists ? category.data() : {};
    const e = event.exists ? event.data() : {};

    return {
      ...reg,
      dancer_name: p.dancer_name,
      real_name: p.real_name,
      email: p.email,
      phone: p.phone,
      category_name: c.name,
      format: c.format,
      event_name: e.name,
      event_date: e.date,
      event_location: e.location
    };
  }

  // Batch enrich (more efficient for dashboard)
  async enrichRegistrations(regs) {
    if (regs.length === 0) return [];

    // Collect unique IDs
    const participantIds = [...new Set(regs.map(r => r.participant_id))];
    const categoryIds = [...new Set(regs.map(r => r.category_id))];
    const eventIds = [...new Set(regs.map(r => r.event_id))];

    // Batch fetch (Firestore getAll supports up to 100 refs per call)
    const [participants, categories, events] = await Promise.all([
      Promise.all(participantIds.map(id => this.db.collection('participants').doc(id).get())),
      Promise.all(categoryIds.map(id => this.db.collection('categories').doc(id).get())),
      Promise.all(eventIds.map(id => this.db.collection('events').doc(id).get()))
    ]);

    const pMap = {};
    participants.forEach(d => { if (d.exists) pMap[d.id] = d.data(); });
    const cMap = {};
    categories.forEach(d => { if (d.exists) cMap[d.id] = d.data(); });
    const eMap = {};
    events.forEach(d => { if (d.exists) eMap[d.id] = d.data(); });

    return regs.map(reg => ({
      ...reg,
      dancer_name: pMap[reg.participant_id]?.dancer_name,
      real_name: pMap[reg.participant_id]?.real_name,
      email: pMap[reg.participant_id]?.email,
      phone: pMap[reg.participant_id]?.phone,
      category_name: cMap[reg.category_id]?.name,
      format: cMap[reg.category_id]?.format,
      event_name: eMap[reg.event_id]?.name,
      event_date: eMap[reg.event_id]?.date,
      event_location: eMap[reg.event_id]?.location
    }));
  }

  // ─── CLEAR (for seeding) ──────────────────────────────

  async clear() {
    const collections = ['registrations', 'participants', 'categories', 'events'];
    for (const col of collections) {
      const snap = await this.db.collection(col).get();
      const batch = this.db.batch();
      snap.docs.forEach(doc => batch.delete(doc.ref));
      if (snap.size > 0) await batch.commit();
    }
  }
}

module.exports = { DB };
