import Accounts from "./Accounts.jsx";
import { useEffect, useState } from "react";
import { Field, Panel } from "../components/ui.jsx";
import { AreaPicker } from "../components/AreaPicker.jsx";
import { sb, TRACK, saveSetting, updateOrder, toDb, fonnteApi } from "../lib/api.js";
import { TUNE, BATCH, recompute, normPhone, VIA, BUILTIN_VIA, viaKey } from "../lib/logic.js";

const parseLL = v => { const m = String(v).match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/); return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? [+m[1], +m[2]] : null; };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
const TPL = [
  ["kirim_pemesan", "Kirim → pemesan", "Terkirim saat status jadi Dalam perjalanan."],
  ["kirim_penerima", "Kirim → penerima", "Terkirim bersamaan ke No HP penerima."],
  ["sampai_pemesan", "Sampai → pemesan", "Terkirim saat kurir menandai sampai."],
  ["gagal_pemesan", "Gagal kirim → pemesan", "Terkirim saat kurir menandai gagal kirim (juga untuk pesanan grup)."],
  ["grup_mulai", "Grup mulai → pemesan", "Pesanan grup: 1x saat kiriman pertama berangkat. Pakai {jumlah} dan {link} (link grup)."],
  ["grup_selesai", "Grup selesai → pemesan", "Pesanan grup: 1x saat semua kiriman sampai/gagal. Pakai {jumlah}, {sampai}, {gagal}, {link}."],
];
const VARS = { pemesan: "Ibu Sari", penerima: "Pak Budi", diterima_oleh: "Satpam Andi", alasan: "Penerima tidak ada", item: "Fraisier D18", kode: "GD2026110001", jumlah: "30", sampai: "28", gagal: "2", alamat: "Jl. Kemang Raya No. 8, Bangka, Jakarta Selatan 12730", link: "https://delivery.exquisepatisserie.space/l/k7Qm2xPa" };
const fill = t => t.replace(/\{(\w+)\}/g, (m, v) => VARS[v] ?? m);

export default function Settings({ origins, settings, orders, reload, toast, wa, setWa, reloadWa, me }) {
  return (<>
    <h1>Pengaturan</h1><p className="sub">Akun, lokasi asal, kata-kata WhatsApp, perkiraan waktu tempuh, dan alamat langganan.</p>
    <div className="stack" style={{ marginTop: 16 }}>
      <Accounts me={me} toast={toast} />
      <InternalLink toast={toast} />
      {me.role === "pemilik" ? <Gateway wa={wa} setWa={setWa} reloadWa={reloadWa} min={settings.wa_alert?.min_quota ?? 100} auto={settings.wa_auto_switch?.on !== false} rotate={settings.wa_rotate?.days || 0} reload={reload} toast={toast} />
        : <Panel title="WhatsApp Gateway"><p className="note">Ganti token & sambung ulang WhatsApp hanya bisa oleh Pemilik. Status kuota tetap terlihat di Dashboard.</p></Panel>}
      <WaSend key={Object.keys(VIA).join()} value={settings.wa_send} quiet={settings.wa_quiet} reload={reload} toast={toast} />
      <Origins key={Object.keys(origins).join()} origins={origins} reload={reload} toast={toast} />
      <Templates value={settings.wa_templates || {}} reload={reload} toast={toast} />
      <Tuning value={settings.tuning || TUNE} reload={reload} toast={toast} />
      <GroupMin value={settings.group_wa?.min ?? 3} reload={reload} toast={toast} />
      <WaGap value={settings.wa_gap?.sec ?? 30} reload={reload} toast={toast} />
      <Toggle title="Pembagian otomatis" value={settings.auto_dispatch?.on === true} save={on => saveSetting("auto_dispatch", { on })} reload={reload} toast={toast}
        note={on => on ? "ON: sistem membagi alamat ke kurir & menyusun urutan antar sendiri (per arah dan jarak). Nama driver di Excel tetap dipakai kalau ada." : "OFF: kurir & urutan alamat mengikuti Excel yang di-upload. Alamat tanpa nama driver masuk kotak \"Belum ada kurir\" di Dispatch, tidak dibagi otomatis."} />
      <Toggle title="Cek GPS saat kurir kembali ke outlet" value={settings.return_gps?.check !== false} save={on => saveSetting("return_gps", { check: on })} reload={reload} toast={toast}
        note={on => (on ? "ON: tombol \"Saya sudah kembali di outlet\" hanya diterima kalau GPS kurir maks. 500 m dari outlet." : "OFF: kurir bisa menyelesaikan rute tanpa cek jarak. Pakai kalau GPS HP kurir sedang tidak akurat.") + " Pengiriman ke alamat tidak terpengaruh."} />
      <Couriers value={settings.ext_couriers || []} reload={reload} toast={toast} />
      <Aliases value={settings.aliases || []} orders={orders} reload={reload} toast={toast} />
    </div>
  </>);
}

