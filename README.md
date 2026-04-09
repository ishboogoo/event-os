# Anatano Event

Event registration, payment & check-in system — LINE Official Account pilot.

Built as a pilot for testing event operations before scaling to [SHIROFES](https://shirofes.com).

## Features

- **Participant registration** — category selection, solo/2v2/crew support, pre-reg vs door pricing
- **Online payment** — simulated payment flow (Stripe integration ready)
- **QR pass** — generated per registration, viewable in-app
- **Staff check-in** — QR scan with payment status (paid/cash due/not registered)
- **Admin dashboard** — real-time stats, category filtering, revenue tracking

## Quick Start

```bash
npm install
npm run seed   # Seeds demo data (86 registrations across 6 categories)
npm start      # Starts server at http://localhost:3000
```

## Pages

| Page | URL | Who |
|------|-----|-----|
| Home | `/` | Everyone |
| Register | `/register` | Participants |
| My Pass | `/pass/:id` | Participants |
| Check-in | `/checkin` | Staff |
| Dashboard | `/dashboard` | Staff / Admin |

## Demo Event

**Anatano Event Vol.1** — Studio ARCH, Osaka

Categories: U-10 All Style 1on1, U-15 All Style 1on1, O-16 All Style 1on1, All Age All Style 1on1, All Style 2on2, All Age All Style Crew Battle

Pricing: ¥1,000 pre-registration / ¥2,000 same-day

## Roadmap

- [ ] LINE Official Account integration (Messaging API + LIFF)
- [ ] Stripe / LINE Pay live payments
- [ ] Camera-based QR scanning
- [ ] Recurring event support (persistent participant profiles)
- [ ] Integration with SHIROFES OS (tournament brackets, MC scripts, timetables)

## Tech Stack

Node.js, Express, vanilla HTML/CSS/JS (mobile-first), QR code generation via `qrcode` npm package. JSON file storage (swap for PostgreSQL/Supabase in production).
