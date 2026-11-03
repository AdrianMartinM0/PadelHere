const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");

let env = {};
if (fs.existsSync(".env")) {
  const envContent = fs.readFileSync(".env", "utf-8");
  envContent.split("\n").forEach(line => {
    const [k, ...v] = line.split("=");
    if (k && v) env[k.trim()] = v.join("=").trim().replace(/^["']|["']$/g, "");
  });
}

const url = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.argv[2] || env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Falta Service Role Key o VITE_SUPABASE_URL.");
  console.log("Uso: node seed_temp.cjs TU_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

async function seed() {
  console.log("Insertando en Supabase...");

  const { data: club, error: cErr } = await supabase.from("clubs").upsert({
    id: "a0000000-0000-0000-0000-000000000001",
    name: "Padel Club Central Madrid",
    email: "central@padelhere.com",
    tel: 912345678,
    direccion: "Calle Gran Vía 42",
    ciudad: "Madrid",
    desc_club: "Club de referencia en el centro con pistas panorámicas climatizadas.",
    activo: true
  }).select();

  if (cErr) {
    console.error("Error al insertar club:", cErr);
    return;
  }
  console.log("Club insertado con éxito:", club[0]?.name);

  const { data: pistas, error: pErr } = await supabase.from("pistas").upsert([
    { id: "b0000000-0000-0000-0000-000000000001", club_id: "a0000000-0000-0000-0000-000000000001", nombre: "Pista 1 - Cristal Panorámico", tipo: "cristal", techada: true, activa: true },
    { id: "b0000000-0000-0000-0000-000000000002", club_id: "a0000000-0000-0000-0000-000000000001", nombre: "Pista 2 - Outdoor Central", tipo: "muro", techada: false, activa: true },
    { id: "b0000000-0000-0000-0000-000000000003", club_id: "a0000000-0000-0000-0000-000000000001", nombre: "Pista 3 - Indoor Pro", tipo: "cristal", techada: true, activa: true }
  ]).select();

  if (pErr) {
    console.error("Error al insertar pistas:", pErr);
    return;
  }
  console.log("Pistas insertadas con éxito:", pistas.length);
}

seed();
