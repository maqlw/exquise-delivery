import { useEffect, useState } from "react";
import MapSVG from "../components/MapSVG.jsx";
import { Pill, Phone, Empty, Timeline, StatusPill, Search } from "../components/ui.jsx";
import { HistoryList, WaBubbles } from "../components/OrderModals.jsx";
import { VIA, status, hhmm, dmy, fmtTime, km, minutes, TUNE } from "../lib/logic.js";
import { trackUrl, addressHistory, waLogs, attempts, searchOrders, sb, TRACK } from "../lib/api.js";
const rp = n => n == null ? "–" : "Rp " + Number(n).toLocaleString("id-ID");


export const copy = (text, toast) => navigator.clipboard?.writeText(text).then(() => toast("Link disalin"), () => toast("Salin manual: " + text));

function courierInfo(P, couriers, routes, o) {
  for (const c of couriers) for (const b of [1, 2, 3]) { const r = P[c.origin_id]?.[b]?.routes[c.id];
    if (r?.seq.includes(o)) return { c, b, r, route: routes.find(x => x.courier_id === c.id && x.batch === b) }; }
  return {};
}

function Detail({ o, ctx }) {
  const { P, couriers, routes, positions, origins, toast, act, setUi, ui, readOnly } = ctx; // readOnly = pantau internal tanpa login
  const [hist, setHist] = useState([]), [wa, setWa] = useState([]), [tries, setTries] = useState([]);
  useEffect(() => { if (readOnly) return; addressHistory(o.id).then(setHist).catch(() => {}); waLogs(o.id).then(setWa).catch(() => {}); attempts(o.id).then(setTries).catch(() => {}); }, [o.id, o.ship]);
  const [grp, setGrp] = useState(null); // link grup kalau pemesan ini sudah jadi pesanan grup
  useEffect(() => { setGrp(null); if (o.phoneSender && !readOnly) sb.from("order_groups").select("token").eq("sender_phone", o.phoneSender).eq("ship_date", o.ymd).maybeSingle().then(({ data }) => data && setGrp(`${TRACK}/g/${data.token}`)); }, [o.id]);
  const s = status(o), info = courierInfo(P, couriers, routes, o), started = info.route?.started_at && !info.route?.finished_at, pos = started ? positions[info.c.id] : null;
  let eta = info.r ? info.r.eta[o.code] : null, ahead = 0;
  if (s === "jalan" && pos) { let m = 0, p = pos;
    for (const q of info.r.seq.filter(x => x.ship === "jalan")) { m += minutes(km(p, q), info.b); if (q === o) break; m += TUNE.stop; p = q; ahead++; }
    const now = new Date(); eta = now.getHours() * 60 + now.getMinutes() + m; }
  const sent = ["jalan", "sampai", "gagal"].includes(o.ship);
  const steps = [
    ["Pesanan dikonfirmasi", dmy(o.ymd), "done"],
    ["Kue dikemas, rute disusun", info.c ? `Kurir ${info.c.name} · Batch ${info.b}` : o.via !== "internal" ? `Lewat ${VIA[o.via]}` : "Menunggu rute", sent || o.ship === "siap" ? "done" : "now"],
    ["Kurir berangkat", o.sentAt ? `Jam ${fmtTime(o.sentAt)}` : "", sent ? "done" : ""],
    ["Dalam perjalanan", s === "jalan" ? (pos ? (ahead ? `${ahead} pengiriman lagi sebelum pesanan ini` : "Tujuan berikutnya kurir") : "Kurir menuju alamat") : "", s === "jalan" ? "now" : ["sampai", "gagal"].includes(s) ? "done" : ""],
    s === "gagal" ? ["Gagal kirim", o.failReason || "", "fail"] : ["Pesanan sampai", o.doneAt ? `Jam ${fmtTime(o.doneAt)} · diterima ${o.receivedBy} (${o.receivedRel})` : "", s === "sampai" ? "done" : ""],
  ];
  const info2 = [["Kode", <span className="mono">{o.code}</span>], ["Pemesan", <>{o.sender}{o.phoneSender && <> · <span className="mono">{o.phoneSender}</span></>}</>],
    ["Penerima", <>{o.recipient}{o.phone ? <> · <span className="mono">{o.phone}</span></> : " · tanpa No HP"}</>], ["Alamat", o.address], ["Item", o.item],
    ...(o.notes ? [["Wording", o.notes]] : []), ["Kiriman", info.c ? `Kurir ${info.c.name} · Batch ${info.b}` : VIA[o.via]], ...(o.deadline != null ? [["Request jam", hhmm(o.deadline)]] : []),
    ...(o.awb ? [["Resi", <><span className="mono">{o.awb}</span>{o.awbMsg && <div className="meta">{o.awbMsg}</div>}</>]] : []),
    ...(o.receivedBy ? [["Diterima oleh", <>{o.receivedBy} <Pill s="ok">{o.receivedRel}</Pill></>]] : [])];
  const link = trackUrl(o.token);
  return (<>
    <button className="btn ghost sm only-m" onClick={() => setUi({ ...ui, lacak: null })}>← Daftar pesanan</button>
    <section className="panel"><div className="row between"><div><h2>{o.recipient}</h2><p className="sub">{o.item} · dari {o.sender}</p></div><StatusPill o={o} /></div>
      {s === "jalan" ? <div className="etabig">{eta != null ? hhmm(eta) : "–"} <small>perkiraan tiba</small></div>
        : s === "sampai" ? <div className="etabig" style={{ color: "var(--ok)" }}>Sampai</div> : s === "gagal" ? <div className="etabig" style={{ color: "var(--bad)" }}>Gagal kirim</div>
        : <div className="etabig">{eta != null ? hhmm(eta) : "–"} <small>rencana tiba</small></div>}
      <Timeline steps={steps} />
      {!readOnly && <div className="row"><button className="btn primary sm" onClick={() => act.update(o)}>Update</button><button className="btn ghost sm" onClick={() => act.edit(o)}>Edit</button></div>}</section>
    <section className="panel"><h2>Informasi pesanan</h2><dl className="info">{info2.map(([k, v]) => [<dt key={k + "t"}>{k}</dt>, <dd key={k + "d"}>{v}</dd>])}</dl>
      {(o.proof || o.proofBefore) && <div><div className="lbl">Foto bukti</div><div className="proofs">{[["Foto sebelum diserahkan", o.proofBefore, o.beforeArchived], ["Foto penerima", o.proof, o.archived]].filter(x => x[1]).map(([t, u, arc]) =>
        <figure key={t}><a href={u} target="_blank" rel="noopener">{arc ? "Buka arsip di Google Drive ↗" : <img className="proof" src={u} alt={t} />}</a><figcaption className="meta">{t}</figcaption></figure>)}</div></div>}
      <div><div className="lbl">Link lacak</div><div className="linkbox"><code>{link}</code><button className="btn ghost sm" onClick={() => copy(link, toast)}>Salin link</button></div>
      {grp && <div><div className="lbl">Link grup · semua kiriman dari {o.sender}</div><div className="linkbox"><code>{grp}</code><button className="btn ghost sm" onClick={() => copy(grp, toast)}>Salin link</button></div></div>}
        {!o.phone && <p className="note" style={{ marginTop: 6 }}>Penerima tidak punya No HP. Bagikan link ini manual ke nomor yang ada.</p>}</div>
      {o.via !== "internal" && o.via !== "pickup" && (o.link ? <a className="btn primary" href={o.link} target="_blank" rel="noopener">Lacak driver di {VIA[o.via]}</a> : <div className="banner warn">Link tracking {VIA[o.via]} belum ditempel di Dispatch.</div>)}</section>
    {o.lat != null && <section className="panel"><h2>Posisi kurir</h2>
      <MapSVG origin={origins[o.origin]} routes={[{ color: info.c?.color || "var(--accent)", pts: [o], pos: s === "jalan" ? pos : null }]} label={false} title="Posisi kurir dan alamat tujuan" />
      <p className="note">{s === "jalan" && pos ? `Titik hitam = posisi kurir, terakhir diperbarui ${fmtTime(pos.updated_at)}.` : "Posisi kurir tampil saat pesanan dalam perjalanan."} Alamat penerima lain tidak pernah ditampilkan ke customer.</p></section>}
    {tries.length > 0 && <section className="panel"><h2>Riwayat kirim gagal & kirim ulang</h2>
      <div className="tablewrap"><table className="rtable ltable"><thead><tr><th>Tanggal gagal</th><th>Kiriman</th><th>Alasan</th><th>Biaya</th><th>Kirim ulang</th></tr></thead><tbody>
        {tries.map(t => <tr key={t.id}><td data-label="Tanggal gagal">{dmy(t.ship_date)}</td><td data-label="Kiriman">{t.courier_name ? `Kurir ${t.courier_name}` : VIA[t.via] || t.via}{t.llm_order_id && <div className="meta mono">{t.llm_order_id}</div>}</td>
          <td data-label="Alasan">{t.fail_reason || "-"}<div className="meta">{t.address}</div></td><td data-label="Biaya" className="mono">{rp(t.cost)}</td><td data-label="Kirim ulang">{dmy(t.new_date)}</td></tr>)}</tbody></table></div>
      <p className="note">Total biaya kirim yang gagal: <b>{rp(tries.reduce((a, t) => a + (t.cost || 0), 0))}</b> · {tries.length}× kirim ulang</p></section>}
    {hist.length > 0 && <section className="panel"><h2>Riwayat perubahan alamat</h2><HistoryList items={hist} /></section>}
    {wa.length > 0 && <section className="panel"><h2>Riwayat WhatsApp</h2><div className="wa"><WaBubbles logs={wa} /></div></section>}
  </>);
}

