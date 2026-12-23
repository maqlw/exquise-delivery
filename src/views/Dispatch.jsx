import { useEffect, useState } from "react";
import MapSVG from "../components/MapSVG.jsx";
import PinMap from "../components/PinMap.jsx";
import { Pill, Empty, StopInfo, Search } from "../components/ui.jsx";
import { BATCH, VIA, status, hhmm, fmtKm, dmy, returnLabel } from "../lib/logic.js";
import VanButton from "../components/VanButton.jsx";
import { updateOrder, sendRoutes, sendExtra, lalamove, anteraja, reassignOrders } from "../lib/api.js";

export default function Dispatch({ orders, origins, couriers, settings, P, date, ui, setUi, reload, toast, routes, positions, act, locked }) {
  const [busy, setBusy] = useState(false), [sel, setSel] = useState(new Set()), [q, setQ] = useState(""), [shut, setShut] = useState({}), [pg, setPg] = useState(0), [vf, setVf] = useState("");
  useEffect(() => { // tekan "/" untuk langsung mencari
    const f = e => { if (e.key === "/" && !/^(input|textarea|select)$/i.test(document.activeElement?.tagName || "")) { e.preventDefault(); document.querySelector(".dp-search input")?.focus(); } };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, []);
  if (!orders.length) return <Empty title="Belum ada pengiriman" desc="Upload file Excel atau tambah pesanan manual dulu."><a className="btn primary" href="#upload">Ke Data pengiriman</a></Empty>;
  const oid = ui.origin, b = ui.batch, B = P[oid][b], org = origins[oid], list = couriers.filter(c => c.origin_id === oid && c.active), auto = settings?.auto_dispatch?.on === true;
  const nSend = B.count - B.un.length, nAdd = B.extra ? B.extra.count - B.extra.un.length : 0;
  const rs = list.map(c => B.routes[c.id]), totalKm = rs.reduce((a, r) => a + r.km, 0), late = rs.reduce((a, r) => a + r.late, 0);
  const end = Math.max(BATCH[b].start, ...rs.filter(r => r.seq.length).map(r => r.end));
  const cek = orders.filter(o => status(o) === "cek" && o.origin === oid).length, ext = orders.filter(o => status(o) === "pihak3" || (o.via !== "internal" && o.via !== "pickup"));
  const pick = orders.filter(o => o.via === "pickup");
  const save = async (o, p, msg) => { try { await updateOrder(o.id, p); toast(msg); await reload(); } catch (e) { toast("Gagal: " + e.message); } };
  function move(o, v) {
    const [k, x] = v.split(":");
    if (k === "c") save(o, { assigned_courier: x, batch_forced: b }, `${o.recipient} dipindah ke ${couriers.find(c => c.id === x).name}`);
    if (k === "b") save(o, { batch_forced: +x, ...(auto && { assigned_courier: null }) }, `${o.recipient} dipindah ke Batch ${x}`); // OFF: kurirnya ikut pindah batch
    if (k === "v") save(o, { via: x }, `${o.recipient} dikirim lewat ${VIA[x]}${B.sent ? ", dicabut dari rute kurir" : ""}`);
    if (k === "r") reassign([o.id], x, o.recipient);
  }
  // Setelah rute dikirim: pindah ke kurir lain (rute kurir tujuan di batch yang sama ditambah alamat ini).
  async function reassign(ids, to, label) {
    const c = couriers.find(x => x.id === to);
    try { const n = await reassignOrders(ids, to); toast(`${label} dipindah ke ${c.name} (${n} alamat). Kabari ${c.name}, rutenya bertambah di HP-nya.`); await reload(); }
    catch (e) { toast("Gagal memindah: " + e.message); }
  }
  const extOpts = Object.entries(VIA).filter(([k]) => k !== "internal" && k !== "pickup");
  const undone = o => !["sampai", "gagal"].includes(o.ship);
  // Pencarian: semua kata harus cocok di nama, kode, alamat, item, No HP, atau pemesan.
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), searching = words.length > 0;
  const hit = o => !searching || words.every(w => [o.recipient, o.code, o.address, o.item, o.phone, o.sender, o.phoneSender].join(" ").toLowerCase().includes(w));
  const planOrders = (x, y) => { const R = P[x][y]; return [...Object.values(R.routes), ...(R.extra ? Object.values(R.extra.routes) : [])].flatMap(r => r.seq).concat(R.un, R.extra?.un || []); };
  const nHere = searching ? planOrders(oid, b).filter(hit).length + ext.filter(hit).length + pick.filter(hit).length : null;
  const elsewhere = searching ? Object.keys(origins).flatMap(x => [1, 2, 3].map(y => ({ x, y, n: planOrders(x, y).filter(hit).length }))).filter(e => e.n && (e.x !== oid || e.y !== b)) : [];
  const allShut = list.length > 0 && list.every(c => shut[c.id]);
  // Pihak ketiga per 10, yang belum selesai di atas.
  // Pihak ketiga per 10, yang belum selesai di atas; bisa disaring per penyedia (Lalamove, Borzo, NCS, ...).
  const vias = Object.keys(VIA).filter(k => k !== "internal" && k !== "pickup"), vfOn = vias.includes(vf) ? vf : ""; // semua penyedia terdaftar (Pengaturan → Kurir pihak ketiga)
  const PER = 10, fin = o => ["sampai", "gagal"].includes(o.ship) ? 1 : 0, extHit = ext.filter(o => (!vfOn || o.via === vfOn) && hit(o)).sort((x, y) => fin(x) - fin(y));
  const pages = Math.ceil(extHit.length / PER), p = Math.min(pg, Math.max(0, pages - 1));
  const skip = n => !n || confirm(`${n} alamat belum ada kurir dan tidak ikut dikirim. Kirim yang sudah ada kurirnya?`);
  async function sendAdd() {
    if (!skip(B.extra.un.length)) return;
    setBusy(true);
    try { const n = nAdd; await sendExtra(date, oid, b, B.extra.routes); await reload(); toast(`${n} alamat tambahan Batch ${b} dikirim ke HP kurir`); }
    catch (e) { toast("Gagal mengirim tambahan: " + e.message); }
    setBusy(false);
  }
  const moveSel = (o, cid, label = "Pindahkan…") => <select aria-label={`${label.replace("…", "")} ${o.code}`} style={{ marginTop: 4, fontSize: 13 }} value="" onChange={e => e.target.value && move(o, e.target.value)}>
    <option value="">{label}</option>{list.filter(x => x.id !== cid).map(x => <option key={x.id} value={"c:" + x.id}>Ke {x.name}</option>)}
    {[1, 2, 3].filter(x => x !== b).map(x => <option key={x} value={"b:" + x}>Ke Batch {x}</option>)}{extOpts.map(([k, t]) => <option key={k} value={"v:" + k}>Ke {t}</option>)}</select>;
  // Kartu per kurir; locked = rute sudah di HP kurir (tidak bisa dipindah/diedit). un = alamat yang belum ada kurirnya (Pembagian otomatis OFF).
  const scroll = (e, d) => e.currentTarget.closest(".board").querySelector(".couriers").scrollBy({ left: d * 360, behavior: "smooth" });
  const cards = (R, locked, un = []) => <div className="board">
    <div className="board-bar"><span className="meta">{list.length} kurir{list.length > 2 ? " · geser ke samping untuk melihat semua" : ""}</span>
      {!searching && list.length > 0 && <button type="button" className="btn ghost sm" onClick={() => setShut(Object.fromEntries(list.map(c => [c.id, !allShut])))}>{allShut ? "Buka semua" : "Ciutkan semua"}</button>}
      <button type="button" className="btn ghost sm board-nav" aria-label="Geser daftar kurir ke kiri" onClick={e => scroll(e, -1)}>‹</button>
      <button type="button" className="btn ghost sm board-nav" aria-label="Geser daftar kurir ke kanan" onClick={e => scroll(e, 1)}>›</button></div>
    <div className="couriers">
      {un.some(hit) && <article className="cc cc-un"><div className="cc-h"><div className="cc-toggle" style={{ cursor: "default" }}>
        <span className="dot" style={{ background: "var(--warn)" }} /><b>Belum ada kurir</b><span className="meta">{un.length} alamat · pilih kurirnya</span>{searching && <Pill s="info">{un.filter(hit).length} cocok</Pill>}</div></div>
        <ol className="stops cc-body">{un.filter(hit).map(o => <li key={o.id}><span className="num" style={{ background: "var(--warn)" }}>!</span>
          <div><StopInfo o={o} />{moveSel(o, null, "Pilih kurir…")}<button className="btn ghost sm" style={{ marginLeft: 6 }} onClick={() => act.edit(o)}>Edit</button></div><span /></li>)}</ol></article>}
      {list.map(c => { const r = R[c.id], shown = r.seq.map((o, i) => [o, i]).filter(([o]) => hit(o)), isShut = !!shut[c.id] && !searching;
      if (searching && !shown.length) return null;
      return (
        <article className={`cc${isShut ? " shut" : ""}`} key={c.id}><div className="cc-h">
          <button type="button" className="cc-toggle" aria-expanded={!isShut} onClick={() => setShut({ ...shut, [c.id]: !shut[c.id] })}>
            <span className="dot" style={{ background: c.color }} /><b>{c.name}</b><span className="meta">{r.seq.length} alamat · {fmtKm(r.km)}{r.seq.length ? ` · selesai ${hhmm(r.end)}` : ""}</span>{r.late > 0 && <Pill s="late">{r.late} terlambat</Pill>}
            {searching && <Pill s="info">{shown.length} cocok</Pill>}
            <svg className="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>
          {locked && (x => x && <Pill s={x[0]}>{x[1]}</Pill>)(returnLabel(routes.find(x => x.courier_id === c.id && x.batch === b)))}
          {locked && r.seq.filter(undone).length > 0 && <select className="cc-move" aria-label={`Pindahkan semua alamat ${c.name} yang belum selesai`} value="" onChange={e => { const v = e.target.value; if (v && confirm(`Pindahkan ${r.seq.filter(undone).length} alamat ${c.name} yang belum selesai ke ${couriers.find(x => x.id === v).name}?`)) reassign(r.seq.filter(undone).map(o => o.id), v, `Semua sisa ${c.name}`); }}>
            <option value="">Kurir berhalangan? Pindahkan semua sisa…</option>{list.filter(x => x.id !== c.id).map(x => <option key={x.id} value={x.id}>Ke {x.name}</option>)}</select>}</div>
          {isShut ? null : r.seq.length ? <ol className="stops cc-body">{shown.map(([o, i]) => { const e = r.eta[o.code], isLate = o.deadline != null && e > o.deadline; return (
            <li key={o.id}><span className="num" style={{ background: isLate ? "var(--bad)" : c.color }}>{i + 1}</span>
              <div><StopInfo o={o} />
                {locked ? <><Pill s={status(o)} />{undone(o) && <select aria-label={`Pindahkan ${o.code}`} style={{ marginTop: 4, marginLeft: 6, fontSize: 13 }} value="" onChange={e => e.target.value && move(o, e.target.value)}>
                  <option value="">Pindahkan…</option>{list.filter(x => x.id !== c.id).map(x => <option key={x.id} value={"r:" + x.id}>Ke {x.name}</option>)}
                  {extOpts.map(([k, t]) => <option key={k} value={"v:" + k}>Ke {t}</option>)}</select>}</> : moveSel(o, c.id)}
                {!locked && <button className="btn ghost sm" style={{ marginLeft: 6 }} onClick={() => act.edit(o)}>Edit</button>}</div>
              <div className="eta">{hhmm(e)}{o.deadline != null && <Pill s={isLate ? "late" : "ok"}>batas {hhmm(o.deadline)}</Pill>}</div></li>); })}</ol>
            : <p className="note">Tidak ada alamat di batch ini.</p>}</article>); })}</div></div>;
  const started = id => routes.some(r => r.courier_id === id && r.batch === b && r.started_at && !r.finished_at);
  return (<>
    <h1>Susun pengiriman {dmy(date)}</h1><p className="sub">{auto ? "Pembagian otomatis ON: sistem mengusulkan pembagian kurir dan urutan antar per lokasi asal dan batch." : "Kurir dan urutan alamat mengikuti Excel yang di-upload (Pembagian otomatis OFF, bisa diubah di Pengaturan)."} Pindahkan alamat kalau perlu, lalu kirim rute ke kurir.</p>
    <div className="seg" role="group" aria-label="Lokasi asal" style={{ marginTop: 16 }}>
      {Object.values(origins).map(x => <button key={x.id} aria-pressed={x.id === oid} onClick={() => setUi({ ...ui, origin: x.id })}>{x.short} <small>{[1, 2, 3].reduce((a, y) => a + P[x.id][y].count, 0)}</small></button>)}</div>
    <div className="tabs" role="group" aria-label="Batch" style={{ marginTop: 12 }}>
      {[1, 2, 3].map(x => <button key={x} aria-pressed={x === b} onClick={() => setUi({ ...ui, batch: x })}>Batch {x}{P[oid][x].sent ? " ✓" : ""}{P[oid][x].extra && <span className="badge-add">+{P[oid][x].extra.count} tambahan</span>}<small>{BATCH[x].label} · {P[oid][x].count} alamat</small></button>)}</div>
    <div className="dp-search"><Search value={q} onChange={setQ} placeholder="Cari penerima, kode, alamat, No HP, item…" label="Cari di Dispatch" count={nHere} />
      {elsewhere.length > 0 && <div className="dp-else"><span className="meta">Juga ditemukan di:</span>{elsewhere.map(e => <button type="button" key={e.x + e.y} className="chip" onClick={() => setUi({ ...ui, origin: e.x, batch: e.y })}>{origins[e.x].short} · Batch {e.y}<b>{e.n}</b></button>)}</div>}
      {searching && nHere === 0 && !elsewhere.length && <p className="note">Tidak ada yang cocok di tanggal ini. Pesanan yang belum punya titik peta ada di <a href="#upload">Data pengiriman</a>.</p>}</div>
    <div className="stack swap-r dp-main" key={oid + b}>
      {!searching && <>
      <div className="kpis"><div className="kpi"><span>Alamat</span><b>{B.count}</b></div><div className="kpi"><span>Total jarak</span><b>{fmtKm(totalKm)}</b></div><div className="kpi"><span>Selesai paling akhir</span><b>{B.count ? hhmm(end) : "–"}</b></div><div className={`kpi ${late ? "bad" : "ok"}`}><span>Lewat request jam</span><b>{late}</b></div></div>
      {B.un.length > 0 && <div className="banner warn">{B.un.length} alamat belum ada kurir (tidak ada nama driver di Excel). Pilih kurirnya di kotak <b>Belum ada kurir</b>, alamat ini tidak ikut dikirim sebelum ada kurirnya.</div>}
      {!list.length && <div className="banner warn">Belum ada kurir aktif di {org.short}. Tambahkan di menu Kurir.</div>}
      {cek > 0 && <div className="banner warn">{cek} alamat dari {org.short} belum punya titik peta dan belum masuk rute. <a href="#upload">Perbaiki di Data pengiriman</a>.</div>}
      {late > 0 && <div className="banner bad">{late} alamat diperkirakan lewat request jam. Pindahkan ke kurir lain atau kirim lewat pihak ketiga.</div>}
      {end > BATCH[b].end && <div className="banner warn">Rute selesai {hhmm(end)}, lewat jam akhir Batch {b} ({hhmm(BATCH[b].end)}).</div>}
      </>}
      {cards(B.routes, B.sent, B.un)}
      {B.extra && <section className="panel extra"><h2>Tambahan Batch {b} · {B.extra.count} alamat</h2>
        <p className="note">Masuk setelah rute Batch {b} dikirim. Kurir mengambil kuenya di {org.short}, lalu alamat ini muncul di HP kurir setelah rutenya yang sekarang.</p>
        {cards(B.extra.routes, false, B.extra.un)}
        <button className="btn primary big" disabled={busy || !list.length || locked || !nAdd} onClick={sendAdd}>{busy ? "Mengirim…" : nAdd ? `Kirim ${nAdd} alamat tambahan ke kurir` : "Pilih kurirnya dulu di kotak Belum ada kurir"}</button></section>}
      <div className="row">{B.sent ? <><div className="banner ok" style={{ flex: 1 }}>Rute Batch {b} sudah dikirim ke kurir. Status berubah dari aksi kurir. Kalau kurir berhalangan, pindahkan alamat yang belum selesai lewat pilihan <b>Pindahkan</b> di kartunya.</div><a className="btn ghost" href="#lacak">Pantau di Lacak →</a></>
        : <VanButton style={{ "--dp-w": "440px" }} label={`Kirim rute Batch ${b} ke kurir ${org.short}`} doneLabel="Rute terkirim ke kurir" disabled={!nSend || busy || !list.length || locked}
            onOrder={() => skip(B.un.length) ? sendRoutes(date, oid, b, B.routes).catch(e => { toast("Gagal mengirim rute: " + e.message); throw e; }) : false}
            onDone={() => { toast(`Rute Batch ${b} dikirim ke ${rs.filter(r => r.seq.length).length} kurir`); reload(); }} />}</div>
      <section className="panel"><h2>Pihak ketiga · {ext.length}{ext.length > 0 && <span className="meta"> · {ext.filter(o => !fin(o)).length} belum selesai</span>}</h2><p className="note">Lalamove: pesan langsung dari sini supaya status, foto bukti & WhatsApp otomatis. Centang 2 pesanan Lalamove atau lebih dari outlet yang sama untuk <b>1 driver banyak alamat</b>. GoSend/Grab: pesan di aplikasinya lalu tempel link tracking.</p>
        {ext.length > 0 && <div className="seg" role="group" aria-label="Saring penyedia" style={{ margin: "10px 0", flexWrap: "wrap" }}>
          {["", ...vias].map(k => <button type="button" key={k || "all"} aria-pressed={vfOn === k} onClick={() => { setVf(k); setPg(0); }}>{k ? VIA[k] || k : "Semua"} <small>{k ? ext.filter(o => o.via === k).length : ext.length}</small></button>)}</div>}
        <AwbPending toast={toast} reload={reload} />
        {isAA(vfOn) && <AwbBulk toast={toast} reload={reload} />}
        {sel.size >= 2 && <LalamoveMulti list={ext.filter(o => sel.has(o.id))} origins={origins} toast={toast} reload={reload} done={() => setSel(new Set())} />}
        {ext.length ? <><ol className="stops">{extHit.slice(p * PER, p * PER + PER).map(o => <ExtRow key={o.id} o={o} save={save} toast={toast} reload={reload} act={act} org={origins[o.origin]}
          checked={sel.has(o.id)} onCheck={canMulti(o) ? () => { const n = new Set(sel); n.has(o.id) ? n.delete(o.id) : n.add(o.id); setSel(n); } : null} />)}</ol>
          {!extHit.length && <p className="note">Belum ada pesanan {vfOn ? `lewat ${VIA[vfOn] || vfOn}` : "yang cocok"}.</p>}
          {pages > 1 && <nav className="pager" aria-label="Halaman pihak ketiga"><button type="button" className="btn ghost sm" disabled={!p} onClick={() => setPg(p - 1)}>‹ Sebelumnya</button>
            <span className="meta">{p * PER + 1}–{Math.min(extHit.length, (p + 1) * PER)} dari {extHit.length} · hal {p + 1}/{pages}</span>
            <button type="button" className="btn ghost sm" disabled={p >= pages - 1} onClick={() => setPg(p + 1)}>Berikutnya ›</button></nav>}</> : <p className="note">Belum ada.</p>}</section>
      <section className="panel"><h2>Pick up · {pick.length}</h2>{pick.length ? <ol className="stops">{pick.filter(hit).map(o => <li key={o.id}><span className="num" style={{ background: "var(--muted)" }}>P</span><div><div className="addr">{o.recipient}</div><div className="meta">{o.address} · {o.item}</div></div><span /></li>)}</ol> : <p className="note">Tidak ada.</p>}</section>
      <section className="panel"><h2>Peta Batch {b} · {org.short}</h2>
        <MapSVG origin={org} routes={list.map(c => { const r = B.routes[c.id]; return { color: c.color, pts: r.seq, doneN: r.seq.filter(o => ["sampai", "gagal"].includes(o.ship)).length, pos: started(c.id) && positions[c.id] ? positions[c.id] : null }; })} />
        <div className="legend"><span>■ {org.short}</span>{list.map(c => <span key={c.id}><span className="dot" style={{ background: c.color }} /> {c.name}</span>)}<span>Kotak grid ≈ 1 km</span></div>
        <p className="note">Titik alamat masih perkiraan per area. Setelah Google Maps aktif, titik dan waktu tempuh memakai data Google.</p></section></div>
  </>);
}

