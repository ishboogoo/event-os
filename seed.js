const { v4: uuidv4 } = require('uuid');
const { DB } = require('./database');

const db = new DB();

async function seed() {
  console.log('\n  🗑️  Clearing existing data...');
  await db.clear();

  // ─── CREATE EVENT ───────────────────────────────────────

  const eventId = uuidv4();
  await db.addEvent({
    id: eventId,
    name: 'Anatano Event Vol.1',
    date: '2026-05-17',
    location: 'Studio ARCH, Osaka',
    pre_reg_fee: 1000,
    door_fee: 2000,
    created_at: new Date().toISOString()
  });

  // ─── CREATE CATEGORIES ──────────────────────────────────

  const categories = [
    { name: 'U-10 All Style 1on1', format: '1on1', team_size: 1, max: 40, order: 1 },
    { name: 'U-15 All Style 1on1', format: '1on1', team_size: 1, max: 40, order: 2 },
    { name: 'O-16 All Style 1on1', format: '1on1', team_size: 1, max: 40, order: 3 },
    { name: 'All Age All Style 1on1', format: '1on1', team_size: 1, max: 40, order: 4 },
    { name: 'All Style 2on2', format: '2on2', team_size: 2, max: 40, order: 5 },
    { name: 'All Age All Style Crew Battle', format: 'crew', team_size: 3, max: 40, order: 6 },
  ];

  const catIds = {};
  for (const cat of categories) {
    const id = uuidv4();
    catIds[cat.name] = id;
    await db.addCategory({
      id,
      event_id: eventId,
      name: cat.name,
      format: cat.format,
      team_size: cat.team_size,
      max_entries: cat.max,
      sort_order: cat.order
    });
  }

  // ─── SEED FAKE PARTICIPANTS ─────────────────────────────

  const dancerNames = [
    'Kazu', 'Miku', 'Ryo', 'Hina', 'Taka', 'Sora', 'Yui', 'Ren',
    'Aoi', 'Haruto', 'Sakura', 'Daiki', 'Mei', 'Kento', 'Nana', 'Shin',
    'Yuna', 'Kaito', 'Rina', 'Soma', 'Mio', 'Takumi', 'Hana', 'Riku',
    'Kokoro', 'Yuto', 'Saki', 'Hayato', 'Mana', 'Shota',
    'Lil Kazu', 'Baby Miku', 'Mini Ryo', 'Tiny Hina', 'Kid Taka',
    'Young Sora', 'Lil Yui', 'Baby Ren', 'Mini Aoi', 'Tiny Haruto'
  ];

  const realNames = [
    '田中一郎', '鈴木美来', '佐藤涼', '山田陽菜', '高橋崇',
    '伊藤空', '渡辺結衣', '中村蓮', '小林葵', '加藤陽翔',
    '吉田桜', '山本大輝', '松本芽依', '井上健人', '木村菜々',
    '林信', '清水優奈', '斎藤海斗', '山口里奈', '阿部壮馬',
    '森澪', '池田匠', '橋本花', '岡田陸', '石川心',
    '前田悠斗', '藤田咲', '後藤隼人', '長谷川愛', '小川翔太',
    '田中一太', '鈴木美月', '佐藤涼太', '山田日向', '高橋大',
    '伊藤空太', '渡辺優', '中村蓮太', '小林碧', '加藤陽太'
  ];

  async function addReg(dancerName, realName, catName, opts = {}) {
    const pid = uuidv4();
    const regId = uuidv4();

    await db.addParticipant({
      id: pid,
      dancer_name: dancerName,
      real_name: realName,
      email: opts.email || null,
      phone: null,
      created_at: new Date().toISOString()
    });

    const isPre = Math.random() > 0.3;
    const isPaid = isPre && Math.random() > 0.4;

    await db.addRegistration({
      id: regId,
      event_id: eventId,
      category_id: catIds[catName],
      participant_id: pid,
      team_name: opts.teamName || null,
      team_members: opts.teamMembers ? JSON.stringify(opts.teamMembers) : null,
      registration_type: isPre ? 'pre' : 'door',
      payment_status: isPaid ? 'paid_online' : 'unpaid',
      payment_amount: isPre ? 1000 : 2000,
      checkin_status: 'not_checked_in',
      checkin_time: null,
      qr_code: `ANATANO-${regId.slice(0, 8).toUpperCase()}`,
      created_at: new Date().toISOString()
    });
  }

  let count = 0;

  console.log('  📝 Seeding U-10...');
  for (let i = 30; i < 40; i++) {
    await addReg(dancerNames[i], realNames[i], 'U-10 All Style 1on1');
    count++;
  }

  console.log('  📝 Seeding U-15...');
  for (let i = 0; i < 15; i++) {
    await addReg(dancerNames[i], realNames[i], 'U-15 All Style 1on1', {
      email: `${dancerNames[i].toLowerCase()}@test.com`
    });
    count++;
  }

  console.log('  📝 Seeding O-16...');
  for (let i = 0; i < 20; i++) {
    await addReg(`${dancerNames[i]} [O16]`, realNames[i], 'O-16 All Style 1on1', {
      email: `${dancerNames[i].toLowerCase()}.o16@test.com`
    });
    count++;
  }

  console.log('  📝 Seeding All Age 1on1...');
  for (let i = 0; i < 25; i++) {
    await addReg(`${dancerNames[i % 30]} [AA]`, realNames[i % 30], 'All Age All Style 1on1', {
      email: `${dancerNames[i % 30].toLowerCase()}.aa@test.com`
    });
    count++;
  }

  console.log('  📝 Seeding 2on2...');
  const teamNames2v2 = ['Flavor Town', 'Double Impact', 'Twin Vibes', 'Sync or Swim', 'Duo Dynamite',
                         'Two Left Feet', 'Mirror Match', 'Double Dutch', 'Pair Play', 'Tag Team'];
  for (let i = 0; i < 10; i++) {
    const d1 = dancerNames[i];
    const d2 = dancerNames[i + 10];
    await addReg(d1, realNames[i], 'All Style 2on2', {
      teamName: teamNames2v2[i],
      teamMembers: [d1, d2],
      email: `${d1.toLowerCase()}.2v2@test.com`
    });
    count++;
  }

  console.log('  📝 Seeding Crew Battle...');
  const crewNames = ['Underground Kings', 'Flow State', 'Cipher Circle', 'Break Nation', 'Groove Theory', 'Street Prophets'];
  for (let i = 0; i < 6; i++) {
    const members = [dancerNames[i * 3], dancerNames[i * 3 + 1], dancerNames[i * 3 + 2]];
    await addReg(members[0], realNames[i * 3], 'All Age All Style Crew Battle', {
      teamName: crewNames[i],
      teamMembers: members,
      email: `${members[0].toLowerCase()}.crew@test.com`
    });
    count++;
  }

  console.log(`\n  ✅ Seeded Anatano Event Vol.1`);
  console.log(`  📍 ${count} registrations across ${categories.length} categories`);
  console.log(`  🔥 Data is live in Firestore!\n`);

  process.exit(0);
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
