import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// WhatsApp Gateway (staf): status perangkat, ganti token (dites dulu), QR / kode untuk menyambung ulang.
// Banyak nomor: fonnte_token = nomor aktif, fonnte_spares = daftar token berikutnya (JSON array, urutan antrean).
// Fungsi notify memindah ke nomor berikutnya kalau nomor aktif terputus, atau bergiliran tiap X hari (Pengaturan).
// Token disimpan di tabel app_secrets (tidak bisa dibaca dari browser); kalau kosong pakai secret FONNTE_TOKEN (penyedia: Fonnte).
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const mask = (p: string) => p && p.length >= 8 ? "0" + p.replace(/^62/, "").slice(0, 2) + "xxx" + p.slice(-4) : p;
async function fonnte(path: string, token: string, fields: Record<string, string> = {}) {
  const form = new FormData(); for (const [k, v] of Object.entries(fields)) form.append(k, v);
  const r = await fetch("https://api.fonnte.com/" + path, { method: "POST", headers: { Authorization: token }, body: form });
  const t = await r.text(); try { return JSON.parse(t); } catch { return { status: false, reason: t.slice(0, 200) }; }
}
const profile = (d: any, token: string, source: string) => ({
  ok: d.status === true || d.status === "true", reason: d.reason ?? null, token_hint: "••••" + token.slice(-4), source,
  device: mask(String(d.device ?? "")), connected: d.device_status === "connect", device_status: d.device_status ?? null,
  expired: d.expired ?? null, quota: d.quota ?? null, name: d.name ?? null,
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: isStaff } = await asUser.rpc("is_staff"); // status boleh dilihat semua staf; ganti token & QR hanya pemilik (di bawah)
  if (!isStaff) return json({ error: "Hanya staf" }, 403);
  const { data: { user } } = await asUser.auth.getUser();
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { action, token: newToken, type, whatsapp, slot, index } = await req.json().catch(() => ({}));
  const { data: sec } = await db.from("app_secrets").select("value").eq("key", "fonnte_token").maybeSingle();
  const token = sec?.value || Deno.env.get("FONNTE_TOKEN") || "", source = sec?.value ? "pengaturan" : "server";
  const { data: sp } = await db.from("app_secrets").select("value").eq("key", "fonnte_spares").maybeSingle();
  let spares: string[] = []; try { spares = JSON.parse(sp?.value || "[]").filter((x: unknown) => typeof x === "string" && x); } catch { /* kosong */ }
  const saveSpares = (list: string[]) => list.length ? db.from("app_secrets").upsert({ key: "fonnte_spares", value: JSON.stringify(list), updated_at: new Date().toISOString(), updated_by: user?.id })
    : db.from("app_secrets").delete().eq("key", "fonnte_spares");
  const spareProfiles = (list: string[]) => Promise.all(list.map(async (t, i) => ({ index: i, ...profile(await fonnte("device", t), t, "cadangan") })));
  if ((action === "save" || action === "qr" || action === "swap" || action === "remove") && !(await asUser.rpc("is_owner")).data) return json({ error: "Hanya pemilik yang bisa mengganti token atau menyambung ulang WhatsApp" }, 403);
  try {
    if (action === "save") {
      const t = String(newToken ?? "").trim();
      if (slot === "spare") { // tambah nomor ke antrean
        if (t === token || spares.includes(t)) return json({ error: "Token ini sudah terdaftar." }, 400);
        if (spares.length >= 30) return json({ error: "Maksimal 30 nomor cadangan." }, 400);
        if (t.length < 10 || /\s/.test(t)) return json({ error: "Token tidak valid" }, 400);
        const d2 = await fonnte("device", t);
        if (!(d2.status === true || d2.status === "true")) return json({ error: `Token ditolak: ${d2.reason || "tidak dikenal"}.` }, 400);
        const list = [...spares, t]; await saveSpares(list);
        return json({ backups: await spareProfiles(list) });
      }
      if (t.length < 10 || /\s/.test(t)) return json({ error: "Token tidak valid" }, 400);
      const d = await fonnte("device", t);
      if (!(d.status === true || d.status === "true")) return json({ error: `Token ditolak: ${d.reason || "tidak dikenal"}. Token lama tetap dipakai.` }, 400);
      await db.from("app_secrets").upsert({ key: "fonnte_token", value: t, updated_at: new Date().toISOString(), updated_by: user?.id });
      return json(profile(d, t, "pengaturan"));
    }
    if (action === "remove") { // hapus satu nomor dari antrean
      const list = spares.filter((_, i) => i !== Number(index)); await saveSpares(list);
      return json({ backups: await spareProfiles(list) });
    }
    if (action === "swap") { // pakai nomor ke-index sekarang; urutan antrean tetap berputar (yang dilewati pindah ke belakang)
      const i = Number(index ?? 0);
      if (!token || !spares[i]) return json({ error: "Nomor itu tidak ada di antrean" }, 400);
      const pool = [token, ...spares], k = i + 1, next = [...pool.slice(k), ...pool.slice(0, k)];
      await db.from("app_secrets").upsert({ key: "fonnte_token", value: next[0], updated_at: new Date().toISOString(), updated_by: user?.id });
      await saveSpares(next.slice(1));
      return json({ ...profile(await fonnte("device", next[0]), next[0], "pengaturan"), backups: await spareProfiles(next.slice(1)) });
    }
    if (!token) return json({ ok: false, reason: "Token WhatsApp Gateway belum diatur", source: "kosong" });
    if (action === "status") {
      const [d1, backups] = await Promise.all([fonnte("device", token), spareProfiles(spares)]);
      return json({ ...profile(d1, token, source), backups });
    }
    if (action === "qr") { // type: "qr" (gambar) atau "code" (kode sambung, perlu nomor WhatsApp)
      const fields: Record<string, string> = { type: type === "code" ? "code" : "qr" };
      if (type === "code") { const w = String(whatsapp ?? "").replace(/\D/g, "").replace(/^0/, "62"); if (w.length < 10) return json({ error: "Isi nomor WhatsApp yang mau disambungkan" }, 400); fields.whatsapp = w; }
      const d = await fonnte("qr", token, fields);
      return json({ ok: d.status === true || d.status === "true", image: typeof d.url === "string" && d.url.length > 100 ? d.url : null, code: d.code ?? (typeof d.url === "string" && d.url.length <= 100 ? d.url : null), reason: d.reason ?? null });
    }
    return json({ error: "action tidak dikenal" }, 400);
  } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
});