const canMulti = o => o.via === "lalamove" && !["jalan", "sampai", "gagal"].includes(o.ship) && !(o.llm && !["CANCELED", "REJECTED", "EXPIRED"].includes(o.llm.status));
const LLM_STATUS = { ASSIGNING_DRIVER: "Mencari driver", ON_GOING: "Driver menuju outlet", PICKED_UP: "Sedang diantar", COMPLETED: "Selesai", CANCELED: "Dibatalkan", REJECTED: "Ditolak", EXPIRED: "Kedaluwarsa" };
const VEH = { MOTORCYCLE: "Motor", SEDAN: "Mobil sedan", MPV: "Mobil MPV", VAN: "Van" }; // jenis lain di Jakarta truk/bak, tidak cocok untuk kue
const rp = n => "Rp " + Number(n || 0).toLocaleString("id-ID");
let svcP = null; // daftar kendaraan + opsi tambahan Lalamove, dimuat sekali untuk semua kotak
const loadSvc = () => (svcP ||= lalamove("services").catch(e => { svcP = null; throw e; }));
function useSvc(toast) { const [svc, setSvc] = useState(null); useEffect(() => { loadSvc().then(r => setSvc(r.services || [])).catch(e => toast(e.message)); }, []); return svc; }
// Opsi tambahan (tas thermal, pulang pergi, prioritas, …) sesuai jenis kendaraan + catatan untuk driver.
const SP_ID = { THERMAL_BAG_1: "Tas thermal", ROUND_TRIP: "Pulang pergi", WAITING_TIME_060MIN: "Waktu tunggu tambahan (s/d 1 jam)", DOOR_TO_DOOR_1DRIVER: "Antar sampai pintu (driver masuk/naik gedung)", TOLL_FEE_1: "Bayar tol dalam kota", LOADING_1HELPER: "Bantuan bongkar muat" };
function LlmOptions({ svc, type, sp, setSp, note, setNote, id }) {
  const list = (svc?.find(s => s.key === type)?.specials || []).filter(r => !/^TOLL_FEE_[2-9]/.test(r.name)); // tol luar kota tidak dipakai untuk kue
  return (<div className="llm-opt">
    {list.length > 0 && <fieldset><legend className="lbl">Opsi tambahan Lalamove</legend>{list.map(r => <label key={r.name} className="chk"><input type="checkbox" checked={sp.includes(r.name)} onChange={() => setSp(sp.includes(r.name) ? sp.filter(x => x !== r.name) : [...sp, r.name])} /> {SP_ID[r.name] || r.description}</label>)}</fieldset>}
    <input aria-label="Catatan untuk driver" id={id} placeholder="Catatan untuk driver, mis. lewat pintu belakang / lobby lt 8 / titip satpam" value={note} maxLength={300} onChange={e => setNote(e.target.value)} /></div>);
}
// Pesan Lalamove langsung dari sini: cek ongkir -> pesan -> cek status / batalkan.
function LalamoveBox({ o, toast, reload, org, act }) {
  const svc = useSvc(toast), [type, setType] = useState("MOTORCYCLE"), [q, setQ] = useState(null), [busy, setBusy] = useState(""), [st, setSt] = useState(null), [sp, setSp] = useState([]), [note, setNote] = useState("");
  const run = async (label, fn) => { setBusy(label); try { await fn(); } catch (e) { toast(e.message); } setBusy(""); };
  const live = o.llm && !["CANCELED", "REJECTED", "EXPIRED"].includes(o.llm.status);
  if (live) return (<div className="llm">
    <div><b>Lalamove</b> · {LLM_STATUS[(st || o.llm).status] || (st || o.llm).status}{o.llm.price ? ` · ${rp(o.llm.price)}` : ""}</div>
    {st?.driver && <div className="meta">Driver {st.driver.name} · {st.driver.plate} · <a href={`tel:${st.driver.phone}`}>{st.driver.phone}</a></div>}
    <div className="row"><button className="btn ghost sm" disabled={!!busy} onClick={() => run("s", async () => { setSt(await lalamove("status", { order_id: o.id })); reload(); })}>{busy === "s" ? "Memuat…" : "Cek status"}</button>
      {o.link && <a className="btn ghost sm" href={o.link} target="_blank" rel="noopener">Buka tracking</a>}
      {["ASSIGNING_DRIVER"].includes((st || o.llm).status) && <select aria-label="Tambah tip prioritas" value="" disabled={!!busy} onChange={e => { const v = +e.target.value; if (v && confirm(`Tambah tip prioritas ${rp(v)} supaya lebih cepat dapat driver? Biaya ini ikut terpotong.`)) run("t", async () => { await lalamove("priority", { order_id: o.id, amount: v }); toast(`Tip prioritas ${rp(v)} ditambahkan`); }); }}>
        <option value="">+ Tip prioritas…</option>{[5000, 10000, 15000, 20000].map(v => <option key={v} value={v}>{rp(v)}</option>)}</select>}
      {["ASSIGNING_DRIVER"].includes((st || o.llm).status) && <button className="btn ghost sm danger" disabled={!!busy} onClick={() => run("c", async () => { await lalamove("cancel", { order_id: o.id }); toast("Order Lalamove dibatalkan"); reload(); })}>Batalkan</button>}</div></div>);
  return (<div className="llm">
    <div className="row">
      <select aria-label={`Jenis kendaraan ${o.code}`} value={type} onChange={e => { setType(e.target.value); setSp([]); setQ(null); }}>
        {(svc?.filter(s => VEH[s.key]).length ? svc.filter(s => VEH[s.key]) : [{ key: "MOTORCYCLE" }]).map(s => <option key={s.key} value={s.key}>{VEH[s.key]}</option>)}</select>
      <button className="btn ghost sm" disabled={!!busy || o.lat == null} onClick={() => run("q", async () => setQ(await lalamove("quote", { order_id: o.id, service: type, special: sp, note })))}>{busy === "q" ? "Menghitung…" : "Cek ongkir"}</button>
      {q && <button className="btn primary sm" disabled={!!busy} onClick={() => run("b", async () => { const r = await lalamove("book", { order_id: o.id, service: type, quotation_id: q.quotation_id, sender_stop: q.sender_stop, recipient_stop: q.recipient_stop, note }); toast(`Lalamove dipesan · ${LLM_STATUS[r.status] || r.status}`); setQ(null); reload(); })}>{busy === "b" ? "Memesan…" : `Pesan ${rp(q.price)}`}</button>}</div>
    <LlmOptions svc={svc} type={type} sp={sp} setSp={v => { setSp(v); setQ(null); }} note={note} setNote={setNote} id={`llm-note-${o.id}`} />
    {o.lat == null ? <div className="meta">Tandai lokasinya di peta dulu (Edit pesanan) supaya ongkir bisa dihitung.</div>
      : <details className="llm-map"><summary>Cek titik di peta {/^pin:/.test(o.areaManual || "") ? "· titik tepat" : "· masih perkiraan dari alamat"}</summary>
        <PinMap origin={org} stops={[{ lat: o.lat, lng: o.lng, title: o.recipient }]} height={220} label={`Peta ${o.recipient}`} />
        <button className="btn ghost sm" onClick={() => act.edit(o)}>Ubah titik</button></details>}
    {q && <div className="meta">Ongkir {rp(q.price)}{q.distance?.value ? ` · ${(q.distance.value / 1000).toFixed(1)} km` : ""} · harga berlaku sampai {new Date(q.expires_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</div>}</div>);
}
// Dipesan di aplikasi Lalamove: cukup tempel Order ID -> link tracking diambil sendiri, status, foto bukti & WA ikut otomatis.
// Link share saja tetap bisa disimpan, tapi statusnya manual (Lalamove tidak mengabari order dari aplikasi).
function LinkLlm({ o, toast, reload, save }) {
  const [v, setV] = useState(""), [busy, setBusy] = useState(false), [ch, setCh] = useState(null);
  const id = v.trim(), isId = /^\d{8,}$/.test(id.replace(/[\s#-]/g, "")), isUrl = /^https:\/\/\S+$/.test(id);
  async function go(stop_id) {
    if (!isId) return isUrl ? save(o, { ext_link: id }, "Link disimpan. Supaya status, foto & WA otomatis, tempel Order ID-nya (angka), bukan link.") : toast("Isi Order ID Lalamove (angka panjang) atau link yang diawali https://");
    setBusy(true);
    try {
      const r = await lalamove("link", { order_id: o.id, llm_id: id, ...(stop_id && { stop_id }) });
      if (r.choose) setCh(r.choose);
      else { setCh(null); setV(""); toast(`${o.recipient} terhubung ke Lalamove · ${LLM_STATUS[r.status] || r.status}. Status, foto & WA sekarang otomatis.`); reload(); }
    } catch (e) { toast(e.message); }
    setBusy(false);
  }
  return (<div style={{ marginTop: 6 }}>
    <div className="row"><Pill s="pihak3">Lalamove</Pill>
      <input aria-label={`Order ID Lalamove ${o.code}`} placeholder="Tempel Order ID Lalamove (angka)" value={v} onChange={e => { setV(e.target.value); setCh(null); }} style={{ flex: 1, minWidth: 160 }} />
      <button className="btn ghost" disabled={busy || !id} onClick={() => go()}>{busy ? "Menghubungkan…" : isId ? "Hubungkan" : "Simpan"}</button></div>
    {ch && <label className="meta" style={{ display: "block", marginTop: 6 }}>Order ini berisi {ch.length} alamat. Pilih alamat untuk {o.recipient}:
      <select style={{ display: "block", marginTop: 4, maxWidth: "100%" }} value="" disabled={busy} onChange={e => e.target.value && go(e.target.value)}><option value="">Pilih alamat…</option>
        {ch.map((x, i) => <option key={x.stop_id} value={x.stop_id}>{i + 1}. {x.name ? x.name + " · " : ""}{x.address.slice(0, 70)}{x.used ? ` (sudah dipakai ${x.used})` : ""}</option>)}</select></label>}
    <div className="meta" style={{ marginTop: 4 }}>Pesan di aplikasi Lalamove? Cukup tempel <b>Order ID</b>-nya (angka di detail pesanan): link tracking, status, foto & WA otomatis.
      {o.link && <> Link tersimpan: <a href={o.link} target="_blank" rel="noopener">buka</a> (status masih manual).</>}</div></div>);
}

// Simpan link tracking. Link dashboard AnterAja (bisnis.anteraja.id/order-details/<resi>) berisi nomor resi: resinya ikut dipasang supaya status otomatis.
async function saveLink(o, v, save, toast, reload) {
  const t = (v || "").trim();
  if (t && !/^https:\/\/\S+$/.test(t)) return toast("Link harus diawali https://");
  await save(o, { ext_link: t || null }, t ? "Link tracking disimpan" : "Link dihapus");
  const m = isAA(o.via) && !o.awb && t.match(/anteraja\.id\/\S*?(\d{10,20})/);
  if (!m) return;
  try { const r = await anteraja("link", { order_id: o.id, waybill: m[1] }); toast(`Resi ${m[1]} ikut dipasang. ${AA_OUT(r)}`); } catch (e) { toast(`Link disimpan, resi ${m[1]} belum terpasang: ${e.message}`); }
  reload();
}
function ExtRow({ o, save, toast, reload, act, org, checked, onCheck }) {
  const [v, setV] = useState(o.link), llmLive = o.llm && !["CANCELED", "REJECTED", "EXPIRED"].includes(o.llm.status);
  return (<li>{onCheck ? <input type="checkbox" className="ext-chk" checked={checked} onChange={onCheck} aria-label={`Gabungkan ${o.recipient} ke 1 driver Lalamove`} /> : <span className="num" style={{ background: "var(--ext)" }}>↗</span>}<div><div className="addr">{o.recipient}</div><div className="meta">{o.address}</div>
    {o.via === "lalamove" ? !llmLive && <LinkLlm o={o} toast={toast} reload={reload} save={save} /> : <div className="row" style={{ marginTop: 6 }}><Pill s="pihak3">{VIA[o.via]}</Pill><input type="url" aria-label={`Link tracking ${o.code}`} placeholder={`Tempel link tracking ${VIA[o.via]}`} value={v} onChange={e => setV(e.target.value)} style={{ flex: 1, minWidth: 140 }} />
      <button className="btn ghost" onClick={() => saveLink(o, v, save, toast, reload)}>Simpan</button></div>}
    {!o.llm && !["jalan", "sampai", "gagal"].includes(o.ship) && <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => act.edit(o)}>Edit pesanan</button>}
    {isAA(o.via) && <AwbBox o={o} toast={toast} reload={reload} />}
    {o.via === "lalamove" && <LalamoveBox o={o} toast={toast} reload={reload} org={org} act={act} />}</div><span /></li>);
}

// AnterAja: tempel nomor resi -> status & nama penerima diambil otomatis (dicek ulang tiap 10 menit).
const isAA = via => /anter\s*aja/i.test(VIA[via] || "");
const AA_OUT = r => !r.found ? "Resi tersimpan. AnterAja belum punya riwayat untuk resi ini; dicek lagi otomatis tiap 10 menit." : `AnterAja: ${r.msg || "kode " + r.code}`;
function AwbBox({ o, toast, reload }) {
  const [v, setV] = useState(o.awb || ""), [busy, setBusy] = useState(false);
  const run = async (action, extra) => { setBusy(true); try { const r = await anteraja(action, { order_id: o.id, ...extra }); toast(action === "unlink" ? "Resi dilepas" : AA_OUT(r)); await reload(); } catch (e) { toast("Gagal: " + e.message); } setBusy(false); };
  return (<div style={{ marginTop: 6 }}><div className="row">
    <input aria-label={`Nomor resi AnterAja ${o.code}`} placeholder="Tempel nomor resi AnterAja" value={v} onChange={e => setV(e.target.value)} style={{ flex: 1, minWidth: 140 }} />
    <button className="btn ghost" disabled={busy || !v.trim()} onClick={() => run(v.trim().toUpperCase() === o.awb ? "sync" : "link", { waybill: v })}>{busy ? "Mengecek…" : v.trim().toUpperCase() === o.awb ? "Cek status" : "Hubungkan"}</button>
    {o.awb && <button className="btn ghost sm danger" disabled={busy} onClick={() => confirm("Lepas resi dari pesanan ini?") && run("unlink")}>Lepas</button>}</div>
    {o.awb && <div className="meta" style={{ marginTop: 4 }}>Resi <span className="mono">{o.awb}</span> · {o.awbMsg || "menunggu kabar dari AnterAja"}</div>}</div>);
}
// Tempel banyak resi sekaligus: satu baris = kode pesanan + nomor resi, urutan bebas (dipisah tab, spasi, koma, titik koma, atau |).
// Resi = angka 10-20 digit (atau link dashboard AnterAja yang berisi resi); sisanya kode pesanan (GD…).
const awbIn = s => (s.match(/anteraja\.id\/\S*?(\d{10,20})/) || [, s])[1];
const pairOf = x => { const w = x.find(s => /^\d{10,20}$/.test(s)) ?? x[x.length - 1], c = x.find(s => s !== w && /^GD/i.test(s)) ?? x.find(s => s !== w); return { code: c, waybill: w }; };
function AwbBulk({ toast, reload }) {
  const [t, setT] = useState(""), [busy, setBusy] = useState(false), [res, setRes] = useState(null);
  const pairs = t.split(/\n/).map(l => l.trim().split(/[\t,;| ]+/).filter(Boolean).map(awbIn)).filter(x => x.length >= 2).map(pairOf);
  async function go() { setBusy(true); try { const r = await anteraja("bulk", { pairs }); setRes(r); toast(`${r.saved} resi tersimpan`); if (r.saved) { setT(""); await reload(); } } catch (e) { toast("Gagal: " + e.message); } setBusy(false); }
  return (<details className="panel" style={{ margin: "10px 0", padding: "10px 14px" }}><summary><b>Tempel resi AnterAja massal</b></summary>
    <p className="note">Satu baris = <b>kode pesanan</b> dan <b>nomor resi</b> (urutan bebas, boleh salin dari Excel, boleh pakai link dashboard AnterAja). Contoh: <span className="mono">GD202612160001 10001234567890</span>. Status dicek otomatis tiap 10 menit.</p>
    <textarea aria-label="Daftar kode pesanan dan nomor resi" rows={5} value={t} onChange={e => setT(e.target.value)} style={{ width: "100%" }} placeholder={"GD202612160001\t10001234567890\nGD202612160002\t10001234567891"} />
    <div className="row" style={{ marginTop: 6 }}><button className="btn primary" disabled={busy || !pairs.length} onClick={go}>{busy ? "Menyimpan…" : `Simpan ${pairs.length} resi`}</button></div>
    {res && (res.missing.length > 0 || res.bad.length > 0) && <div className="banner warn" style={{ marginTop: 8 }}>{res.missing.length > 0 && <>Kode pesanan tidak ditemukan: {res.missing.join(", ")}. </>}{res.bad.length > 0 && <>Baris bermasalah: {res.bad.join(", ")}.</>}</div>}</details>);
}

// Resi yang dikirim AnterAja (webhook) tapi belum ketemu pesanannya. Membuka daftar ini sekaligus mencoba menyambungkan lagi.
export function AwbPending({ toast, reload }) {
  const [list, setList] = useState([]), [busy, setBusy] = useState(false), [all, setAll] = useState(false);
  async function load(manual) {
    setBusy(true);
    try { const r = await anteraja("pending"); setList(r.list || []); if (r.linked) { toast(`${r.linked} resi AnterAja tersambung otomatis`); reload(); } else if (manual) toast(r.list?.length ? "Masih belum ketemu pesanannya" : "Semua resi sudah tersambung"); }
    catch (e) { if (manual) toast("Gagal: " + e.message); }
    setBusy(false);
  }
  useEffect(() => { load(false); }, []);
  async function hide(w) { try { await anteraja("dismiss", { waybill: w }); setList(l => l.filter(x => x.waybill !== w)); toast(`Resi ${w} disembunyikan`); } catch (e) { toast("Gagal: " + e.message); } }
  if (!list.length) return null;
  return (<div className="banner warn" style={{ margin: "10px 0", display: "block" }}>
    <b>Resi AnterAja belum nyambung · {list.length}</b>
    <p className="note" style={{ margin: "4px 0 8px" }}>AnterAja sudah mengirim resi ini, tapi kode pesanannya belum ada di sistem. Upload pesanannya (resi nyambung sendiri) atau tempel resinya di pesanan yang benar.</p>
    <ul style={{ margin: 0, paddingLeft: 18 }}>{(all ? list : list.slice(0, 5)).map(x => <li key={x.waybill} style={{ marginBottom: 4 }}>
      <span className="mono">{x.waybill}</span> · {x.booking_id ? <b>{x.booking_id}</b> : "tanpa kode"} · <span className="meta">{x.msg || `status ${x.code ?? "-"}`} · {new Date(x.at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
      {" "}<button type="button" className="btn ghost sm" onClick={() => navigator.clipboard?.writeText(x.waybill).then(() => toast("Resi disalin"), () => toast(x.waybill))}>Salin resi</button>
      {" "}<button type="button" className="btn ghost sm" onClick={() => confirm(`Sembunyikan resi ${x.waybill} dari daftar ini? (mis. resi uji / bukan pesanan Exquise)`) && hide(x.waybill)}>Sembunyikan</button></li>)}</ul>
    {list.length > 5 && <button type="button" className="btn ghost sm" style={{ marginTop: 6, marginRight: 6 }} onClick={() => setAll(v => !v)}>{all ? "Tampilkan 5 saja" : `Lihat semua (${list.length})`}</button>}
    <button type="button" className="btn ghost sm" style={{ marginTop: 6 }} disabled={busy} onClick={() => load(true)}>{busy ? "Mencocokkan…" : "Cocokkan ulang"}</button></div>);
}

// 1 driver Lalamove ke banyak alamat: Lalamove menyusun urutan searah (isRouteOptimized), satu ongkir total.
function LalamoveMulti({ list, origins, toast, reload, done }) {
  const svc = useSvc(toast), [type, setType] = useState("MOTORCYCLE"), [q, setQ] = useState(null), [busy, setBusy] = useState(""), [sp, setSp] = useState([]), [note, setNote] = useState("");
  const run = async (label, fn) => { setBusy(label); try { await fn(); } catch (e) { toast(e.message); } setBusy(""); };
  const ids = list.map(o => o.id), org = origins[list[0].origin], mixed = new Set(list.map(o => o.origin)).size > 1;
  const km = q?.distance?.value ? q.distance.value / 1000 : null, eta = km != null ? Math.round(km / 22 * 60 + list.length * 8) : null; // shortcut: kecepatan rata-rata 22 km/jam + 8 menit per alamat, ganti ke data Lalamove kalau tersedia
  const by = Object.fromEntries(list.map(o => [o.id, o]));
  return (<div className="llm llm-multi"><div><b>1 driver Lalamove · {list.length} alamat</b>{mixed ? " · beda outlet, tidak bisa digabung" : ` · dari ${org.short}`}</div>
    <div className="row"><select aria-label="Jenis kendaraan gabungan" value={type} onChange={e => { setType(e.target.value); setSp([]); setQ(null); }}>{Object.entries(VEH).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      <button className="btn ghost sm" disabled={!!busy || mixed} onClick={() => run("q", async () => setQ(await lalamove("quote_multi", { order_ids: ids, service: type, special: sp, note })))}>{busy === "q" ? "Menghitung…" : "Cek ongkir & rute"}</button>
      {q && <button className="btn primary sm" disabled={!!busy} onClick={() => run("b", async () => { const r = await lalamove("book_multi", { order_ids: ids, service: type, quotation_id: q.quotation_id, sender_stop: q.sender_stop, stops: q.stops, note }); toast(`Lalamove dipesan · ${list.length} alamat · ${LLM_STATUS[r.status] || r.status}`); setQ(null); done(); reload(); })}>{busy === "b" ? "Memesan…" : `Pesan 1 driver ${rp(q.price)}`}</button>}
      <button className="btn ghost sm" onClick={done}>Batal pilih</button></div>
    <LlmOptions svc={svc} type={type} sp={sp} setSp={v => { setSp(v); setQ(null); }} note={note} setNote={setNote} id="llm-note-multi" />
    {q && <>
      <div className="llm-sum"><div><span className="lbl">Total ongkir</span><b>{rp(q.price)}</b></div><div><span className="lbl">Jarak rute</span><b>{km != null ? `${km.toFixed(1)} km` : "-"}</b></div>
        <div><span className="lbl">Perkiraan selesai</span><b>{eta != null ? `± ${eta} menit` : "-"}</b></div><div><span className="lbl">Rata-rata / alamat</span><b>{rp(Math.round(q.price / list.length))}</b></div></div>
      <ol className="llm-seq">{q.stops.map((s, i) => <li key={s.stop_id}><b>{i + 1}.</b> {s.recipient} <span className="meta">· {by[s.order_id]?.address}</span></li>)}</ol>
      <PinMap origin={org} stops={q.stops.map(s => ({ lat: s.lat, lng: s.lng, title: s.recipient }))} height={260} label="Peta urutan antar Lalamove" />
      <p className="note">Urutan disusun Lalamove supaya searah. Harga berlaku sampai {new Date(q.expires_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}. Garis di peta = urutan, bukan jalur jalan persis.</p></>}</div>);
}
