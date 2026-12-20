// NOCTURNE: a fictional luxury car rental (Lumou sector demo: automotive). No address, no phone number, no real car brands.
// "LumOU DB" (Supabase). The anon key is public by design; RLS lets anon read available cars and insert bookings only.
window.DB = {
  url: "https://hjlxuihsfsmnypzvrpwr.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbHh1aWhzZnNtbnlwenZycHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTUwMjMsImV4cCI6MjExMTg5MTAyM30.Y1mDdNGX3MtqXDED7kO2zLrP9juIHU2zxB2YaG1a4V4",
  schema: "nocturne",
};

// Contact for the accessibility statement and privacy page. A placeholder is never shown.
window.SITE = { email: "accessibility@example.com", a11yChecked: "2026-12-18", driverDay: 900 };
window.isPlaceholder = (s) => !s || /example|sample|placeholder|test@|הדוגמה|примерн|المثال/i.test(String(s));

// Fallback for nocturne.cars (the site works before setup.sql is run). Model names are fictional and stay in Latin script.
window.CARS = [
  { slug: "noctis", sort: 1, name: { en: "Noctis GT", he: "Noctis GT", ru: "Noctis GT", ar: "Noctis GT" }, category: "sport", zero_to_100: 3.6, hp: 630, seats: "2+2", price_day: 2900, image: "f1", available: true },
  { slug: "atlas", sort: 2, name: { en: "Atlas SUV", he: "Atlas SUV", ru: "Atlas SUV", ar: "Atlas SUV" }, category: "suv", zero_to_100: 4.4, hp: 560, seats: "5", price_day: 2200, image: "f2", available: true },
  { slug: "riviera", sort: 3, name: { en: "Riviera Spider", he: "Riviera Spider", ru: "Riviera Spider", ar: "Riviera Spider" }, category: "convertible", zero_to_100: 3.9, hp: 600, seats: "2", price_day: 2600, image: "f3", available: true },
  { slug: "regent", sort: 4, name: { en: "Regent Sedan", he: "Regent Sedan", ru: "Regent Sedan", ar: "Regent Sedan" }, category: "sedan", zero_to_100: 4.8, hp: 520, seats: "5", price_day: 1900, image: "f4", available: true },
];
window.CATEGORIES = ["sport", "suv", "convertible", "sedan"];

// Pick-up points on the map (x, y in % of the map box). minutes: null = on request
window.POINTS = [
  { key: "airport", x: 78, y: 22, minutes: 60 },
  { key: "hotels", x: 47, y: 50, minutes: 30 },
  { key: "marina", x: 30, y: 72, minutes: 20 },
  { key: "door", x: 66, y: 66, minutes: null },
];

// Films: 121 frames per clip (24 fps). film/d = 1920x1080, film/m = 608x1080 native 9:16 crop.
// A: holds v1..v4 joined by clips 1..3. B: holds v5, v6 joined by clip 4.
// Each clip's last frames are morphed onto the next still, so a hold's 4K still matches the frame under it.
window.FILM = { frames: 121, hold: 0.25 }; // short holds: they play living loops, and most of the scroll is moving footage
