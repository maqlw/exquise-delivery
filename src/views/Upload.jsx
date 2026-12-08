import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { Pill, Phone, Search, Modal } from "../components/ui.jsx";
import { AreaPicker } from "../components/AreaPicker.jsx";
import VanButton from "../components/VanButton.jsx";
import { VIA, status, batchOf, routable, hhmm, dmy, todayYmd, readSheets, buildOrders, recompute } from "../lib/logic.js";
import { saveUpload, updateOrder, toDb, uploadHistory, uploadFile, searchOrders, openOrders } from "../lib/api.js";

const FILTERS = [["all", "Semua"], ["draft", "Belum dikirim"], ["jalan", "Dikirim"], ["sampai", "Sampai"], ["cek", "Perlu dicek"], ["pihak3", "Pihak ketiga"], ["pickup", "Pick up"]];
const isLocked = o => ["jalan", "sampai", "gagal", "siap"].includes(o.ship);
// Pihak ketiga yang tidak terhubung ke Lalamove: statusnya tidak pernah berubah sendiri, admin yang menyelesaikan.
const manualDone = o => o.via !== "internal" && o.via !== "pickup" && !o.llm && !["sampai", "gagal"].includes(o.ship);
const inFilter = (o, f) => { const s = status(o); return f === "all" || (f === "draft" ? ["draft", "siap"].includes(s) : s === f); };

