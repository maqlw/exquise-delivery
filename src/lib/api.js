import { createClient } from "@supabase/supabase-js";
import { TUNE, ALIASES, setExtVia } from "./logic.js";
import { compressImage } from "./image.js";

export const SITE = import.meta.env.VITE_SITE_URL;
export const TRACK = import.meta.env.VITE_TRACK_URL || SITE; // domain pendek khusus link yang dibagikan (lacak, grup, pantau)
export const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY);
export const trackUrl = token => `${TRACK}/l/${token}`;
export const isArchived = path => !!path && path.startsWith("drive:");
export const proofUrl = path => !path ? null : isArchived(path) ? `https://drive.google.com/file/d/${path.slice(6)}/view` : sb.storage.from("proofs").getPublicUrl(path).data.publicUrl;
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

// Baris tabel orders <-> objek pesanan yang dipakai logika & tampilan.
export const fromDb = r => ({
  id: r.id, code: r.code, gd: r.gd, ymd: r.ship_date, sender: r.sender, phoneSender: r.sender_phone, recipient: r.recipient, phone: r.recipient_phone,
  address: r.address, area: r.area, lat: r.lat, lng: r.lng, item: r.item, notes: r.notes, origin: r.origin_id, batchReq: r.batch_req, reqTime: r.request_time,
  deadline: r.deadline_min, via: r.via, link: r.ext_link || "", token: r.token, ship: r.status === "draft" ? null : r.status, carry: r.carry_over, merged: r.merged_rows,
  issues: r.issues || [], failReason: r.fail_reason, proofPath: r.proof_path, proof: proofUrl(r.proof_path), archived: isArchived(r.proof_path), proofBeforePath: r.proof_before_path, proofBefore: proofUrl(r.proof_before_path), beforeArchived: isArchived(r.proof_before_path), receivedBy: r.receiver_name, receivedRel: r.receiver_relation,
  sentAt: r.sent_at, doneAt: r.delivered_at, courierForced: r.assigned_courier, batchForced: r.batch_forced, rowNo: r.row_no, areaManual: r.area_manual, awb: r.ext_awb, awbCode: r.ext_code, awbMsg: r.ext_msg, llm: r.llm_order_id ? { id: r.llm_order_id, status: r.llm_status, price: r.llm_price } : null, out: (r.issues || []).some(([, m]) => /Di luar area/.test(m)),
});
// Kolom data saja: status, token, dan bukti tidak ikut supaya upload ulang tidak menimpa progres pengiriman.
export const toDb = o => ({
  code: o.code, gd: o.gd || null, ship_date: o.ymd, sender: o.sender || "", sender_phone: o.phoneSender || null, recipient: o.recipient, recipient_phone: o.phone || null,
  address: o.address, area: o.area, lat: o.lat, lng: o.lng, item: o.item, notes: o.notes || null, origin_id: o.origin, batch_req: o.batchReq, request_time: o.reqTime,
  deadline_min: o.deadline, via: o.via, carry_over: !!o.carry, merged_rows: o.merged || 1, issues: o.issues, area_manual: o.areaManual || null,
});

