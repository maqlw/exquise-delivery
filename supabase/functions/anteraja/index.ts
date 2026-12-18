import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// AnterAja (API v2.1.0, lihat docs/ANTERAJA.md). Tahap 1: resi ditempel admin, status diambil dari /tracking.
// Secret: ANTERAJA_SECRET (wajib). ANTERAJA_BASE / ANTERAJA_KEY_ID hanya untuk mengganti bawaan (mis. ke server uji SIT).
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-key, x-api-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const BASE = Deno.env.get("ANTERAJA_BASE") || "https://doit.anteraja.id/EXQU", KEY_ID = Deno.env.get("ANTERAJA_KEY_ID") || "Anteraja_x_EXQU", SECRET = Deno.env.get("ANTERAJA_SECRET") || "";
const URL_ = Deno.env.get("SUPABASE_URL")!, SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const notify = (order_id: string, kind: string) => fetch(`${URL_}/functions/v1/notify`, { method: "POST", headers: { Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" }, body: JSON.stringify({ order_id, kind }) }).then(r => r.json()).catch(e => ({ error: String(e) }));
const note = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
const awbOf = (v: unknown) => String(v ?? "").replace(/\s+/g, "").toUpperCase();
const ts = (v: unknown) => { const t = Date.parse(String(v ?? "").replace(/([+-]\d{2})(\d{2})$/, "$1:$2")); return isNaN(t) ? Date.now() : t; };
// Hubungan penerima dari AnterAja -> pilihan yang dipakai aplikasi.
const rel = (v: unknown) => { const s = String(v ?? "").toLowerCase();
  return /keluarga|saudara|istri|suami|anak|orang ?tua|family/.test(s) ? "Keluarga / saudara" : /satpam|security|resepsionis|recept|front/.test(s) ? "Satpam / resepsionis"
    : /rekan|kantor|kolega|karyawan|staff|staf/.test(s) ? "Rekan kerja" : /tetangga/.test(s) ? "Tetangga" : !s || /ybs|sendiri|bersangkutan|penerima|self/.test(s) ? "Penerima langsung" : "Lainnya"; };

async function aa(path: string, body: unknown) {
  if (!SECRET) throw new Error("Kunci AnterAja belum diisi (secret ANTERAJA_SECRET di Supabase)");
  const r = await fetch(BASE + path, { method: "POST", headers: { "Content-Type": "application/json", "access-key-id": KEY_ID, "secret-access-key": SECRET }, body: JSON.stringify(body) });
  const t = await r.text();
  if (r.status === 404 && !t.trim()) throw new Error("Alamat API AnterAja belum aktif (404, bukan salah kunci). Resi tetap tersimpan dan dicek lagi otomatis begitu AnterAja mengaktifkan akun Production."); // gateway AnterAja: 404 kosong = base path belum terdaftar, 401 = kunci salah
  try { return JSON.parse(t); } catch { throw new Error(`AnterAja ${r.status}: ${t.slice(0, 120)}`); }
}

// Ambil riwayat resi lalu terapkan ke pesanan. WhatsApp hanya kalau kejadiannya masih baru (< 12 jam): resi lama yang baru ditempel tidak membanjiri WA.
async function syncOne(db: any, o: any) {
  const r = await aa("/tracking", { waybill_no: o.ext_awb });
  if (r.status !== 200) throw new Error(r.info || "AnterAja menolak permintaan");
  const hist = [...(r.content?.history || [])].sort((a: any, b: any) => ts(a.timestamp) - ts(b.timestamp)), now = new Date().toISOString();
  if (!hist.length) { await db.from("orders").update({ ext_checked_at: now }).eq("id", o.id); return { found: false }; }
  const last = hist[hist.length - 1], by = (c: number) => hist.find((h: any) => +h.tracking_code === c), msg = (h: any) => note(h?.message?.id ?? h?.message);
  const fresh = (h: any) => Date.now() - ts(h.timestamp) < 12 * 3600e3, iso = (h: any) => new Date(ts(h.timestamp)).toISOString();
  const done = by(250), ret = by(255), picked = hist.find((h: any) => +h.tracking_code >= 200 && ![400, 420, 421, 422, 423, 430].includes(+h.tracking_code));
  await db.from("orders").update({ ext_code: +last.tracking_code, ext_msg: msg(last), ext_checked_at: now }).eq("id", o.id);
  let status = o.status, wa = null;
  const move = async (patch: Record<string, unknown>, from: string[], kind: string, h: any) => {
    const { data } = await db.from("orders").update(patch).eq("id", o.id).in("status", from).select("id");
    if (data?.length) { status = patch.status as string; if (fresh(h)) wa = await notify(o.id, kind); }
  };
  if (done) { const act = r.content?.order?.actual_receiver || {};
    await move({ status: "sampai", delivered_at: iso(done), sent_at: o.sent_at || iso(picked || done), receiver_name: note(act.name) || o.recipient, receiver_relation: rel(act.relationship), fail_reason: null }, ["draft", "siap", "jalan"], "sampai", done);
  } else if (ret) {
    const rev = [...hist].reverse(), why = rev.find((h: any) => +h.tracking_code === 450) || rev.find((h: any) => [480, 500].includes(+h.tracking_code)); // alasan tunda lebih jelas daripada "akan diretur"
    await move({ status: "gagal", fail_reason: note("Diretur AnterAja" + (why ? ": " + msg(why) : "")) }, ["draft", "siap", "jalan"], "gagal", ret);
  } else if (picked) await move({ status: "jalan", sent_at: iso(picked), fail_reason: null }, ["draft", "siap"], "kirim", picked);
  return { found: true, code: +last.tracking_code, msg: msg(last), status, wa };
}

// Resi baru dari webhook: booking_id "EXQU-<kode GD>" (diisi tim AnterAja) -> resi dipasang otomatis ke pesanan itu, hanya kalau pesanan belum punya resi.
async function byBooking(db: any, p: any) {
  const w = awbOf(p.waybill), raw = String(p.booking_id ?? "").trim().toUpperCase().replace(/^EXQU-?/, "");
  if (!raw || !/^[A-Z0-9-]{8,25}$/.test(w)) return null;
  const c = [...new Set([raw, raw.replace(/-/g, "")])].map(x => `"${x.replace(/"/g, "")}"`).join(",");
  const { data } = await db.from("orders").select("*").or(`code.in.(${c}),gd.in.(${c})`).is("ext_awb", null).limit(2);
  if (data?.length !== 1) return null; // tidak ketemu / ambigu: biarkan, admin bisa tempel manual
  const { error } = await db.from("orders").update({ ext_awb: w }).eq("id", data[0].id).is("ext_awb", null);
  return error ? null : { ...data[0], ext_awb: w };
}

// Foto bukti (POD) dari AnterAja berupa link yang hangus 7 hari: diunduh ke penyimpanan kita sekali, jadi "Foto penerima".
// Nama kolomnya belum pasti, jadi dicari: link http(s) di kunci yang mengandung pod/photo/foto/image/proof.
function podUrl(x: any, key = ""): string | null {
  if (typeof x === "string") return /^https?:\/\//.test(x) && /pod|photo|foto|image|img|proof|picture/i.test(key) ? x : null;
  if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { const u = podUrl(v, Array.isArray(x) ? key : key + "." + k); if (u) return u; }
  return null;
}
async function grabPod(db: any, o: any, url: string) {
  try {
    const img = await fetch(url), b = await img.arrayBuffer(), type = img.headers.get("content-type") || "";
    if (!img.ok || b.byteLength > 5e6 || !/image\/(jpeg|png|webp)/.test(type)) return null;
    const path = `${o.token}/anteraja-${o.ext_awb}.${type.split("/")[1].replace("jpeg", "jpg")}`;
    if ((await db.storage.from("proofs").upload(path, b, { contentType: type, upsert: true })).error) return null;
    const { data } = await db.from("orders").update({ proof_path: path }).eq("id", o.id).is("proof_path", null).select("id");
    return data?.length ? path : null;
  } catch { return null; }
}

// Resi dari webhook yang belum ketemu pesanannya (pesanan belum di-upload / nomor beda): dicoba sambungkan lagi.
// Dipanggil poll 10 menit & saat admin membuka Dispatch. WA tetap ikut aturan 12 jam di syncOne.
const OPEN = ["draft", "siap", "jalan"];
async function matchHooks(db: any, sync: boolean) {
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const { data: hs } = await db.from("anteraja_hooks").select("waybill, booking_id, body").is("order_id", null).is("dismissed_at", null).not("waybill", "is", null).gte("received_at", since).order("id", { ascending: false }).limit(300);
  const by = new Map<string, any[]>(); for (const h of hs || []) by.set(h.waybill, [...(by.get(h.waybill) || []), h]);
  let linked = 0;
  for (const [w, list] of by) {
    const o = (await db.from("orders").select("*").eq("ext_awb", w).maybeSingle()).data || await byBooking(db, list.find(h => h.booking_id) || list[0]);
    if (!o) continue;
    await db.from("anteraja_hooks").update({ order_id: o.id }).eq("waybill", w).is("order_id", null); linked++;
    if (sync && OPEN.includes(o.status)) await syncOne(db, o).catch(e => console.error("sambung gagal", w, String(e)));
    const pod = list.map(h => podUrl(h.body)).find(Boolean);
    if (pod && !o.proof_path) await grabPod(db, o, pod);
  }
  return linked;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = createClient(URL_, SERVICE), p = await req.json().catch(() => ({}));
  try {
    if (new URL(req.url).searchParams.has("hook")) { // webhook AnterAja (kunci statis di header x-api-key). Isi kiriman tidak dipercaya mentah: status diambil ulang dari /tracking.
      const { data: k } = await db.from("app_secrets").select("value").eq("key", "anteraja_hook_key").maybeSingle();
      const got = (req.headers.get("x-api-key") || req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      if (!k?.value || got !== k.value) return json({ status: 401, info: "Unauthorized", content: {} }, 401);
      const o = (await db.from("orders").select("*").eq("ext_awb", awbOf(p.waybill)).maybeSingle()).data || await byBooking(db, p);
      await db.from("anteraja_hooks").insert({ waybill: awbOf(p.waybill) || null, booking_id: p.booking_id ?? null, tracking_code: +p.tracking_code || null, order_id: o?.id ?? null, body: p });
      if (o) await syncOne(db, o).catch(e => console.error("hook gagal", o.ext_awb, String(e))); // gagal di sini disusul poll 10 menit
      const pod = podUrl(p);
      if (o && pod && !o.proof_path) await grabPod(db, o, pod); // foto ditambahkan tanpa WA, juga untuk pesanan yang sudah ditandai sampai manual
      return json({ status: 200, info: "OK", content: {} });
    }
    if (p.action === "poll") { // pg_cron tiap 10 menit; yang paling lama tidak dicek didahulukan
      const { data: k } = await db.from("app_secrets").select("value").eq("key", "cron_key").maybeSingle();
      if (!k?.value || req.headers.get("x-cron-key") !== k.value) return json({ error: "forbidden" }, 403);
      await matchHooks(db, false).catch(e => console.error("matchHooks", String(e))); // yang baru tersambung ikut dicek di bawah (ext_checked_at kosong = duluan)
      const { data: os } = await db.from("orders").select("*").not("ext_awb", "is", null).in("status", OPEN).order("ext_checked_at", { ascending: true, nullsFirst: true }).limit(120);
      let ok = 0, fail = 0;
      for (let i = 0; i < (os || []).length; i += 8) await Promise.all(os!.slice(i, i + 8).map((o: any) => syncOne(db, o).then(() => ok++, e => { fail++; console.error("poll gagal", o.ext_awb, String(e)); })));
      return json({ ok, fail });
    }
    const asUser = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    if (!(await asUser.rpc("is_admin")).data) return json({ error: "Hanya pemilik atau admin" }, 403);
    if (p.action === "bulk") { // [{code, waybill}] dari tempel massal; status menyusul lewat poll
      const pairs = (Array.isArray(p.pairs) ? p.pairs : []).slice(0, 500), missing: string[] = [], bad: string[] = []; let n = 0;
      for (const x of pairs) {
        const code = String(x.code ?? "").trim(), w = awbOf(x.waybill);
        if (!code || !/^[A-Z0-9-]{8,25}$/.test(w)) { bad.push(code || w); continue; }
        const { data, error } = await db.from("orders").update({ ext_awb: w, ext_code: null, ext_msg: null, ext_checked_at: null }).or(`code.eq."${code.replace(/"/g, "")}",gd.eq."${code.replace(/"/g, "")}"`).select("id");
        if (error) bad.push(`${code} (${/duplicate/.test(error.message) ? "resi sudah dipakai pesanan lain" : error.message})`); else if (!data?.length) missing.push(code); else n++;
      }
      return json({ saved: n, missing, bad });
    }
    if (p.action === "pending") { // daftar "Resi AnterAja belum nyambung" di Dispatch
      const linked = await matchHooks(db, true);
      const { data: hs } = await db.from("anteraja_hooks").select("waybill, booking_id, tracking_code, received_at, body").is("order_id", null).is("dismissed_at", null).not("waybill", "is", null)
        .gte("received_at", new Date(Date.now() - 14 * 864e5).toISOString()).order("id", { ascending: false }).limit(300);
      const m = new Map<string, any>();
      for (const h of hs || []) if (!m.has(h.waybill)) m.set(h.waybill, { waybill: h.waybill, booking_id: hs!.find(x => x.waybill === h.waybill && x.booking_id)?.booking_id ?? null, code: h.tracking_code, msg: note(h.body?.message?.id ?? h.body?.message), at: h.received_at });
      return json({ linked, list: [...m.values()] });
    }
    if (p.action === "dismiss") { const w = awbOf(p.waybill); await db.from("anteraja_hooks").update({ dismissed_at: new Date().toISOString() }).eq("waybill", w).is("order_id", null); return json({ ok: true }); }
    const { data: o } = await db.from("orders").select("*").eq("id", p.order_id).maybeSingle();
    if (!o) return json({ error: "Pesanan tidak ditemukan" }, 404);
    if (p.action === "unlink") { await db.from("orders").update({ ext_awb: null, ext_code: null, ext_msg: null, ext_checked_at: null }).eq("id", o.id); return json({ ok: true }); }
    if (p.action === "link") {
      const w = awbOf(p.waybill);
      if (!/^[A-Z0-9-]{8,25}$/.test(w)) return json({ error: "Nomor resi tidak valid (8-25 huruf/angka)" }, 400);
      const { error } = await db.from("orders").update({ ext_awb: w, ext_code: null, ext_msg: null }).eq("id", o.id);
      if (error) return json({ error: /duplicate/.test(error.message) ? "Resi ini sudah dipakai pesanan lain" : error.message }, 400);
      o.ext_awb = w;
    }
    if (p.action === "link" || p.action === "sync") { if (!o.ext_awb) return json({ error: "Pesanan ini belum punya resi" }, 400); return json(await syncOne(db, o)); }
    return json({ error: "action tidak dikenal" }, 400);
  } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
});