export default function Upload({ orders, origins, couriers, date, dates, setDate, ui, setUi, reload, toast, act, locked }) {
  const [sel, setSel] = useState(() => new Set()), [bulk, setBulk] = useState({ via: "", origin: "", batch: "" }), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [hist, setHist] = useState(0), [over, setOver] = useState(false), [errors, setErrors] = useState(null), [pending, setPending] = useState(null);
  // Cari menembus semua tanggal + daftar pihak ketiga yang belum selesai (semua tanggal). Dimuat ulang tiap data berubah.
  const [more, setMore] = useState([]), [open, setOpen] = useState([]), key = q.trim();
  useEffect(() => { openOrders(todayYmd()).then(setOpen).catch(() => {}); }, [orders]);
  useEffect(() => {
    if (key.length < 3) return setMore([]);
    const t = setTimeout(() => searchOrders(key).then(setMore).catch(() => setMore([])), 300);
    return () => clearTimeout(t);
  }, [key, orders]);
  async function readFile(f) {
    if (!f) return;
    setBusy(true); setErrors(null);
    try {
      const buf = await f.arrayBuffer(), wb = XLSX.read(buf, { type: "array", cellDates: true }), best = readSheets(XLSX, wb);
      if (!best?.rows.length) throw new Error("Tidak menemukan tabel pengiriman. Pastikan ada kolom No Pengiriman dan Alamat.");
      const r = buildOrders(best.rows, Object.values(origins), couriers);
      setPending({ f, buf, best, r, sheets: wb.SheetNames, drivers: r.orders.filter(o => o.courierForced).length }); // disimpan setelah dikonfirmasi
    } catch (e) { toast(e.message); }
    setBusy(false);
  }
  const savePending = () => { const { f, buf, best, r, sheets, drivers } = pending;
    return saveUpload(f.name, best.name, best.rows.length, r.orders, { matrix: !!best.matrix, drivers, sheets, file_b64: buf.byteLength <= 5e6 ? b64(buf) : null }) // shortcut: file > 5 MB tidak disimpan di riwayat, pindah ke Storage kalau file sebesar itu jadi biasa
      .catch(e => { toast("Gagal menyimpan: " + e.message); throw e; }); };
  function donePending() { const { f, best, r, drivers } = pending;
    setErrors({ file: f.name, sheet: best.name, saved: r.orders.length, list: r.errors, matrix: best.matrix, drivers }); setHist(h => h + 1);
    toast(`${r.orders.length} pesanan disimpan dari ${f.name}`); setPending(null); reload(r.ref || date); }
  async function recheck() {
    setBusy(true); let n = 0;
    try { for (const o of orders.filter(o => status(o) === "cek")) { const x = recompute({ ...o }); if (x.lat != null) { await updateOrder(o.id, toDb(x)); n++; } } }
    catch (e) { toast("Gagal: " + e.message); }
    toast(n ? `${n} alamat sekarang ketemu di peta` : "Belum ada alamat baru yang terbaca. Pilih kelurahannya manual."); setBusy(false); reload();
  }
  async function patch(o, change) {
    const next = recompute({ ...o, ...change });
    try { await updateOrder(o.id, toDb(next)); await reload(); } catch (e) { toast("Gagal menyimpan: " + e.message); }
  }
  // Ubah banyak pesanan sekaligus: cara kirim, lokasi asal, batch. Pesanan yang sudah dirute/dikirim dilewati.
  async function applyBulk() {
    const list = orders.filter(o => sel.has(o.id) && !isLocked(o));
    if (!bulk.via && !bulk.origin && !bulk.batch) return toast("Pilih dulu yang mau diubah");
    setBusy(true); let n = 0;
    try {
      for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(async o => {
        const x = recompute({ ...o, ...(bulk.via && { via: bulk.via }), ...(bulk.origin && { origin: bulk.origin }) });
        await updateOrder(o.id, { ...toDb(x), ...(bulk.batch && { batch_forced: bulk.batch === "auto" ? null : +bulk.batch }) }); n++;
      }));
      toast(`${n} pesanan diubah`); setSel(new Set()); setBulk({ via: "", origin: "", batch: "" });
    } catch (e) { toast(`Gagal setelah ${n} pesanan: ${e.message}`); }
    await reload(); setBusy(false);
  }
  // Banyak kiriman pihak ketiga sekaligus ditandai sampai. Tanpa WhatsApp: bisa ratusan pesan untuk kiriman yang sudah lewat berhari-hari.
  async function markDone() {
    const list = open.filter(o => sel.has(o.id));
    if (!list.length || !confirm(`Tandai ${list.length} kiriman sudah sampai?\nWhatsApp TIDAK dikirim. Untuk mengisi nama penerima / foto atau mengirim WhatsApp, pakai tombol Sampai di barisnya.`)) return;
    setBusy(true); let n = 0; const at = new Date().toISOString();
    try { for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(async o => { await updateOrder(o.id, { status: "sampai", delivered_at: at, fail_reason: null }); n++; })); toast(`${n} kiriman ditandai sampai`); }
    catch (e) { toast(`Gagal setelah ${n} kiriman: ${e.message}`); }
    setSel(new Set()); await reload(); setBusy(false);
  }
  const fileInput = <input type="file" id="file" accept=".xlsx,.xls" hidden onChange={e => { readFile(e.target.files[0]); e.target.value = ""; }} />;
  const head = (
    <div className="row between"><div><h1>Data pengiriman</h1>
      <p className="sub">Tanggal kirim <select value={date} onChange={e => setDate(e.target.value)} aria-label="Tanggal kirim">{[...new Set([date, ...dates])].map(d => <option key={d} value={d}>{dmy(d)}</option>)}</select> · {orders.length} pesanan</p></div>
      <div className="row"><button className="btn ok" disabled={locked} title={locked ? "Langganan nonaktif" : undefined} onClick={act.add}>+ Tambah manual</button>
        {locked ? <span className="btn ghost" aria-disabled="true" style={{ opacity: .5 }}>Upload Excel</span> : <label className="btn ghost" htmlFor="file">{busy ? <><span className="spin" /> Membaca…</> : "Upload Excel"}</label>}{fileInput}
        <a className="btn primary" href="#dispatch">Susun rute ({orders.filter(routable).length}) →</a></div></div>);
  // Konfirmasi sebelum disimpan: file, sheet yang terbaca, jumlah pesanan & driver. Salah file ketahuan sebelum masuk sistem.
  const confirmUp = pending && (() => { const { f, best, r, sheets, drivers } = pending, n = r.orders.length;
    return (<Modal title="Konfirmasi upload" onClose={() => setPending(null)}
      footer={<><button className="btn ghost" onClick={() => setPending(null)}>Batal</button><VanButton style={{ "--dp-w": "260px" }} label={`Simpan ${n} pesanan`} doneLabel={`${n} pesanan tersimpan`} disabled={!n} onOrder={savePending} onDone={donePending} /></>}>
      <dl className="info"><dt>File</dt><dd>{f.name}</dd><dt>Sheet terbaca</dt><dd>{best.name} <span className="meta">(di file: {sheets.join(", ")})</span></dd>
        <dt>Tanggal kirim</dt><dd>{r.ref ? dmy(r.ref) : "–"}</dd><dt>Pesanan</dt><dd><b>{n}</b>{r.errors.length > 0 && <span className="meta"> · {r.errors.length} baris bermasalah tidak ikut disimpan</span>}</dd>
        <dt>Dapat driver dari Excel</dt><dd>{best.matrix ? `${drivers} dari ${n}` : "–"}</dd></dl>
      {!best.matrix && <div className="banner bad">Sheet "{best.name}" BUKAN format Matrix, jadi nama driver dan batch dari Excel TIDAK terbaca. {sheets.length === 1 ? "File ini kemungkinan file export ESB yang belum ada Sheet1 Matrix-nya. Pilih file Matrix yang sudah diisi nama driver." : "Cek judul kolom di Sheet1: NO PENGIRIMAN, NAMA, ALAMAT, WORDING, lalu kolom driver tepat di sebelah WORDING."} Kalau tetap disimpan, pesanan masuk tanpa driver.</div>}
      {r.errors.length > 0 && <p className="note">Baris bermasalah: {r.errors.slice(0, 5).map(e => `baris ${e.row} ${e.code} (${e.reason})`).join("; ")}{r.errors.length > 5 ? "; …" : ""}.</p>}
    </Modal>); })();
  const report = <>{confirmUp}{errors && (
    <div className={`banner ${errors.list.length ? "bad" : "ok"}`} style={{ marginTop: 12 }}>
      {errors.file} (sheet "{errors.sheet}"): {errors.saved} pesanan disimpan{errors.matrix ? `, ${errors.drivers} langsung dapat driver dari Excel` : " · TANPA driver (bukan format Matrix)"}.
      {errors.list.length > 0 && <> {errors.list.length} baris tidak disimpan: {errors.list.slice(0, 5).map(e => `baris ${e.row} ${e.code} (${e.reason})`).join("; ")}{errors.list.length > 5 ? "; …" : ""}.</>}
    </div>)}</>;
  if (!orders.length) return (<>{head}{report}<UploadHistory key={hist} toast={toast} />
    <label className={`drop ${over ? "over" : ""}`} htmlFor="file" style={{ marginTop: 16, cursor: "pointer" }}
      onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); readFile(e.dataTransfer.files[0]); }}>
      <h2>Tarik file Excel ke sini, atau klik untuk memilih</h2>
      <p className="note">Format yang dibaca: sheet Matrix Delivery (Sheet1) dengan kolom No Pengiriman, Tanggal Pengiriman, Pengirim, No Pengirim, Nama (penerima), Alamat, No Penerima, Item, Wording. Kolom di sebelah Wording (boleh di-merge) dibaca sebagai kelompok: nama driver → masuk ke kurir itu, "BATCH 2" → batch 2, "PICK UP" / "LALAMOVE" → tidak masuk rute kurir.</p>
      <span className="btn primary">{busy ? "Membaca…" : "Pilih file .xlsx"}</span></label></>);

  const c = {}; orders.forEach(o => { const s = status(o); c[s] = (c[s] || 0) + 1; });
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), hay = o => [o.code, o.gd, o.sender, o.recipient, o.phone, o.phoneSender, o.address, o.item, o.area].join(" ").toLowerCase();
  const mine = new Set(orders.map(o => o.id)), match = o => words.every(w => hay(o).includes(w)), isOpen = ui.filter === "open", fixed = o => isLocked(o) || !mine.has(o.id); // tanggal lain: ubah lewat Edit
  const pick = o => isOpen || !fixed(o); // mode "Belum selesai": semua baris bisa dicentang untuk ditandai sampai
  const vis = isOpen ? open.filter(match) : [...orders.filter(o => inFilter(o, ui.filter) && match(o)), ...more.filter(o => !mine.has(o.id) && inFilter(o, ui.filter))];
  const ready = orders.filter(routable).length;
  return (<>
    {head}{report}<UploadHistory key={hist} toast={toast} />
    <div className="kpis" style={{ marginTop: 16 }}>
      <div className="kpi ok"><span>Siap dirute</span><b>{ready}</b></div><div className="kpi warn"><span>Perlu dicek</span><b>{c.cek || 0}</b></div>
      <div className="kpi"><span>Dikirim / sampai</span><b>{c.jalan || 0} / {c.sampai || 0}</b></div><div className="kpi"><span>Tanpa No HP</span><b>{orders.filter(o => !o.phone && o.via !== "pickup").length}</b></div></div>
    {(c.cek || 0) > 0 && <div className="banner warn" style={{ marginTop: 12 }}>{c.cek} alamat belum ketemu di peta. Ketik nama kelurahan atau kode pos di kolom Alamat. Tempat langganan (mis. "BRI KCK") bisa disimpan di Pengaturan → Alamat dikenal supaya otomatis terbaca. <button className="btn ghost sm" disabled={busy} onClick={recheck}>Cek ulang alamat</button></div>}
    <div style={{ marginTop: 16 }}><Search value={q} onChange={setQ} placeholder="Cari nama, kode, No HP, atau alamat (semua tanggal, min. 3 huruf)…" count={vis.length} /></div>
    <div className="seg" role="group" aria-label="Saring" style={{ marginTop: 12 }}>
      {FILTERS.map(([k, t]) => <button key={k} aria-pressed={ui.filter === k} onClick={() => { setSel(new Set()); setUi({ ...ui, filter: k }); }}>{t} <small>{orders.filter(o => inFilter(o, k)).length}</small></button>)}
      <button aria-pressed={ui.filter === "open"} title="Pihak ketiga tanpa link Lalamove yang belum sampai, dari semua tanggal" onClick={() => { setSel(new Set()); setUi({ ...ui, filter: "open" }); }}>Belum selesai · semua tanggal <small>{open.length}</small></button></div>
    {ui.filter === "open" && <p className="note" style={{ marginTop: 8 }}>Kiriman pihak ketiga (AnterAja, NCS, dll.) yang tidak terhubung ke Lalamove dan belum sampai, dari semua tanggal sampai hari ini. Klik <b>Sampai</b> di barisnya (bisa isi nama penerima & foto, WhatsApp terkirim), atau centang beberapa lalu <b>Tandai sampai</b> sekaligus (tanpa WhatsApp).</p>}
    {sel.size > 0 && <div className="bulkbar" role="region" aria-label="Ubah pesanan terpilih">
      <b>{sel.size} dipilih</b>
      {isOpen ? <button className="btn ok" disabled={busy} onClick={markDone}>{busy ? "Menyimpan…" : "Tandai sampai"}</button> : <>
      <select aria-label="Kirim lewat" value={bulk.via} onChange={e => setBulk({ ...bulk, via: e.target.value })}><option value="">Kiriman: tidak diubah</option>{Object.entries(VIA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      <select aria-label="Lokasi asal" value={bulk.origin} onChange={e => setBulk({ ...bulk, origin: e.target.value })}><option value="">Asal: tidak diubah</option>{Object.values(origins).map(x => <option key={x.id} value={x.id}>{x.short}</option>)}</select>
      <select aria-label="Batch" value={bulk.batch} onChange={e => setBulk({ ...bulk, batch: e.target.value })}><option value="">Batch: tidak diubah</option><option value="auto">Batch otomatis</option>{[1, 2, 3].map(b => <option key={b} value={b}>Batch {b}</option>)}</select>
      <button className="btn primary" disabled={busy} onClick={applyBulk}>{busy ? "Menyimpan…" : "Terapkan"}</button></>}
      <button className="btn ghost" onClick={() => setSel(new Set())}>Batal pilih</button></div>}
    <div className="tablewrap" style={{ marginTop: 12 }}><table className="rtable"><thead><tr><th><input type="checkbox" aria-label="Pilih semua yang tampil" checked={vis.some(pick) && vis.filter(pick).every(o => sel.has(o.id))}
        onChange={e => { const n = new Set(sel); vis.filter(pick).forEach(o => e.target.checked ? n.add(o.id) : n.delete(o.id)); setSel(n); }} /></th><th>Status</th><th>Kode</th><th>Pengirim</th><th>Penerima</th><th>Alamat</th><th>Batch</th><th>Asal</th><th>Kiriman</th><th>Penerima barang</th><th>Status penerima</th><th>Catatan sistem</th><th>Aksi</th></tr></thead>
      <tbody>{vis.length ? vis.map(o => { const s = status(o), locked = fixed(o), b = o.via === "internal" ? (batchOf(o) || o._b) : null;
        return (<tr key={o.id} className={sel.has(o.id) ? "picked" : ""}>
          <td data-label="Pilih"><input type="checkbox" aria-label={`Pilih ${o.code}`} disabled={!pick(o)} checked={sel.has(o.id)} onChange={() => { const n = new Set(sel); n.has(o.id) ? n.delete(o.id) : n.add(o.id); setSel(n); }} /></td>
          <td data-label="Status"><Pill s={s} /></td>
          <td data-label="Kode"><div className="mono">{o.code}</div><div className="meta">{dmy(o.ymd)}</div></td>
          <td data-label="Pengirim"><div className="addr">{o.sender || "–"}</div><Phone p={o.phoneSender} /></td>
          <td data-label="Penerima"><div className="addr">{o.recipient}</div><Phone p={o.phone} /></td>
          <td data-label="Alamat" className="full wide"><div>{o.address}</div>
            {o.area ? <div className="meta">Area: {o.area}</div> : o.via !== "pickup" && <div style={{ marginTop: 6 }}><AreaPicker id={`area-${o.id}`} onPick={v => v && patch(o, { areaManual: v })} /></div>}</td>
          <td data-label="Batch"><div className="addr">{b ? `Batch ${b}` : "–"}</div>{o.deadline != null && <div className="meta">Request jam {hhmm(o.deadline)}</div>}</td>
          <td data-label="Asal"><select aria-label={`Lokasi asal ${o.code}`} value={o.origin} disabled={locked} onChange={e => patch(o, { origin: e.target.value })}>{Object.values(origins).map(x => <option key={x.id} value={x.id}>{x.short}</option>)}</select></td>
          <td data-label="Kiriman"><select aria-label={`Kirim via ${o.code}`} value={o.via} disabled={locked} onChange={e => patch(o, { via: e.target.value })}>{Object.entries(VIA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></td>
          <td data-label="Penerima barang">{o.receivedBy ? <div className="addr">{o.receivedBy}</div> : <div className="meta">–</div>}</td>
          <td data-label="Status penerima">{o.receivedRel ? <><Pill s="ok">{o.receivedRel}</Pill>{o.proof && <a href={o.proof} target="_blank" rel="noopener">{o.archived ? " Arsip ↗" : <img className="thumb" src={o.proof} alt={`Foto bukti ${o.code}`} />}</a>}</> : <div className="meta">–</div>}</td>
          <td data-label="Catatan sistem" className="full wide"><ul className="iss">{o.issues.length ? o.issues.map(([l, m], i) => <li key={i} className={l}>{m}</li>) : <li>OK</li>}</ul></td>
          <td data-label="Aksi" className="full"><div className="acts">{manualDone(o) && <button className="btn ok sm" onClick={() => act.selesai(o)}>Sampai</button>}<button className="btn primary sm" onClick={() => act.update(o)}>Update</button><button className="btn ghost sm" onClick={() => act.edit(o)}>Edit</button><button className="btn ghost sm danger" onClick={() => act.hapus(o)}>Hapus</button></div></td>
        </tr>); }) : <tr><td colSpan="13" className="meta">{q ? `Tidak ada pesanan yang cocok dengan "${q}".` : ui.filter === "open" ? "Tidak ada kiriman pihak ketiga yang belum selesai." : "Tidak ada pesanan untuk filter ini."}</td></tr>}</tbody></table></div>
  </>);
}

const b64 = buf => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
// Riwayat upload 7 hari: siapa, kapan, sheet mana yang terbaca, dan isi file aslinya.
function UploadHistory({ toast }) {
  const [list, setList] = useState(null), [view, setView] = useState(null);
  useEffect(() => { uploadHistory().then(setList).catch(e => toast(e.message)); }, []);
  async function open(u) {
    try { const data = await uploadFile(u.id), wb = XLSX.read(data, { type: "base64" }); setView({ u, data, wb, sheet: wb.SheetNames.includes(u.sheet) ? u.sheet : wb.SheetNames[0] }); }
    catch (e) { toast("Gagal membuka file: " + e.message); }
  }
  const when = d => new Date(d).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const rows = view ? XLSX.utils.sheet_to_json(view.wb.Sheets[view.sheet], { header: 1, raw: false, defval: "", blankrows: false }) : [];
  return (<details className="panel" style={{ marginTop: 16 }}><summary style={{ cursor: "pointer" }}><b>Riwayat upload</b> <span className="meta">· 7 hari terakhir · {list ? `${list.length} file` : "…"}</span></summary>
    {!list ? <p className="note">Memuat…</p> : !list.length ? <p className="note">Belum ada upload dalam 7 hari terakhir.</p>
      : <div className="tablewrap" style={{ marginTop: 10 }}><table className="rtable"><thead><tr><th>Waktu</th><th>Oleh</th><th>File</th><th>Sheet terbaca</th><th>Pesanan</th><th>Dapat driver</th><th /></tr></thead><tbody>
        {list.map(u => <tr key={u.id}><td data-label="Waktu">{when(u.created_at)}</td><td data-label="Oleh">{u.uploader || "–"}</td>
          <td data-label="File"><div className="addr">{u.file_name}</div>{u.sheets?.length > 1 && <div className="meta">isi file: {u.sheets.join(", ")}</div>}</td>
          <td data-label="Sheet terbaca">{u.sheet} {u.matrix === false ? <Pill s="bad">bukan Matrix</Pill> : u.matrix ? <Pill s="ok">Matrix</Pill> : null}</td>
          <td data-label="Pesanan">{u.row_count}</td><td data-label="Dapat driver">{u.drivers ?? "–"}</td>
          <td data-label="">{u.has_file ? <button className="btn ghost sm" onClick={() => open(u)}>Lihat isi</button> : <span className="meta">file tidak tersimpan</span>}</td></tr>)}
      </tbody></table></div>}
    <p className="note">Riwayat dan file otomatis terhapus setelah 7 hari. Supaya kelihatan siapa yang upload, tiap orang pakai akunnya sendiri (Pengaturan → Akun).</p>
    {view && <Modal title={view.u.file_name} onClose={() => setView(null)}
      footer={<><a className="btn ghost" download={view.u.file_name} href={`data:${XLSX_TYPE};base64,${view.data}`}>Unduh file</a><button className="btn primary" onClick={() => setView(null)}>Tutup</button></>}>
      <p className="meta">Diupload {when(view.u.created_at)} oleh {view.u.uploader || "–"} · sheet yang dibaca sistem: <b>{view.u.sheet}</b></p>
      <div className="seg" role="group" aria-label="Sheet" style={{ margin: "8px 0" }}>{view.wb.SheetNames.map(n => <button key={n} aria-pressed={n === view.sheet} onClick={() => setView({ ...view, sheet: n })}>{n}{n === view.u.sheet ? " · dibaca" : ""}</button>)}</div>
      <div className="tablewrap xview"><table className="xtable"><tbody>{rows.slice(0, 300).map((r, i) => <tr key={i}><td className="meta">{i + 1}</td>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
      {rows.length > 300 && <p className="note">Menampilkan 300 baris pertama dari {rows.length}. Unduh file untuk melihat semuanya.</p>}
    </Modal>}
  </details>);
}
