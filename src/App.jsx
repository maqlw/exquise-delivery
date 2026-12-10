import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as api from "./lib/api.js";
import { plan, status, todayYmd, dmy } from "./lib/logic.js";
import { useToast, Logo, Modal } from "./components/ui.jsx";
import { WilList } from "./components/AreaPicker.jsx";
import HomeRequests from "./components/HomeRequests.jsx";
import { WaAlert } from "./components/WhatsApp.jsx";
import { OrderForm, UpdateChoice, SampaiForm, FailForm, ConfirmDelete, WaResult } from "./components/OrderModals.jsx";
import Login from "./views/Login.jsx";
import Dashboard from "./views/Dashboard.jsx";
import Upload from "./views/Upload.jsx";
import Dispatch from "./views/Dispatch.jsx";
import CourierAdmin from "./views/CourierAdmin.jsx";
import Lacak from "./views/Lacak.jsx";
import CourierScreen from "./views/CourierScreen.jsx";
import TrackPublic from "./views/TrackPublic.jsx";
import TrackGroup from "./views/TrackGroup.jsx";
import CekPage from "./views/CekPage.jsx";
import InternalTrack from "./views/InternalTrack.jsx";
import { ChangePassword, ROLE } from "./views/Accounts.jsx";
import Report from "./views/Report.jsx";
import Settings from "./views/Settings.jsx";
import Billing, { ServiceBanner } from "./views/Billing.jsx";
import ProviderApp from "./views/ProviderApp.jsx";
import InvoicePage from "./views/InvoicePage.jsx";