export default function Lacak(ctx) {
  const { orders, P, couriers, routes, ui, setUi } = ctx;
  // Pencarian menembus semua tanggal. Pantau internal tanpa login memberi ctx.search sendiri (lewat token).
  const [more, setMore] = useState([]), key = ui.q.trim();
  useEffect(() => {
    if (key.length < 3) return setMore([]);
    const t = setTimeout(() => (ctx.search || searchOrders)(key).then(setMore).catch(() => setMore([])), 300);
    return () => clearTimeout(t);
  }, [key]);
  if (!orders.length) return <Empty title="Belum ada pengiriman" desc={ctx.readOnly ? "Belum ada pesanan di tanggal ini." : "Upload file Excel atau tambah pesanan manual dulu."}>{!ctx.readOnly && <a className="btn primary" href="#upload">Ke Data pengiriman</a>}</Empty>;
  const sel = orders.find(o => o.id === ui.lacak), q = ui.q.toLowerCase();
  const here = orders.filter(o => !q || (o.code + " " + o.recipient + " " + o.sender + " " + (o.phone || "")).toLowerCase().includes(q));
  const rows = [...here, ...more.filter(o => !orders.some(x => x.id === o.id))];
  // Pesanan di tanggal lain: pindah ke tanggalnya dulu supaya rute, kurir, dan posisinya ikut termuat.
  const open = async o => { if (!orders.some(x => x.id === o.id)) { await ctx.reload(o.ymd); ctx.toast(`Pindah ke tanggal kirim ${dmy(o.ymd)}`); } setUi({ ...ui, lacak: o.id }); };
  return (<>
    <h1>Lacak pesanan</h1><p className="sub">Cari pesanan, lalu klik untuk melihat alurnya, posisi kurir, dan detail lainnya. Pencarian (minimal 3 huruf) mencakup semua tanggal.</p>
    <div className={`lacak ${sel ? "has-sel" : ""}`}>
      <section className="panel list"><Search value={ui.q} onChange={v => setUi({ ...ui, q: v })} placeholder="Cari kode, penerima, pemesan, atau No HP" />
        <div className="tablewrap"><table className="rtable ltable"><thead><tr><th>Kode</th><th>Penerima</th><th>Pemesan</th><th>Status</th><th>Kiriman</th></tr></thead><tbody>
          {rows.map(o => { const info = courierInfo(P, couriers, routes, o); return (
            <tr key={o.id} className={sel === o ? "sel" : ""} tabIndex={0} aria-label={`Lihat ${o.recipient}`} onClick={() => open(o)} onKeyDown={e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open(o))}>
              <td data-label="Kode"><span className="mono">{o.code}</span><div className="meta">{dmy(o.ymd)}</div></td><td data-label="Penerima"><div className="addr">{o.recipient}</div><Phone p={o.phone} /></td>
              <td data-label="Pemesan">{o.sender}</td><td data-label="Status"><StatusPill o={o} /></td><td data-label="Kiriman">{info.c ? info.c.name : VIA[o.via]}</td></tr>); })}
          {!rows.length && <tr><td colSpan="5" className="meta">Tidak ada pesanan yang cocok.</td></tr>}</tbody></table></div>
        {more.length === 100 && <p className="note">Hasil dari tanggal lain dibatasi 100 pesanan terbaru. Perjelas kata kuncinya kalau belum ketemu.</p>}</section>
      <div className="detail stack">{sel ? <Detail o={sel} ctx={ctx} key={sel.id} /> : <section className="panel empty"><h2>Pilih pesanan</h2><p className="sub">Klik salah satu baris di daftar untuk melihat detailnya.</p></section>}</div>
    </div>
  </>);
}
