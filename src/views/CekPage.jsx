import { useState } from "react";
import { Logo, Field } from "../components/ui.jsx";
import { sb } from "../lib/api.js";
import { dmy } from "../lib/logic.js";
import { GroupList } from "./TrackGroup.jsx";

// /cek (dan halaman depan domain track): tanpa login. Isi nama pemesan + nama penerima -> kiriman 30 hari terakhir yang cocok.
export default function CekPage() {
  const [f, setF] = useState({ sender: "", recipient: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [list, setList] = useState(null);
  async function cek(e) {
    e.preventDefault(); setBusy(true); setErr("");
    const { data, error } = await sb.rpc("track_lookup", { p_sender: f.sender, p_recipient: f.recipient });
    setBusy(false);
    if (error || data?.error) return setErr(data?.error || "Gagal memeriksa. Coba lagi sebentar.");
    setList(data.orders);
  }
  const gk = o => o.ship_date + "|" + o.sender, keys = list ? [...new Set(list.map(gk))] : [];
  return (<div style={{ minHeight: "100%", background: "var(--bg)" }}><div className="pubhead"><Logo h={72} /></div>
    <div className="public"><div className="stack trackpage">
      {!list ? <section className="panel fadeup"><h1 style={{ fontSize: 22 }}>Cek pengiriman</h1>
        <p className="sub">Masukkan nama pemesan dan nama penerima seperti saat memesan. Cukup satu kata dari tiap nama, misalnya "Sari" dan "Budi". Kiriman 30 hari terakhir akan tampil.</p>
        <form className="form" onSubmit={cek} style={{ marginTop: 12 }}>
          <Field id="c-nm" full label="Nama pemesan"><input id="c-nm" autoComplete="off" placeholder="Nama pemesan atau perusahaan" value={f.sender} onChange={e => setF({ ...f, sender: e.target.value })} required /></Field>
          <Field id="c-rc" full label="Nama penerima"><input id="c-rc" autoComplete="off" placeholder="Nama yang dikirimi" value={f.recipient} onChange={e => setF({ ...f, recipient: e.target.value })} required /></Field>
          {err && <p className="ferr full" role="alert">{err}</p>}
          <button className="btn primary big full" disabled={busy}>{busy ? "Memeriksa…" : "Cek pengiriman"}</button></form></section>
      : <>{keys.map(k => { const g = list.filter(o => gk(o) === k);
          return <GroupList key={k} list={g} title={`Kiriman ${dmy(g[0].ship_date)}`} sub={`${g.length} penerima · dari ${g[0].sender}`} />; })}
        <button className="btn ghost" onClick={() => { setList(null); setF({ sender: "", recipient: "" }); }}>Cek nama lain</button></>}
      <p className="note" style={{ textAlign: "center" }}>Data dijaga: tanpa nama pemesan dan nama penerima yang cocok, kiriman tidak ditampilkan.</p>
    </div></div></div>);
}
