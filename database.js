const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'data.json');

const DEFAULT_DATA = {
  events: [],
  categories: [],
  participants: [],
  registrations: []
};

function loadDB() {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    }
  } catch (e) {
    console.error('Error loading DB, starting fresh:', e.message);
  }
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}

function saveDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

class DB {
  constructor() {
    this.data = loadDB();
  }

  save() {
    saveDB(this.data);
  }

  // Events
  getLatestEvent() {
    return this.data.events[this.data.events.length - 1] || null;
  }

  getEvent(id) {
    return this.data.events.find(e => e.id === id);
  }

  addEvent(event) {
    this.data.events.push(event);
    this.save();
  }

  // Categories
  getCategoriesForEvent(eventId) {
    return this.data.categories
      .filter(c => c.event_id === eventId)
      .sort((a, b) => a.sort_order - b.sort_order);
  }

  getCategory(id) {
    return this.data.categories.find(c => c.id === id);
  }

  addCategory(cat) {
    this.data.categories.push(cat);
    this.save();
  }

  // Participants
  findParticipant(dancerName, realName) {
    return this.data.participants.find(
      p => p.dancer_name === dancerName && p.real_name === realName
    );
  }

  addParticipant(p) {
    this.data.participants.push(p);
    this.save();
  }

  // Registrations
  getRegistration(id) {
    return this.data.registrations.find(r => r.id === id);
  }

  getRegistrationByQR(qrCode) {
    return this.data.registrations.find(r => r.qr_code === qrCode);
  }

  getRegistrationsForEvent(eventId) {
    return this.data.registrations.filter(r => r.event_id === eventId);
  }

  countRegistrationsForCategory(catId) {
    return this.data.registrations.filter(r => r.category_id === catId).length;
  }

  addRegistration(reg) {
    this.data.registrations.push(reg);
    this.save();
  }

  updateRegistration(id, updates) {
    const idx = this.data.registrations.findIndex(r => r.id === id);
    if (idx >= 0) {
      Object.assign(this.data.registrations[idx], updates);
      this.save();
    }
  }

  // Enrich registration with joins
  enrichRegistration(reg) {
    const participant = this.data.participants.find(p => p.id === reg.participant_id);
    const category = this.data.categories.find(c => c.id === reg.category_id);
    const event = this.data.events.find(e => e.id === reg.event_id);
    return {
      ...reg,
      dancer_name: participant?.dancer_name,
      real_name: participant?.real_name,
      email: participant?.email,
      phone: participant?.phone,
      category_name: category?.name,
      format: category?.format,
      event_name: event?.name,
      event_date: event?.date,
      event_location: event?.location
    };
  }

  // Clear all data
  clear() {
    this.data = JSON.parse(JSON.stringify(DEFAULT_DATA));
    this.save();
  }
}

module.exports = { DB };