function Origins({ origins, reload, toast }) {
  const [rows, setRows] = useState(() => Object.values(origins).map(o => ({ ...o, phone: o.phone || "", ll: `${o.lat}, ${o.lng}` })));
  const [add, setAdd] = useState({ name: "", short: "", ll: "" }), [del, setDel] = useState(null);
  const set = (i, k) => e => setRows(rows.map((r, j) => j === i ? { ...r, [k]: e.target.value } : r));
  async function save(r) {
    const ll = parseLL(r.ll); if (!r.name.trim() || !r.short.trim() || !ll) return toast("Isi nama, nama singkat, dan koordinat (contoh: -6.1525, 106.8345)");
    const { error } = await sb.from("origins").update({ name: r.name.trim(), short: r.short.trim(), lat: ll[0], lng: ll[1], phone: normPhone(r.phone).p }).eq("id", r.id);
    if (error) return toast("Gagal: " + error.message);
    toast(`${r.short} disimpan`); reload();
  }
  async function create() {
    const ll = parseLL(add.ll), id = slug(add.short || add.name);
    if (!add.name.trim() || !add.short.trim() || !ll || !id) return toast("Isi nama, nama singkat, dan koordinat (contoh: -6.1525, 106.8345)");
    if (origins[id]) return toast(`Kode ${id} sudah dipakai, ganti nama singkatnya`);
    const { error } = await sb.from("origins").insert({ id, name: add.name.trim(), short: add.short.trim(), lat: ll[0], lng: ll[1] });
    if (error) return toast("Gagal: " + error.message);
    toast(`${add.short} ditambahkan`); setAdd({ name: "", short: "", ll: "" }); reload();
  }
  async function remove(r) {
    const { error } = await sb.from("origins").delete().eq("id", r.id); setDel(null);
    if (error) return toast(/foreign key/i.test(error.message) ? `${r.short} masih dipakai kurir, pesanan, atau rute. Pindahkan dulu kurirnya, atau biarkan saja.` : "Gagal: " + error.message);
    toast(`${r.short} dihapus`); reload();
  }
  return (<Panel title="Lokasi asal">
    <p className="note">Koordinat: di Google Maps, klik kanan titik lokasi lalu klik angka koordinat paling atas untuk menyalin, kemudian tempel di sini.</p>
    {rows.map((r, i) => <div className="form" key={r.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
      <Field id={`o-name-${i}`} label={`Nama lengkap · kode ${r.id}`}><input id={`o-name-${i}`} value={r.name} onChange={set(i, "name")} /></Field>
      <Field id={`o-short-${i}`} label="Nama singkat"><input id={`o-short-${i}`} value={r.short} onChange={set(i, "short")} /></Field>
      <Field id={`o-ll-${i}`} label="Koordinat (lat, lng)"><input id={`o-ll-${i}`} value={r.ll} onChange={set(i, "ll")} inputMode="decimal" /></Field>
      <Field id={`o-ph-${i}`} label="No HP outlet (untuk driver Lalamove)"><input id={`o-ph-${i}`} value={r.phone} onChange={set(i, "phone")} inputMode="tel" placeholder="08…" /></Field>
      <div className="row full"><button className="btn primary sm" onClick={() => save(r)}>Simpan</button>
        {del === r.id ? <><button className="btn bad sm" onClick={() => remove(r)}>Ya, hapus {r.short}</button><button className="btn ghost sm" onClick={() => setDel(null)}>Batal</button></>
          : <button className="btn ghost sm danger" onClick={() => setDel(r.id)}>Hapus</button>}</div></div>)}
    <h3 style={{ marginTop: 16 }}>Tambah lokasi asal</h3>
    <div className="form">
      <Field id="o-add-name" label="Nama lengkap"><input id="o-add-name" value={add.name} onChange={e => setAdd({ ...add, name: e.target.value })} placeholder="Outlet Kelapa Gading" /></Field>
      <Field id="o-add-short" label="Nama singkat"><input id="o-add-short" value={add.short} onChange={e => setAdd({ ...add, short: e.target.value })} placeholder="Kelapa Gading" /></Field>
      <Field id="o-add-ll" full label="Koordinat (lat, lng)"><input id="o-add-ll" value={add.ll} onChange={e => setAdd({ ...add, ll: e.target.value })} placeholder="-6.1580, 106.9050" inputMode="decimal" /></Field></div>
    <button className="btn ok" onClick={create}>+ Tambah lokasi</button></Panel>);
}

function Templates({ value, reload, toast }) {
  const [t, setT] = useState(value);
  async function save() {
    if (TPL.some(([k]) => !String(t[k] || "").trim())) return toast("Semua template wajib diisi");
    try { await saveSetting("wa_templates", t); toast("Template WhatsApp disimpan"); reload(); } catch (e) { toast("Gagal: " + e.message); }
  }
  return (<Panel title="Kata-kata WhatsApp">
    <p className="note">Kata dalam kurung kurawal diganti otomatis: {Object.keys(VARS).map(k => <code key={k} style={{ marginRight: 6 }}>{`{${k}}`}</code>)}</p>
    {TPL.map(([k, title, hint]) => <div key={k} className="tplrow">
      <div><label className="lbl" htmlFor={`t-${k}`}>{title}</label><p className="note">{hint}</p>
        <textarea id={`t-${k}`} rows="5" value={t[k] || ""} onChange={e => setT({ ...t, [k]: e.target.value })} style={{ width: "100%" }} /></div>
      <div className="wa"><div className="bubble"><div className="to">Contoh</div>{fill(t[k] || "")}</div></div></div>)}
    <button className="btn primary" onClick={save}>Simpan template</button></Panel>);
}

function Tuning({ value, reload, toast }) {
  const [v, setV] = useState({ speed: { ...value.speed }, stop: value.stop });
  async function save() {
    const sp = [1, 2, 3].map(b => +v.speed[b]);
    if (sp.some(x => !(x >= 5 && x <= 60)) || !(+v.stop >= 1 && +v.stop <= 60)) return toast("Kecepatan 5–60 km/jam, waktu berhenti 1–60 menit");
    try { await saveSetting("tuning", { speed: { 1: sp[0], 2: sp[1], 3: sp[2] }, stop: +v.stop }); toast("Perkiraan waktu tempuh disimpan"); reload(); } catch (e) { toast("Gagal: " + e.message); }
  }
  return (<Panel title="Perkiraan waktu tempuh">
    <p className="note">Jarak dihitung dari garis lurus × 1,35 (perkiraan jalan berbelok), dibagi kecepatan rata-rata, ditambah waktu berhenti di tiap alamat. Kalau di lapangan sering telat, turunkan kecepatan atau naikkan waktu berhenti.</p>
    <div className="form">
      {[1, 2, 3].map(b => <Field key={b} id={`sp-${b}`} label={`Kecepatan Batch ${b} (${BATCH[b].label}), km/jam`}><input id={`sp-${b}`} type="number" min="5" max="60" value={v.speed[b]} onChange={e => setV({ ...v, speed: { ...v.speed, [b]: e.target.value } })} /></Field>)}
      <Field id="stop" label="Waktu berhenti per alamat (menit)"><input id="stop" type="number" min="1" max="60" value={v.stop} onChange={e => setV({ ...v, stop: e.target.value })} /></Field></div>
    <button className="btn primary" onClick={save}>Simpan</button></Panel>);
}

function Gateway({ wa, setWa, reloadWa, min, auto, rotate, reload, toast }) {
  const [tok, setTok] = useState(""), [busy, setBusy] = useState(""), [mode, setMode] = useState("qr"), [num, setNum] = useState(""), [res, setRes] = useState(null), [lim, setLim] = useState(min);
  const run = async (k, fn) => { setBusy(k); try { await fn(); } catch (e) { toast(e.message); } setBusy(""); };
  const [tok2, setTok2] = useState(""), list = wa?.backups || [];
  const addSpare = () => run("add", async () => { const r = await fonnteApi("save", { token: tok2, slot: "spare" }); setWa({ ...wa, backups: r.backups }); setTok2(""); const n = r.backups[r.backups.length - 1]; toast(`Nomor ${n?.device || "baru"} masuk antrean.`); });
  const removeSpare = b => confirm(`Hapus nomor ${b.device || ""} dari antrean?`) && run("rm" + b.index, async () => { const r = await fonnteApi("remove", { index: b.index }); setWa({ ...wa, backups: r.backups }); toast("Nomor dihapus dari antrean"); });
  const useNow = b => confirm(`Pakai nomor ${b.device || "ini"} sekarang?\nNomor ${wa?.device || "aktif"} pindah ke belakang antrean. WA berikutnya dikirim dari nomor ini.`) && run("use" + b.index, async () => {
    const r = await fonnteApi("swap", { index: b.index }); setWa(r); toast(`Sekarang WhatsApp dikirim dari ${r.device || "nomor ini"}`); });
  const [rot, setRot] = useState(rotate);
  const saveRot = v => run("rot", async () => { await saveSetting("wa_rotate", { days: +v, at: null }); setRot(+v); toast(+v ? `Nomor bergantian tiap ${v} hari` : "Gantian terjadwal dimatikan"); reload(); });
  const [au, setAu] = useState(auto);
  const flipAuto = () => run("auto", async () => { await saveSetting("wa_auto_switch", { on: !au }); setAu(!au); toast(`Pindah otomatis: ${!au ? "ON" : "OFF"}`); reload(); });
  const save = () => run("save", async () => { const r = await fonnteApi("save", { token: tok }); setWa({ ...r, backups: wa?.backups }); setTok(""); toast(`Token baru tersimpan. Terhubung ke ${r.device || "perangkat WhatsApp"}.`); });
  const connect = () => run("qr", async () => { setRes(null); const r = await fonnteApi("qr", { type: mode, whatsapp: num }); setRes(r); if (!r.ok && !r.image && !r.code) toast(r.reason || "Tidak ada QR/kode. Mungkin perangkat sudah terhubung."); });
  const saveLim = () => run("lim", async () => { if (!(+lim >= 0)) throw new Error("Isi angka"); await saveSetting("wa_alert", { min_quota: +lim }); toast("Batas peringatan kuota disimpan"); reload(); });
  return (<Panel title="WhatsApp Gateway">
    <div className="wa-set">
      <div><span className="lbl">Status</span><div className="addr"><span className={`wa-dot ${wa?.ok && wa.connected ? "on" : "off"}`} aria-hidden="true" /> {!wa ? "Memuat…" : !wa.ok ? (wa.reason || "Bermasalah") : wa.connected ? "Terhubung" : "Terputus"}</div></div>
      <div><span className="lbl">Nomor WhatsApp</span><div className="addr">{wa?.device || "–"}{wa?.name ? <span className="meta"> · {wa.name}</span> : ""}</div></div>
      <div><span className="lbl">Token dipakai</span><div className="addr mono">{wa?.token_hint || "–"} <span className="meta">{wa?.source === "server" ? "(dari server)" : wa?.source === "pengaturan" ? "(dari Pengaturan)" : ""}</span></div></div>
      <button className="btn ghost sm" disabled={busy === "cek"} onClick={() => run("cek", reloadWa)}>{busy === "cek" ? "Mengecek…" : "Cek ulang"}</button></div>

    <h3 style={{ marginTop: 16 }}>Ganti token / nomor WhatsApp</h3>
    <p className="note">Tempel token perangkat dari penyedia WhatsApp Gateway. Token dites dulu; kalau ditolak, token lama tetap dipakai. Setelah disimpan, token tidak bisa dilihat lagi.</p>
    <div className="row"><input type="password" autoComplete="off" value={tok} onChange={e => setTok(e.target.value)} placeholder="Tempel token baru" aria-label="Token WhatsApp Gateway baru" style={{ flex: 1, minWidth: 200 }} />
      <button className="btn primary" disabled={!tok.trim() || busy === "save"} onClick={save}>{busy === "save" ? "Mengetes…" : "Tes & simpan"}</button></div>

    <h3 style={{ marginTop: 16 }}>Nomor lain (antrean)</h3>
    <p className="note">Tambah nomor WhatsApp sebanyak yang dibutuhkan (token perangkat dari penyedia WhatsApp Gateway). Nomor aktif di atas dipakai mengirim; nomor di antrean dipakai bergiliran atau saat nomor aktif terputus. Nomor yang terlewati pindah ke belakang antrean.</p>
    {list.length > 0 && <ol className="stops" style={{ marginBottom: 10 }}>{list.map((b, i) => <li key={b.index + b.token_hint}>
      <span className="num" style={{ background: "var(--muted)" }}>{i + 2}</span>
      <div><div className="addr"><span className={`wa-dot ${b.ok && b.connected ? "on" : "off"}`} aria-hidden="true" /> {b.device || "–"}{b.name ? <span className="meta"> · {b.name}</span> : ""}</div>
        <div className="meta">{!b.ok ? (b.reason || "Bermasalah") : b.connected ? "Terhubung" : "Terputus"} · token {b.token_hint}</div></div>
      <div className="row" style={{ gap: 6 }}><button className="btn ok sm" disabled={!!busy} onClick={() => useNow(b)}>{busy === "use" + b.index ? "Menukar…" : "Pakai sekarang"}</button>
        <button className="btn ghost sm danger" disabled={!!busy} onClick={() => removeSpare(b)}>Hapus</button></div></li>)}</ol>}
    <div className="row"><input type="password" autoComplete="off" value={tok2} onChange={e => setTok2(e.target.value)} placeholder="Tempel token perangkat nomor lain" aria-label="Token WhatsApp tambahan" style={{ flex: 1, minWidth: 200 }} />
      <button className="btn primary" disabled={!tok2.trim() || busy === "add"} onClick={addSpare}>{busy === "add" ? "Mengetes…" : "+ Tes & tambah nomor"}</button></div>
    {list.length > 0 && <div className="stack" style={{ marginTop: 12, gap: 8 }}>
      <div className="row" style={{ alignItems: "center", gap: 8 }}><label htmlFor="wa-rot" className="lbl" style={{ margin: 0 }}>Ganti nomor otomatis</label>
        <select id="wa-rot" value={rot} disabled={busy === "rot"} onChange={e => saveRot(e.target.value)}>
          <option value="0">Mati (tetap pakai nomor aktif)</option>{[1, 2, 3, 5, 7].map(d => <option key={d} value={d}>Tiap {d} hari</option>)}</select></div>
      <label className="row" style={{ gap: 8, alignItems: "center", cursor: "pointer" }}><input type="checkbox" checked={au} disabled={busy === "auto"} onChange={flipAuto} /> Pindah otomatis kalau nomor aktif terputus / diblokir</label>
      <p className="note">Pergantian terjadi saat WhatsApp pertama dikirim setelah jadwalnya lewat. Nomor yang sedang terputus dilewati.</p></div>}

    <h3 style={{ marginTop: 16 }}>Sambungkan ulang WhatsApp</h3>
    <p className="note">Kalau status Terputus, sambungkan lagi dari HP outlet: WhatsApp → Perangkat tertaut → Tautkan perangkat.</p>
    <div className="seg" role="group" aria-label="Cara menyambung"><button aria-pressed={mode === "qr"} onClick={() => { setMode("qr"); setRes(null); }}>Scan QR</button><button aria-pressed={mode === "code"} onClick={() => { setMode("code"); setRes(null); }}>Pakai kode</button></div>
    <div className="row" style={{ marginTop: 8 }}>
      {mode === "code" && <input inputMode="tel" value={num} onChange={e => setNum(e.target.value)} placeholder="No WhatsApp outlet, mis. 0812…" aria-label="Nomor WhatsApp untuk kode" style={{ flex: 1, minWidth: 180 }} />}
      <button className="btn ok" disabled={busy === "qr"} onClick={connect}>{busy === "qr" ? "Meminta…" : mode === "qr" ? "Tampilkan QR" : "Minta kode"}</button></div>
    {res?.image && <div className="wa-qr"><img src={res.image.startsWith("data:") ? res.image : `data:image/png;base64,${res.image}`} alt="QR untuk menyambungkan WhatsApp" /><p className="note">Scan dari WhatsApp → Perangkat tertaut → Tautkan perangkat. QR berlaku sebentar; kalau kedaluwarsa, tekan Tampilkan QR lagi.</p></div>}
    {res?.code && <div className="wa-code"><span className="lbl">Kode sambung</span><b className="mono">{res.code}</b><p className="note">Di WhatsApp: Perangkat tertaut → Tautkan perangkat → <b>Tautkan dengan nomor telepon</b>, lalu masukkan kode ini.</p></div>}
    {res && !res.image && !res.code && <p className="note">{res.reason || "Tidak ada QR/kode. Kalau status sudah Terhubung, tidak perlu disambungkan."}</p>}

    <h3 style={{ marginTop: 16 }}>Peringatan kuota</h3>
    <div className="row"><Field id="wa-min" label="Peringatkan kalau kuota di bawah (pesan)"><input id="wa-min" type="number" min="0" value={lim} onChange={e => setLim(e.target.value)} /></Field>
      <button className="btn primary" style={{ alignSelf: "flex-end" }} disabled={busy === "lim"} onClick={saveLim}>Simpan</button></div>
    <p className="note">Peringatan juga muncul kalau WhatsApp terputus atau paket kedaluwarsa dalam 3 hari.</p></Panel>);
}

function WaGap({ value, reload, toast }) {
  const [v, setV] = useState(value);
  async function save() {
    if (!(+v >= 0 && +v <= 600)) return toast("Isi angka 0 sampai 600 detik");
    try { await saveSetting("wa_gap", { sec: +v }); toast("Jeda WhatsApp disimpan"); reload(); } catch (e) { toast("Gagal: " + e.message); }
  }
  return (<Panel title="Jeda antar WhatsApp">
    <p className="note">WhatsApp tidak dikirim sekaligus. Pesan pertama langsung terkirim, pesan berikutnya antre dengan jarak sebanyak ini (ditambah acak sampai 50%) supaya nomor tidak diblokir. Contoh 30 detik: 100 pesan selesai ± 1 jam. Isi 0 untuk mematikan jeda (tidak disarankan).</p>
    <div className="row"><Field id="wa-gap" label="Jeda (detik)"><input id="wa-gap" type="number" min="0" max="600" value={v} onChange={e => setV(e.target.value)} /></Field>
      <button className="btn primary" style={{ alignSelf: "flex-end" }} onClick={save}>Simpan</button></div></Panel>);
}

function GroupMin({ value, reload, toast }) {
  const [v, setV] = useState(value);
  async function save() {
    if (!(+v >= 2 && +v <= 100)) return toast("Isi angka 2 sampai 100");
    try { await saveSetting("group_wa", { min: +v }); toast("Batas pesanan grup disimpan"); reload(); } catch (e) { toast("Gagal: " + e.message); }
  }
  return (<Panel title="Pesanan grup (1 pemesan, banyak penerima)">
    <p className="note">Kalau 1 No HP pemesan punya sebanyak ini penerima atau lebih di tanggal kirim yang sama, pemesan cukup dapat 2 WhatsApp: saat kiriman pertama berangkat & saat semua selesai, dengan 1 link untuk memantau semua penerima. Penerima tetap dapat WhatsApp masing-masing. Gagal kirim tetap langsung dikabarkan.</p>
    <div className="row"><Field id="grp-min" label="Minimal jumlah penerima"><input id="grp-min" type="number" min="2" max="100" value={v} onChange={e => setV(e.target.value)} /></Field>
      <button className="btn primary" style={{ alignSelf: "flex-end" }} onClick={save}>Simpan</button></div></Panel>);
}

// Link pantau internal: lihat status & posisi pesanan tanpa login. Token acak, bisa diganti/dimatikan kapan saja.
function InternalLink({ toast }) {
  const [t, setT] = useState(undefined), [busy, setBusy] = useState(false);
  async function run(a) {
    setBusy(true); const { data, error } = await sb.rpc("internal_link", { p_action: a }); setBusy(false);
    if (error) return toast("Gagal: " + error.message);
    setT(data ?? null); if (a !== "get") toast(a === "new" ? "Link pantau baru dibuat. Link lama tidak berlaku lagi." : "Link pantau dimatikan");
  }
  useEffect(() => { run("get"); }, []);
  const url = t ? `${TRACK}/p/${t}` : null;
  return (<Panel title="Link pantau internal">
    <p className="note">Untuk tim internal melihat status & posisi pesanan <b>tanpa login</b> (hanya lihat, No HP pelanggan disamarkan). Siapa pun yang memegang link ini bisa membukanya, jadi bagikan hanya ke tim. Kalau bocor, klik <b>Buat link baru</b>: link lama langsung tidak berlaku.</p>
    {t === undefined ? <p className="note">Memuat…</p> : url ? <div className="linkbox"><code>{url}</code><button className="btn ghost sm" onClick={() => navigator.clipboard?.writeText(url).then(() => toast("Link disalin"), () => toast("Salin manual: " + url))}>Salin link</button></div>
      : <p className="note">Belum ada link aktif.</p>}
    <div className="row" style={{ marginTop: 8 }}><button className="btn primary sm" disabled={busy} onClick={() => (!t || confirm("Buat link baru? Link lama langsung tidak berlaku.")) && run("new")}>{t ? "Buat link baru" : "Buat link"}</button>
      {t && <button className="btn ghost sm danger" disabled={busy} onClick={() => confirm("Matikan link pantau? Tim tidak bisa membukanya sampai dibuat link baru.") && run("off")}>Matikan</button>}</div></Panel>);
}

// Saklar WA: saklar utama + per jasa kirim (pengirim bawaan ON, penerima bawaan OFF) + jam tenang. Jasa kirim baru muncul sendiri.
const Sw = ({ on, label, onClick, off, busy }) => <button className="switch" role="switch" aria-checked={on} aria-label={label} disabled={busy || off} style={off ? { opacity: .4 } : null} onClick={onClick}><span /></button>;
const WA_EV = [["kirim", "Pesanan berangkat", "Ke pengirim (link lacak) dan ke penerima."],
  ["sampai", "Pesanan sampai", "Ke pengirim: \"sudah diterima oleh ...\"."],
  ["gagal", "Pesanan gagal", "Ke pengirim: \"belum berhasil diantar\" beserta alasannya. Berlaku juga untuk pesanan grup."],
  ["grup", "Pesanan grup", "1 pengirim dengan banyak penerima di tanggal yang sama: pengirim dapat 1 WA \"kiriman mulai diantar\" dan 1 WA \"semua kiriman selesai\", pengganti WA berangkat/sampai per pesanan. OFF: pengirim grup hanya dapat WA gagal."]];
function WaSend({ value, quiet, reload, toast }) {
  const [v, setV] = useState({ master: value?.master !== false, by: value?.by || {}, ev: value?.ev || {} }), [q, setQ] = useState(quiet?.on !== false), [busy, setBusy] = useState(false);
  const get = (k, r) => v.by[k]?.[r] ?? r === "pemesan";
  const run = async (fn, msg) => { setBusy(true); try { await fn(); toast(msg); reload(); } catch (e) { toast("Gagal: " + e.message); } setBusy(false); };
  const put = (next, msg) => run(async () => { await saveSetting("wa_send", next); setV(next); }, msg);
  const flip = (k, r, label) => put({ ...v, by: { ...v.by, [k]: { pemesan: get(k, "pemesan"), penerima: get(k, "penerima"), [r]: !get(k, r) } } }, `${VIA[k]} · WA ke ${label}: ${get(k, r) ? "OFF" : "ON"}`);
  const ev = k => v.ev[k] ?? k !== "sampai"; // bawaan: berangkat, gagal, grup ON; sampai OFF
  const from = quiet?.from ?? 8, to = quiet?.to ?? 20, hh = n => String(n).padStart(2, "0") + ".00";
  return (<section className="panel"><h2>Kirim WhatsApp otomatis</h2>
    <div className="row between" style={{ flexWrap: "nowrap", gap: 16 }}>
      <div><b>Saklar utama</b><p className="note">{v.master ? "ON: WhatsApp dikirim mengikuti pilihan per jasa kirim di bawah." : "OFF: tidak ada WhatsApp otomatis yang dikirim, apa pun pilihan di bawah."}</p></div>
      <Sw busy={busy} on={v.master} label="Saklar utama WhatsApp" onClick={() => put({ ...v, master: !v.master }, `Saklar utama WhatsApp: ${v.master ? "OFF" : "ON"}`)} /></div>
    <div className="wa-send" role="group" aria-label="WhatsApp per jasa kirim"><span className="h">Jasa kirim</span><span className="h">Ke pengirim</span><span className="h">Ke penerima</span>
      {Object.entries(VIA).filter(([k]) => k !== "pickup").map(([k, name]) => <div className="r" key={k}><span>{name}</span>
        <Sw busy={busy} on={get(k, "pemesan")} off={!v.master} label={`${name}: WA ke pengirim`} onClick={() => flip(k, "pemesan", "pengirim")} />
        <Sw busy={busy} on={get(k, "penerima")} off={!v.master} label={`${name}: WA ke penerima`} onClick={() => flip(k, "penerima", "penerima")} /></div>)}</div>
    <p className="note">Ke penerima: hanya WA "kiriman sedang dalam perjalanan". Jasa kirim baru otomatis muncul di sini (pengirim ON, penerima OFF).</p>
    <b>Jenis notifikasi</b>
    {WA_EV.map(([k, name, note]) => <div className="row between" key={k} style={{ flexWrap: "nowrap", gap: 16 }}>
      <div>{name}<p className="note">{note}</p></div>
      <Sw busy={busy} on={ev(k)} off={!v.master} label={`Notifikasi ${name.toLowerCase()}`} onClick={() => put({ ...v, ev: { ...v.ev, [k]: !ev(k) } }, `Notifikasi ${name.toLowerCase()}: ${ev(k) ? "OFF" : "ON"}`)} /></div>)}
    <div className="row between" style={{ flexWrap: "nowrap", gap: 16 }}>
      <div><b>Jam tenang</b><p className="note">{q ? `ON: WhatsApp hanya terkirim jam ${hh(from)}–${hh(to)} WIB. Yang terjadi di luar jam itu ditahan dan terkirim mulai ${hh(from)}.` : "OFF: WhatsApp terkirim jam berapa pun, termasuk tengah malam."}</p></div>
      <Sw busy={busy} on={q} label="Jam tenang WhatsApp" onClick={() => run(async () => { await saveSetting("wa_quiet", { on: !q, from, to }); setQ(!q); }, `Jam tenang: ${q ? "OFF" : "ON"}`)} /></div>
  </section>);
}

function Toggle({ title, note, value, save, reload, toast }) {
  const [on, setOn] = useState(value), [busy, setBusy] = useState(false);
  async function flip() {
    setBusy(true);
    try { await save(!on); setOn(!on); toast(`${title}: ${!on ? "ON" : "OFF"}`); reload(); } catch (e) { toast("Gagal: " + e.message); }
    setBusy(false);
  }
  return (<section className="panel"><div className="row between" style={{ flexWrap: "nowrap", gap: 16 }}>
    <div><h2>{title}</h2><p className="note">{note(on)}</p></div>
    <button className="switch" role="switch" aria-checked={on} aria-label={title} disabled={busy} onClick={flip}><span /></button></div></section>);
}

function Aliases({ value, orders, reload, toast }) {
  const [list, setList] = useState(value), [k, setK] = useState(""), [area, setArea] = useState(""), [key, setKey] = useState(0);
  async function persist(next, msg) {
    try {
      await saveSetting("aliases", next); setList(next); await reload();
      // Pesanan tanggal ini yang belum punya titik peta dicek ulang dengan daftar baru.
      let n = 0; for (const o of orders.filter(o => o.lat == null && o.via !== "pickup")) { const x = recompute({ ...o }); if (x.lat != null) { await updateOrder(o.id, toDb(x)); n++; } }
      toast(msg + (n ? ` · ${n} alamat sekarang ketemu di peta` : "")); if (n) reload();
    } catch (e) { toast("Gagal: " + e.message); }
  }
  return (<Panel title="Alamat dikenal">
    <p className="note">Untuk tempat langganan yang alamatnya tidak menyebut kelurahan atau kode pos, mis. "BRI KCK" atau "Menara Brilian". Kalau kata kunci ada di alamat, titik peta memakai kelurahan yang dipilih.</p>
    {list.length > 0 && <ul className="hist">{list.map((x, i) => <li key={i} className="row between"><div><b>{x.k}</b><div className="meta">→ {x.area}</div></div>
      <button className="btn ghost sm danger" onClick={() => persist(list.filter((_, j) => j !== i), `"${x.k}" dihapus`)}>Hapus</button></li>)}</ul>}
    <div className="form" key={key}>
      <Field id="al-k" label="Kata kunci di alamat"><input id="al-k" value={k} onChange={e => setK(e.target.value)} placeholder="BRI KCK" /></Field>
      <Field id="al-a" label="Kelurahan / kode pos"><AreaPicker id="al-a" onPick={setArea} /></Field></div>
    <button className="btn ok" onClick={() => {
      if (k.trim().length < 3 || !area) return toast("Isi kata kunci (min. 3 huruf) dan pilih kelurahan dari daftar");
      persist([...list, { k: k.trim(), area }], `"${k.trim()}" disimpan`); setK(""); setArea(""); setKey(key + 1);
    }}>+ Simpan alamat dikenal</button></Panel>);
}

// Jasa kirim pihak ketiga tambahan (Borzo, dll.): tampil di pilihan Kiriman, Dispatch, Laporan. Bawaan tidak bisa dihapus.
function Couriers({ value, reload, toast }) {
  const [rows, setRows] = useState(value), [name, setName] = useState(""), [busy, setBusy] = useState(false);
  const save = async (next, msg) => { setBusy(true); try { await saveSetting("ext_couriers", next); setRows(next); toast(msg); await reload(); } catch (e) { toast("Gagal: " + e.message); } setBusy(false); };
  const NOTE = { internal: "kurir sendiri, status dari aplikasi kurir", lalamove: "tersambung otomatis: status, foto bukti & WA jalan sendiri", pickup: "diambil customer di outlet" };
  function add() {
    const n = name.trim(), key = viaKey(n);
    if (key.length < 2) return toast("Nama jasa kirim minimal 2 huruf");
    if (BUILTIN_VIA.includes(key) || rows.some(r => r.key === key || r.name.toLowerCase() === n.toLowerCase())) return toast(`${n} sudah ada`);
    save([...rows, { key, name: n }], `${n} ditambahkan`).then(() => setName(""));
  }
  async function remove(r) {
    const { count, error } = await sb.from("orders").select("id", { count: "exact", head: true }).eq("via", r.key);
    if (error) return toast("Gagal: " + error.message);
    if (count) return toast(`${r.name} masih dipakai ${count} pesanan. Ganti kirimannya dulu, atau cukup ubah namanya.`);
    save(rows.filter(x => x.key !== r.key), `${r.name} dihapus`);
  }
  return (<Panel title="Jasa kirim pihak ketiga">
    <p className="note">Jasa tambahan muncul di pilihan <b>Kiriman</b> (Data pengiriman, Tambah manual, Dispatch) dan di Laporan. Selain Lalamove, statusnya diubah manual: tempel link lacak di Dispatch, lalu <b>Update → Kirim</b> dan <b>Update → Sampai</b> (WhatsApp ke customer ikut terkirim).</p>
    <ul className="hist">{BUILTIN_VIA.map(k => <li key={k} className="inv-row"><div><b>{VIA[k]}</b> <span className="meta">· bawaan{NOTE[k] ? ` · ${NOTE[k]}` : " · status manual"}</span></div></li>)}
      {rows.map((r, i) => <li key={r.key} className="inv-row"><div style={{ flex: 1 }}><input aria-label={`Nama ${r.name}`} value={r.name} onChange={e => setRows(rows.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} /> <span className="meta">· status manual</span></div>
        <div className="row"><button className="btn ghost sm" disabled={busy || !r.name.trim() || r.name === value.find(x => x.key === r.key)?.name} onClick={() => save(rows.map(x => ({ ...x, name: x.name.trim() })), "Nama disimpan")}>Simpan nama</button>
          <button className="btn ghost sm danger" disabled={busy} onClick={() => remove(r)}>Hapus</button></div></li>)}</ul>
    <div className="row" style={{ marginTop: 10 }}><input aria-label="Nama jasa kirim baru" placeholder="Nama jasa kirim, mis. Borzo" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} style={{ flex: 1, minWidth: 180 }} />
      <button className="btn primary" disabled={busy || !name.trim()} onClick={add}>+ Tambah</button></div>
  </Panel>);
}