export async function loadMaster() {
  const [origins, couriers, st, bl] = await Promise.all([sb.from("origins").select("*").order("id"), sb.from("couriers").select("*").order("created_at"), sb.from("settings").select("*"), sb.from("billing").select("*")]);
  const settings = Object.fromEntries(must(st).map(r => [r.key, r.value]));
  if (settings.tuning) Object.assign(TUNE, settings.tuning); // dipakai perencanaan rute & ETA
  ALIASES.splice(0, ALIASES.length, ...(settings.aliases || []));
  setExtVia(settings.ext_couriers || []);
  return { origins: Object.fromEntries(must(origins).map(o => [o.id, o])), couriers: must(couriers), settings, billing: Object.fromEntries((bl.data || []).map(r => [r.key, r.value])) };
}
export const saveSetting = async (key, value) => must(await sb.from("settings").upsert({ key, value, updated_at: new Date().toISOString() }));
// Laporan: pesanan dalam rentang tanggal kirim (inklusif).
// Diambil per 1000 baris (batas sekali ambil di server), supaya laporan bulanan/tahunan tidak terpotong.
export async function reportOrders(from, to) {
  const all = [];
  for (;;) {
    const page = must(await sb.from("orders").select("ship_date, status, via, origin_id, area, lat, lng, sent_at, delivered_at, llm_price, llm_status, item").gte("ship_date", from).lte("ship_date", to).order("ship_date").order("id").range(all.length, all.length + 999));
    all.push(...page); if (page.length < 1000) return all;
  }
}
// Cari pesanan di SEMUA tanggal (menu Lacak). Tanda kutip membuat koma/kurung di kata kunci aman untuk filter or().
export async function searchOrders(q) {
  const s = q.replace(/["\\%]/g, " ").trim(), d = s.replace(/\D/g, "").replace(/^0/, ""); // 0812… dicari sebagai 812… (tersimpan 62812…)
  const f = ["code", "recipient", "sender", "recipient_phone", "address"].map(c => `${c}.ilike."%${s}%"`);
  if (d.length >= 4) f.push(`recipient_phone.ilike."%${d}%"`);
  return must(await sb.from("orders").select("*").or(f.join(",")).order("ship_date", { ascending: false }).limit(100)).map(fromDb);
}
// Kiriman pihak ketiga yang belum selesai di semua tanggal (s.d. hari ini) dan tidak terhubung ke Lalamove: diselesaikan manual oleh admin.
export const openOrders = async today => must(await sb.from("orders").select("*").not("via", "in", "(internal,pickup)").is("llm_order_id", null)
  .in("status", ["draft", "siap", "jalan"]).lte("ship_date", today).order("ship_date").limit(1000)).map(fromDb);
export async function loadDay(ymd) {
  const orders = must(await sb.from("orders").select("*").eq("ship_date", ymd).order("created_at", { ascending: false })).map(fromDb);
  const routes = must(await sb.from("routes").select("id, origin_id, batch, courier_id, started_at, finished_at, stops_done_at, return_status, return_requested_at, return_note, returned_at, route_stops(order_id, seq, eta_min)").eq("ship_date", ymd));
  const sent = {};
  for (const r of routes) ((sent[r.origin_id + "|" + r.batch] ||= {})[r.courier_id] = r.route_stops.sort((a, b) => a.seq - b.seq).map(s => s.order_id));
  const ids = [...new Set(routes.map(r => r.courier_id))];
  const pos = ids.length ? must(await sb.from("courier_positions").select("*").in("courier_id", ids)) : [];
  return { orders, routes, sent, positions: Object.fromEntries(pos.map(p => [p.courier_id, p])) };
}
export async function shipDates() {
  const rows = must(await sb.from("orders").select("ship_date").order("ship_date", { ascending: false }).limit(1000));
  return [...new Set(rows.map(r => r.ship_date))];
}
// extra: { matrix, drivers, sheets, file_b64 } untuk riwayat upload 7 hari (nama pengunggah diisi server).
export async function saveUpload(fileName, sheet, rowCount, list, extra = {}) {
  const up = must(await sb.from("uploads").insert({ file_name: fileName, sheet, row_count: rowCount, ...extra }).select("id").single());
  for (let i = 0; i < list.length; i += 200)
    must(await sb.from("orders").upsert(list.slice(i, i + 200).map(o => ({ ...toDb(o), upload_id: up.id, row_no: o.rowNo, ...(o.courierForced !== undefined && { assigned_courier: o.courierForced }) })), { onConflict: "code" }));
}
export const uploadHistory = async () => must(await sb.from("uploads").select("id, file_name, sheet, row_count, uploader, matrix, drivers, sheets, has_file, created_at")
  .gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()).order("created_at", { ascending: false }));
export const uploadFile = async id => must(await sb.from("uploads").select("file_b64").eq("id", id).single()).file_b64;
export const insertOrder = async o => must(await sb.from("orders").insert(toDb(o)).select("*").single());
export const updateOrder = async (id, patch) => must(await sb.from("orders").update(patch).eq("id", id).select("*").single());
export const unrouteOrder = async id => must(await sb.from("route_stops").delete().eq("order_id", id));
export const reschedule = async (id, ymd, cost) => must(await sb.rpc("reschedule_order", { p_order: id, p_new_date: ymd, p_cost: cost }));
export const attempts = async id => must(await sb.from("order_attempts").select("*").eq("order_id", id).order("created_at"));
export const attemptsRange = async (from, to) => must(await sb.from("order_attempts").select("ship_date, via, cost").gte("ship_date", from).lte("ship_date", to).limit(10000));
export const deleteOrder = async id => must(await sb.from("orders").delete().eq("id", id));
export const addressHistory = async id => must(await sb.from("order_address_history").select("*").eq("order_id", id).order("changed_at"));
export const waLogs = async id => must(await sb.from("wa_logs").select("*").eq("order_id", id).order("created_at"));

export async function sendRoutes(ymd, oid, batch, routes) {
  await notRoutedYet(Object.values(routes).flatMap(r => r.seq.map(o => o.id)));
  for (const [courierId, r] of Object.entries(routes)) {
    if (!r.seq.length) continue;
    const route = must(await sb.from("routes").insert({ ship_date: ymd, origin_id: oid, batch, courier_id: courierId, km: Math.round(r.km * 10) / 10 }).select("id").single());
    must(await sb.from("route_stops").insert(r.seq.map((o, i) => ({ route_id: route.id, order_id: o.id, seq: i + 1, eta_min: Math.round(r.eta[o.code]) }))));
    must(await sb.from("orders").update({ status: "siap" }).in("id", r.seq.map(o => o.id)).eq("status", "draft"));
  }
}
// Tambahan setelah batch dikirim: alamat disambung ke rute kurir yang sudah ada (1 rute per kurir per batch), rute dibuka lagi kalau sudah selesai.
// Kurir berhalangan setelah rute dikirim: pindahkan pesanan yang belum selesai ke rute kurir lain (batch sama).
export const reassignOrders = async (ids, courierId) => must(await sb.rpc("reassign_orders", { p_orders: ids, p_courier: courierId }));
// Pesanan yang sudah ada di rute lain (mis. tanggal diganti tanpa Jadwalkan ulang) tidak boleh masuk rute kedua: beri tahu yang mana.
async function notRoutedYet(ids) {
  const hit = must(await sb.from("route_stops").select("order_id, orders(code), routes(ship_date, batch, couriers(name))").in("order_id", ids));
  if (hit.length) throw new Error("Sudah ada di rute lain: " + hit.map(h => `${h.orders?.code} (${h.routes?.ship_date?.split("-").reverse().join("/")} · ${h.routes?.couriers?.name} · Batch ${h.routes?.batch})`).join(", ") + ". Pakai Jadwalkan ulang / Pindahkan dulu.");
}
export async function sendExtra(ymd, oid, batch, routes) {
  await notRoutedYet(Object.values(routes).flatMap(r => r.seq.map(o => o.id)));
  for (const [courierId, r] of Object.entries(routes)) {
    if (!r.seq.length) continue;
    let route = must(await sb.from("routes").select("id, route_stops(seq)").eq("ship_date", ymd).eq("batch", batch).eq("courier_id", courierId).maybeSingle());
    if (!route) route = { ...must(await sb.from("routes").insert({ ship_date: ymd, origin_id: oid, batch, courier_id: courierId, km: Math.round(r.km * 10) / 10 }).select("id").single()), route_stops: [] };
    else must(await sb.from("routes").update({ finished_at: null, stops_done_at: null, return_status: null, returned_at: null }).eq("id", route.id));
    const last = Math.max(0, ...route.route_stops.map(s => s.seq));
    must(await sb.from("route_stops").insert(r.seq.map((o, i) => ({ route_id: route.id, order_id: o.id, seq: last + i + 1, eta_min: Math.round(r.eta[o.code]) }))));
    must(await sb.from("orders").update({ status: "siap" }).in("id", r.seq.map(o => o.id)).eq("status", "draft"));
  }
}
// Izin kurir langsung pulang (tidak kembali ke outlet): admin setujui -> rute selesai, tolak -> kurir harus kembali.
export async function decideHome(routeId, ok) {
  const { data: { user } } = await sb.auth.getUser();
  must(await sb.from("routes").update(ok ? { return_status: "disetujui", finished_at: new Date().toISOString(), return_by: user?.id } : { return_status: "ditolak", return_by: user?.id }).eq("id", routeId).eq("return_status", "menunggu"));
}
export async function uploadProof(token, original) {
  const file = await compressImage(original), ext = (file.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
  const path = `${token}/${crypto.randomUUID()}.${ext}`;
  must(await sb.storage.from("proofs").upload(path, file, { contentType: file.type, upsert: false }));
  return path;
}
// WhatsApp lewat Edge Function (token Fonnte tersimpan di server).
export async function notify(orderId, kind) {
  const { data, error } = await sb.functions.invoke("notify", { body: { order_id: orderId, kind } });
  if (error) return { error: error.message, results: [] };
  return data;
}
export async function lalamove(action, params = {}) {
  const { data, error } = await sb.functions.invoke("lalamove", { body: { action, ...params } });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* pakai pesan bawaan */ } throw new Error(msg); }
  return data;
}
export async function anteraja(action, params = {}) {
  const { data, error } = await sb.functions.invoke("anteraja", { body: { action, ...params } });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* pakai pesan bawaan */ } throw new Error(msg); }
  return data;
}
export async function staffApi(action, params = {}) {
  const { data, error } = await sb.functions.invoke("staff-account", { body: { action, ...params } });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* pakai pesan bawaan */ } throw new Error(msg); }
  return data;
}
export async function fonnteApi(action, params = {}) {
  const { data, error } = await sb.functions.invoke("wa-gateway", { body: { action, ...params } });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* pakai pesan bawaan */ } throw new Error(msg); }
  return data;
}
// ===== Tagihan & invoice (langganan + top up WhatsApp) =====
export const invoiceUrl = token => `${SITE}/invoice/${token}`;
export const loadBilling = async () => Object.fromEntries(must(await sb.from("billing").select("*")).map(r => [r.key, r.value]));
export const saveBilling = async (key, value) => must(await sb.from("billing").upsert({ key, value, updated_at: new Date().toISOString() }));
export const listInvoices = async (limit = 100) => must(await sb.from("invoices").select("*").order("created_at", { ascending: false }).limit(limit));
export const serviceStatus = async () => must(await sb.rpc("service_status"));
export async function billingApi(action, params = {}) { // kirim invoice (WA/email) & kabari penyedia
  const { data, error } = await sb.functions.invoke("billing", { body: { action, ...params } });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* pakai pesan bawaan */ } throw new Error(msg); }
  return data;
}
export async function createTopupInvoice(index, note) {
  const inv = must(await sb.rpc("create_topup_invoice", { p_index: index, p_note: note || null }));
  await billingApi("topup_notify", { id: inv.id, event: "baru" }).catch(() => {}); // notifikasi gagal tidak membatalkan pengajuan
  return inv;
}
export async function submitProof(inv, original) {
  const file = await compressImage(original, 500 * 1024), path = `invoice/${inv.token}-${Date.now()}.jpg`;
  must(await sb.storage.from("proofs").upload(path, file, { contentType: file.type }));
  const r = must(await sb.rpc("submit_invoice_proof", { p_invoice: inv.id, p_path: path }));
  await billingApi("topup_notify", { id: inv.id, event: "dibayar" }).catch(() => {});
  return r;
}
export async function courierAccount(courierId, phone, pin) {
  const { data, error } = await sb.functions.invoke("courier-account", { body: { courier_id: courierId, phone, pin } });
  if (error) { let msg = error.message; try { msg = (await error.context.json()).error || msg; } catch { /* pakai pesan bawaan */ } throw new Error(msg); }
  return data;
}