const VIEWS = { dashboard: Dashboard, upload: Upload, dispatch: Dispatch, kurir: CourierAdmin, lacak: Lacak, laporan: Report, tagihan: Billing, pengaturan: Settings };
const NAV = [
  ["dashboard", "Dashboard", <path key="i" d="M3 11 12 3l9 8v10h-6v-6H9v6H3V11Z" fill="currentColor" />],
  ["upload", "Data pengiriman", <path key="i" d="M12 16V4m0 0-5 5m5-5 5 5M4 20h16" fill="none" stroke="currentColor" strokeWidth="2" />],
  ["dispatch", "Dispatch", <g key="i" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" /></g>],
  ["kurir", "Kurir", <g key="i" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></g>],
  ["lacak", "Lacak pesanan", <g key="i" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></g>],
  ["laporan", "Laporan", <path key="i" d="M4 20V10m6 10V4m6 16v-7m4 7H2" fill="none" stroke="currentColor" strokeWidth="2" />],
  ["tagihan", "Tagihan", <g key="i" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6" /></g>],
  ["pengaturan", "Pengaturan", <g key="i" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10 2.1 2.1M4.9 19.1 7 17m10-10 2.1-2.1" /></g>],
];
const useHash = () => { const [h, setH] = useState(location.hash.slice(1)); useEffect(() => { const f = () => setH(location.hash.slice(1)); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []); return h; };


export default function App() {
  const track = location.pathname.match(/^\/(?:lacak|l)\/([A-Za-z0-9]+)/), grp = location.pathname.match(/^\/g\/([A-Za-z0-9]+)/);
  const pub = location.hostname.startsWith("track."); // domain share: hanya halaman publik, tanpa login
  const invoice = !pub && location.pathname.match(/^\/invoice\/([A-Za-z0-9]+)/), provider = !pub && /^\/penyedia\/?$/.test(location.pathname);
  const pantau = location.pathname.match(/^\/(?:p|pantau)\/([A-Za-z0-9]{8,32})\/?$/); // pantau internal tanpa login
  const [session, setSession] = useState(undefined), [role, setRole] = useState(null), [me, setMe] = useState(null);
  useEffect(() => {
    if (track || grp || invoice || provider || pantau) return;
    api.sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = api.sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) { setRole(null); return; }
    (async () => {
      const { data: staff } = await api.sb.rpc("my_staff"); // pemilik / admin / cs
      if (staff) { setMe(staff); return setRole(staff.active ? "admin" : "off"); }
      const { data: kurir } = await api.sb.rpc("my_courier_id");
      setRole(kurir ? "kurir" : "none");
    })();
  }, [session?.user?.id]);
  if (track) return <TrackPublic token={track[1]} />;
  if (pantau) return <InternalTrack token={pantau[1]} />;
  if (invoice) return <InvoicePage token={invoice[1]} />;
  if (provider) return <ProviderApp />;
  if (grp) return <TrackGroup token={grp[1]} />;
  if (pub || /^\/cek\/?$/.test(location.pathname)) return <CekPage />;
  if (session === undefined || (session && !role)) return <div className="login"><span className="spin" aria-label="Memuat" /></div>;
  if (!session) return <Login />;
  if (role === "kurir") return <CourierScreen />;
  if (role === "off") return <div className="login"><section className="panel"><h1>Akun dinonaktifkan</h1><p className="sub">Hubungi pemilik atau admin Exquise.</p><button className="btn primary" onClick={() => api.sb.auth.signOut()}>Keluar</button></section></div>;
  if (me?.must_change_pw) return <ChangePassword forced onDone={() => setMe({ ...me, must_change_pw: false })} />;
  if (role === "none") return <div className="login"><section className="panel"><h1>Akun belum punya akses</h1><p className="sub">Akun ini belum terdaftar sebagai admin atau kurir. Hubungi admin Exquise.</p><button className="btn primary" onClick={() => api.sb.auth.signOut()}>Keluar</button></section></div>;
  return <Admin email={session.user.email} me={me} />;
}

const CS_VIEWS = ["dashboard", "lacak"]; // CS hanya melihat & melacak
function Admin({ email, me }) {
  const hash = useHash(), nav = me.role === "cs" ? NAV.filter(n => CS_VIEWS.includes(n[0])) : NAV, view = VIEWS[hash] && nav.some(n => n[0] === hash) ? hash : "dashboard", View = VIEWS[view];
  const [toastEl, toast] = useToast();
  // Arah transisi halaman: menu ke bawah/kanan = masuk dari kanan, sebaliknya dari kiri.
  const order = nav.map(n => n[0]), prev = useRef(view), dir = order.indexOf(view) >= order.indexOf(prev.current) ? "swap-r" : "swap-l";
  useEffect(() => { prev.current = view; }, [view]);
  const [master, setMaster] = useState(null), [day, setDay] = useState(null), [date, setDate] = useState(null), [dates, setDates] = useState([]);
  // Menu samping bisa dilipat jadi ikon saja (laptop), diingat per browser.
  const [mini, setMini] = useState(() => { try { return localStorage.getItem("side-mini") === "1"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("side-mini", mini ? "1" : "0"); } catch { /* mode privat */ } requestAnimationFrame(() => dispatchEvent(new Event("resize"))); }, [mini]);
  const [ui, setUi] = useState({ origin: "ck", batch: 1, filter: "all", lacak: null, q: "" });
  const [modal, setModal] = useState(null), [wa, setWa] = useState(null), [svc, setSvc] = useState(null);
  useEffect(() => { api.serviceStatus().then(setSvc).catch(() => {}); }, []); // status langganan: aktif / tenggang / nonaktif
  // Status WhatsApp Gateway: kuota, kedaluwarsa, terhubung. Dimuat sekali, bisa dicek ulang dari Dashboard/Pengaturan.
  const reloadWa = useCallback(() => api.fonnteApi("status").then(setWa).catch(e => setWa({ ok: false, reason: e.message })), []);
  useEffect(() => { reloadWa(); }, [reloadWa]);
  const reload = useCallback(async (d = date) => {
    try {
      const [m, ds] = await Promise.all([api.loadMaster(), api.shipDates()]);
      const pick = d || (ds.includes(todayYmd()) ? todayYmd() : ds[0] || todayYmd());
      const dd = await api.loadDay(pick); // tanggal & datanya diganti bersamaan, supaya judul tidak sempat menampilkan data tanggal lain
      setMaster(m); setDates(ds); setDate(pick); setDay(dd);
    } catch (e) { toast("Gagal memuat data: " + e.message); }
  }, [date, toast]);
  useEffect(() => { reload(); }, []);
  useEffect(() => { document.querySelector(".viewport")?.scrollTo(0, 0); window.scrollTo(0, 0); }, [view]);

  const P = useMemo(() => master && day ? plan(day.orders, master.origins, master.couriers, day.sent, master.settings.auto_dispatch?.on === true) : null, [master, day]);
  if (!master || !day || !P) return <div className="login"><span className="spin" aria-label="Memuat" /></div>;
  const cek = day.orders.filter(o => status(o) === "cek").length;
  const courier = id => master.couriers.find(c => c.id === id);

  const act = {
    edit: o => api.addressHistory(o.id).then(h => setModal({ kind: "form", order: o, history: h })),
    add: () => setModal({ kind: "form" }),
    update: o => setModal({ kind: "update", order: o }),
    selesai: o => setModal({ kind: "sampai", order: o }), // admin langsung menandai sampai (pihak ketiga tanpa link)
    hapus: o => setModal({ kind: "hapus", order: o }),
    async saveForm(o, existing, stay) { // stay: jendela ditutup sendiri oleh tombol animasi setelah selesai
      // Tanggal kirim diganti lewat Edit: lepas dari rute tanggal lama supaya tidak "nyangkut" (pesanan gagal dicatat seperti Jadwalkan ulang).
      const moved = existing && o.ymd !== existing.ymd && ["draft", "siap", "gagal"].includes(existing.ship);
      if (moved && existing.ship === "gagal") await api.reschedule(existing.id, o.ymd, null);
      else if (moved) await api.unrouteOrder(existing.id);
      if (existing) await api.updateOrder(existing.id, { ...api.toDb(o), ...(moved && { status: "draft" }) }); else await api.insertOrder(o);
      if (!stay) setModal(null); toast(existing ? `Perubahan ${existing.code} disimpan` : `Pesanan ${o.code || "baru"} ditambahkan`);
      await reload(existing ? date : o.ymd);
    },
    async kirim(o) {
      const at = new Date().toISOString();
      await api.updateOrder(o.id, { status: "jalan", sent_at: at, fail_reason: null });
      const res = await api.notify(o.id, "kirim"), logs = (await api.waLogs(o.id)).filter(l => l.kind === "kirim" && l.created_at >= at);
      setModal({ kind: "wa", title: `Dikirim · ${o.code}`, result: res, logs }); reload();
    },
    async sampai(o, { name, rel, file }) {
      const at = new Date().toISOString(), up = file && await api.uploadProof(o.token, file);
      await api.updateOrder(o.id, { status: "sampai", receiver_name: name, receiver_relation: rel, proof_path: up || o.proofPath, delivered_at: at, fail_reason: null });
      const res = await api.notify(o.id, "sampai"), logs = (await api.waLogs(o.id)).filter(l => l.kind === "sampai" && l.created_at >= at);
      setModal({ kind: "wa", title: `Sampai · ${o.code}`, result: res, logs }); reload();
    },
    async gagal(o, reason) { // admin: mis. order Lalamove/pihak ketiga yang gagal
      const at = new Date().toISOString();
      await api.updateOrder(o.id, { status: "gagal", fail_reason: reason, delivered_at: null });
      const res = await api.notify(o.id, "gagal"), logs = (await api.waLogs(o.id)).filter(l => l.kind === "gagal" && l.created_at >= at);
      setModal({ kind: "wa", title: `Gagal kirim · ${o.code}`, result: res, logs }); reload();
    },
    // Pesanan gagal dikirim ulang di tanggal lain: lepas dari rute lama, status kembali draft, token (link lacak) tetap.
    async resched(o, existing) {
      await api.reschedule(existing.id, o.ymd, o.reschedCost); // catat percobaan gagal + biaya, lepas rute, kembali draft
      o.issues = [...o.issues.filter(([, m]) => !/Dijadwalkan ulang/.test(m)), ["warn", `Dijadwalkan ulang dari ${dmy(existing.ymd)} (gagal: ${existing.failReason || "-"})`]];
      await api.updateOrder(existing.id, api.toDb(o)); // alamat & data lain dari form
      setModal(null); toast(`${existing.code} dijadwalkan ulang ke ${dmy(o.ymd)}`); await reload(o.ymd);
    },
    // Admin menyelesaikan tanpa WhatsApp (kurir lupa menandai / jalan sebelum di-dispatch). Foto wajib.
    async quiet(o, { name, rel, file }) {
      const at = new Date().toISOString(), up = file && await api.uploadProof(o.token, file);
      await api.updateOrder(o.id, { status: "sampai", receiver_name: name, receiver_relation: rel, proof_path: up || o.proofPath, delivered_at: o.doneAt || at, sent_at: o.sentAt || at, fail_reason: null });
      setModal(null); toast(`${o.code} selesai (tanpa WhatsApp)`); reload();
    },
    async remove(o) { await api.deleteOrder(o.id); setModal(null); toast(`Pesanan ${o.code} dihapus`); reload(); },
  };
  const close = () => setModal(null);
  const ctx = { ...master, ...day, me, wa, setWa, reloadWa, svc, locked: svc?.status === "nonaktif", P, date, dates, ui, setUi, reload, toast, act, courier, setDate: d => reload(d) };

  return (
    <div className="frame"><div className={`frame-inner${mini ? " side-mini" : ""}`}>
      <aside className="side" aria-label="Menu">
        <div className="brand"><Logo light h={76} /><button className="btn sm mobile-out" onClick={() => api.sb.auth.signOut()}>Keluar</button>
          <button type="button" className="side-toggle" aria-expanded={!mini} aria-label={mini ? "Tampilkan menu samping" : "Sembunyikan menu samping"} title={mini ? "Tampilkan menu" : "Sembunyikan menu"} onClick={() => setMini(!mini)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg></button></div>
        <div className="ws"><span className="ws-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 3 7v2h18V7l-9-5Zm-7 9v8H3v2h18v-2h-2v-8h-2v8h-3v-8h-2v8H8v-8H5Z" /></svg></span>
          <div style={{ minWidth: 0, flex: 1 }}><label htmlFor="ws-origin">Lokasi asal</label>
            <select id="ws-origin" value={ui.origin} onChange={e => setUi({ ...ui, origin: e.target.value })}>{Object.values(master.origins).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div></div>
        <div className="navlbl">Menu</div>
        <nav aria-label="Tampilan">{nav.map(([k, t, ic]) => (
          <a key={k} href={"#" + k} aria-label={t} title={t} aria-current={view === k ? "page" : undefined}><span className="ic" aria-hidden="true"><svg viewBox="0 0 24 24">{ic}</svg></span><span className="t" data-s={k === "upload" ? "Pengiriman" : k === "lacak" ? "Lacak" : t}>{t}</span>{k === "upload" && cek > 0 && <span className="badge">{cek}</span>}</a>))}</nav>
        <div className="spacer" />
        <div className="who"><span className="avatar">{email.slice(0, 2).toUpperCase()}</span><div style={{ minWidth: 0, flex: 1 }}><b>{me.name || ROLE[me.role]}</b><span style={{ overflowWrap: "anywhere" }}>{ROLE[me.role]} · {email}</span></div>
          <button className="btn sm" style={{ background: "#1d2a22", color: "#fff" }} onClick={() => api.sb.auth.signOut()}>Keluar</button></div>
      </aside>
      <div className="viewport"><main><ServiceBanner svc={svc} /><WaAlert wa={wa} settings={master.settings} /><HomeRequests {...ctx} /><div key={view} className={`page-in ${dir}`}><View {...ctx} /></div></main></div>
    </div>
      {modal?.kind === "form" && <OrderForm order={modal.order} history={modal.history} origins={master.origins} defaults={{ ymd: date, origin: ui.origin, via: "internal" }} onClose={close} onSave={(o, stay) => act.saveForm(o, modal.order, stay)} />}
      {modal?.kind === "update" && <UpdateChoice order={modal.order} onClose={close} onKirim={() => act.kirim(modal.order)} onSampai={() => setModal({ kind: "sampai", order: modal.order })}
        onResched={() => setModal({ kind: "resched", order: modal.order })} onGagal={() => setModal({ kind: "gagal", order: modal.order })}
        onQuiet={() => setModal({ kind: "quiet", order: modal.order })} />}
      {modal?.kind === "quiet" && <SampaiForm quiet need order={modal.order} onClose={close} onSave={v => act.quiet(modal.order, v)} />}
      {modal?.kind === "gagal" && <Modal title={`Gagal kirim · ${modal.order.code}`} onClose={close}><p className="sub">{modal.order.recipient} · {modal.order.address}</p><FailForm onSave={r => act.gagal(modal.order, r)} onCancel={close} /></Modal>}
      {modal?.kind === "resched" && <OrderForm resched order={{ ...modal.order, ymd: modal.order.ymd < todayYmd() ? todayYmd() : modal.order.ymd }} origins={master.origins} onClose={close} onSave={o => act.resched(o, modal.order)} />}
      {modal?.kind === "sampai" && <SampaiForm order={modal.order} onClose={close} onSave={v => act.sampai(modal.order, v)} />}
      {modal?.kind === "hapus" && <ConfirmDelete order={modal.order} onClose={close} onDelete={() => act.remove(modal.order)} />}
      {modal?.kind === "wa" && <WaResult title={modal.title} result={modal.result} logs={modal.logs} onClose={close} />}
      <WilList />{toastEl}
    </div>
  );
}
