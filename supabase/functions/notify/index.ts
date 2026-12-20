import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SITE = "https://track.exquiseasia.group"; // domain pendek untuk link lacak yang dibagikan
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
// Dipakai kalau template di Pengaturan kosong.
const DEFAULT: Record<string, string> = {
  kirim_pemesan: "Hai {pemesan},\nOrderanmu sedang dikirim, kamu bisa mengecek secara berkala untuk orderannya di link berikut:\n{link}\n\nTerima kasih",
  kirim_penerima: "Halo {penerima},\nKamu mendapatkan kiriman dari {pemesan} dan sedang dalam perjalanan, mohon menunggu.",
  sampai_pemesan: "Orderan kamu sudah diterima oleh {diterima_oleh}.\nTerima kasih\n{link}",
  gagal_pemesan: "Hai {pemesan},\nMaaf, orderanmu untuk {penerima} belum berhasil diantar ({alasan}). Tim Exquise akan segera menghubungi kamu.\n{link}",
  grup_mulai: "Hai {pemesan},\n{jumlah} kiriman kamu hari ini sedang kami antar. Pantau semuanya di link berikut:\n{link}\n\nTerima kasih",
  grup_selesai: "Hai {pemesan},\nSemua {jumlah} kiriman kamu sudah selesai diantar ({sampai} sampai, {gagal} gagal).\nRinciannya bisa dilihat di sini:\n{link}\n\nTerima kasih",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Metode tidak didukung" }, 405);
  const { order_id, kind } = await req.json().catch(() => ({}));
  if (!order_id || !["kirim", "sampai", "gagal"].includes(kind)) return json({ error: "order_id dan kind (kirim/sampai/gagal) wajib" }, 400);

  // Baca pesanan dengan hak akses pemanggil (RLS): hanya admin atau kurir pemilik rute.
  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  // Panggilan dari fungsi server (lalamove: status otomatis) memakai kunci service: baca langsung, tanpa RLS.
  const server = req.headers.get("Authorization") === `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: o, error } = await (server ? admin : asUser).from("orders").select("id, code, item, address, token, ship_date, via, sender, sender_phone, recipient, recipient_phone, receiver_name, receiver_relation, fail_reason, status").eq("id", order_id).maybeSingle();
  if (error || !o) return json({ error: "Pesanan tidak ditemukan atau tidak boleh diakses" }, 403);
  if (kind === "kirim" && o.status !== "jalan") return json({ error: "Pesanan belum berstatus Dalam perjalanan" }, 409);
  if (kind === "sampai" && o.status !== "sampai") return json({ error: "Pesanan belum berstatus Sampai" }, 409);

  const { data: st } = await admin.from("settings").select("value").eq("key", "wa_templates").maybeSingle();
  const tpl = (k: string) => (st?.value?.[k] || DEFAULT[k]).trim();
  const vars: Record<string, string> = {
    pemesan: o.sender || "-", penerima: o.recipient || "-", diterima_oleh: (o.receiver_name ?? o.recipient ?? "-") + (o.receiver_relation && o.receiver_relation !== "Penerima langsung" ? ` (${o.receiver_relation})` : ""),
    alasan: o.fail_reason ?? "-", item: o.item || "", kode: o.code || "", alamat: o.address || "-", link: `${SITE}/l/${o.token}`,
  };
  const fill = (k: string) => tpl(k).replace(/\{(\w+)\}/g, (m, v) => vars[v] ?? m);

  // Pesanan grup: pemesan yang sama punya >= min penerima di tanggal kirim yang sama -> pemesan cuma dapat WA awal & akhir.
  let group: any = null, sib: any[] = [];
  if (o.sender_phone) {
    const { data: gs } = await admin.from("settings").select("value").eq("key", "group_wa").maybeSingle();
    const { data } = await admin.from("orders").select("id, status").eq("sender_phone", o.sender_phone).eq("ship_date", o.ship_date).neq("via", "pickup");
    sib = data || [];
    if (sib.length >= (Number(gs?.value?.min) || 3))
      group = (await admin.from("order_groups").upsert({ sender_phone: o.sender_phone, ship_date: o.ship_date }, { onConflict: "sender_phone,ship_date" }).select().single()).data;
  }
  // Klaim sekali (aman kalau beberapa kurir menekan bersamaan).
  const claim = async (col: string) => !!(await admin.from("order_groups").update({ [col]: new Date().toISOString() }).eq("id", group.id).is(col, null).select("id")).data?.length;
  const gfill = (k: string) => { const gv: Record<string, string> = { ...vars, jumlah: String(sib.length), sampai: String(sib.filter(x => x.status === "sampai").length), gagal: String(sib.filter(x => x.status === "gagal").length), link: `${SITE}/g/${group.token}` };
    return tpl(k).replace(/\{(\w+)\}/g, (m, v) => gv[v] ?? m); };
  // Saklar WA (Pengaturan "Kirim WhatsApp otomatis"): saklar utama + per jasa kirim. Bawaan: pengirim ON, penerima OFF.
  // OFF = peran itu tidak dikirimi apa pun untuk pesanan ini; klaim grup tidak dipakai.
  const { data: ws } = await admin.from("settings").select("key, value").in("key", ["wa_send", "wa_quiet"]);
  const send = ws?.find((x: any) => x.key === "wa_send")?.value, quiet = ws?.find((x: any) => x.key === "wa_quiet")?.value, per = send?.by?.[o.via];
  // Saklar per jenis notifikasi (wa_send.ev). Bawaan: berangkat, gagal, grup ON; sampai OFF.
  // Pesanan grup: WA "mulai" & "selesai" ke pengirim ikut saklar grup, bukan saklar berangkat/sampai.
  const evOn = (k: string) => send?.ev?.[k] ?? k !== "sampai", master = send?.master !== false, pem = master && (per?.pemesan ?? true);
  const can = { solo: pem && evOn(kind), grup: pem && evOn("grup"), penerima: master && (per?.penerima ?? false) && evOn("kirim") };
  const msgs: { role: string; phone: string | null; text: string; col?: string; at?: string }[] = [];
  if (kind === "kirim") {
    if (!group) { if (can.solo) msgs.push({ role: "pemesan", phone: o.sender_phone, text: fill("kirim_pemesan") }); }
    else if (can.grup && await claim("started_sent_at")) msgs.push({ role: "pemesan", phone: o.sender_phone, text: gfill("grup_mulai"), col: "started_sent_at" });
    if (can.penerima) msgs.push({ role: "penerima", phone: o.recipient_phone, text: fill("kirim_penerima") });
  } else {
    if ((!group || kind === "gagal") && can.solo) msgs.push({ role: "pemesan", phone: o.sender_phone, text: fill(kind === "sampai" ? "sampai_pemesan" : "gagal_pemesan") });
    if (group && can.grup && sib.every(x => ["sampai", "gagal"].includes(x.status)) && await claim("done_sent_at")) msgs.push({ role: "pemesan", phone: o.sender_phone, text: gfill("grup_selesai"), col: "done_sent_at" });
  }

  // Token dari Pengaturan (app_secrets) kalau ada, kalau tidak dari secret server. fonnte_spares = antrean nomor berikutnya.
  const { data: secs } = await admin.from("app_secrets").select("key, value").in("key", ["fonnte_token", "fonnte_spares"]);
  const sv = (k: string) => secs?.find((s: any) => s.key === k)?.value;
  let spares: string[] = []; try { spares = JSON.parse(sv("fonnte_spares") || "[]").filter((x: unknown) => typeof x === "string" && x); } catch { /* kosong */ }
  let token = sv("fonnte_token") || Deno.env.get("FONNTE_TOKEN");
  if (token && spares.length && msgs.some(m => m.phone)) {
    const pool = [token, ...spares];
    const dev = (t: string) => fetch("https://api.fonnte.com/device", { method: "POST", headers: { Authorization: t } }).then(r => r.json()).then(d => d.device_status === "connect", () => null);
    const firstOk = async () => { for (let i = 1; i < pool.length; i++) if (await dev(pool[i]) === true) return i; return -1; };
    // Putar antrean: nomor ke-i jadi aktif, nomor sebelumnya pindah ke belakang.
    const promote = async (i: number) => {
      const next = [...pool.slice(i), ...pool.slice(0, i)], at = new Date().toISOString();
      await admin.from("app_secrets").upsert([{ key: "fonnte_token", value: next[0], updated_at: at }, { key: "fonnte_spares", value: JSON.stringify(next.slice(1)), updated_at: at }]);
      token = next[0];
    };
    const { data: cfg } = await admin.from("settings").select("key, value").in("key", ["wa_rotate", "wa_auto_switch"]);
    const cv = (k: string) => cfg?.find((c: any) => c.key === k)?.value;
    const days = Number(cv("wa_rotate")?.days) || 0;
    if (days > 0 && (await admin.rpc("wa_rotate_due", { p_days: days })).data === true) { const i = await firstOk(); if (i > 0) await promote(i); } // giliran terjadwal
    else if (cv("wa_auto_switch")?.on !== false && await dev(token) === false) { const i = await firstOk(); if (i > 0) await promote(i); } // nomor aktif putus; null = tidak bisa dicek, jangan pindah
  }
  // Jeda antar WhatsApp (Pengaturan, default 30 dtk): pesan beruntun dijadwalkan lewat parameter schedule Fonnte, bukan dikirim sekaligus.
  const { data: gp } = await admin.from("settings").select("value").eq("key", "wa_gap").maybeSingle();
  const gap = Math.max(0, Math.min(600, Number(gp?.value?.sec ?? 30)));
  // Jam tenang (bawaan ON, 08-20 WIB): pesan di luar jam itu dijadwalkan ke jam buka berikutnya.
  const qOn = quiet?.on !== false, qFrom = Number(quiet?.from ?? 8), qTo = Number(quiet?.to ?? 20);
  const off = { pemesan: group ? !can.grup && !(kind === "gagal" && can.solo) : !can.solo, penerima: kind === "kirim" && !can.penerima };
  const results: any[] = (["pemesan", "penerima"] as const).filter(r => off[r]).map(role => ({ role, sent: false, reason: "dimatikan di Pengaturan" }));
  for (const m of msgs) {
    if (!m.phone) { results.push({ role: m.role, sent: false, reason: "tanpa No HP" }); continue; }
    if (/^62[2-7]/.test(m.phone)) { results.push({ role: m.role, sent: false, reason: "telepon rumah/kantor, bukan WhatsApp" }); continue; }
    let ok = false, response = "";
    if (!token) response = "FONNTE_TOKEN belum diatur";
    else {
      try {
        const form = new FormData();
        form.append("target", m.phone);
        form.append("message", m.text);
        form.append("countryCode", "62");
        if (gap > 0 || qOn) {
          const { data: slot } = await admin.rpc("wa_take_slot", { p_gap: gap, ...(qOn && { p_from: qFrom, p_to: qTo }) });
          const at = slot ? new Date(slot).getTime() : 0;
          if (at > Date.now() + 3000) { form.append("schedule", String(Math.floor(at / 1000))); m.at = new Date(at).toISOString(); }
        }
        const r = await fetch("https://api.fonnte.com/send", { method: "POST", headers: { Authorization: token }, body: form });
        response = (await r.text()).slice(0, 500);
        ok = r.ok && /"status"\s*:\s*true/.test(response);
      } catch (e) { response = String(e).slice(0, 500); }
    }
    if (!ok && m.col) await admin.from("order_groups").update({ [m.col]: null }).eq("id", group.id); // gagal kirim: boleh dicoba lagi
    await admin.from("wa_logs").insert({ order_id: o.id, to_phone: m.phone, kind, role: m.role, message: m.text, ok, response });
    results.push({ role: m.role, sent: ok, at: m.at ?? null, reason: ok ? null : response });
  }
  return json({ results });
});
