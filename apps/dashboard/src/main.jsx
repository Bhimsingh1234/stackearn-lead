import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard, Building2, Search, Layers, Mail, Settings, Activity,
  RefreshCw, Globe, Users, ChevronRight, Play, Plus, Trash2, Download,
  ExternalLink, AlertCircle, CalendarDays, Send, CheckCircle2, XCircle,
  MapPinned, Menu, X, ShieldCheck, LogOut, UserPlus
} from "lucide-react";
import "./style.css";


// API CLALES
const API = import.meta.env.VITE_API_URL || "/api/v1";
let csrfToken = null;
async function api(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (!["GET", "HEAD", "OPTIONS"].includes(method) && csrfToken) headers["X-CSRF-Token"] = csrfToken;
  const response = await fetch(API + path, { ...options, headers, credentials: "include" });
  const data = await response.json().catch(() => ({}));
  if (data.csrfToken) csrfToken = data.csrfToken;
  if (!response.ok) { if (response.status === 401 && path !== "/auth/login") { csrfToken = null; window.dispatchEvent(new Event("stackearn:unauthorized")); } throw new Error(data.message || `Request failed (${response.status})`); }
  return data;
}
const fmt = value => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Not recorded";
const statuses = ["NEW", "REVIEWED", "QUALIFIED", "CONTACTED", "REPLIED", "MEETING", "PROPOSAL", "WON", "LOST"];

function App() {
  const [page, setPage] = useState("Overview");
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authSetupRequired, setAuthSetupRequired] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [adminUsers, setAdminUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "staff" });
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [options, setOptions] = useState({ industries: [], cities: [], categories: {} });
  const [stats, setStats] = useState({});
  const [leads, setLeads] = useState([]);
  const [total, setTotal] = useState(0);
  const [profiles, setProfiles] = useState([]);
  const [activity, setActivity] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [followupDraft, setFollowupDraft] = useState({ title: "", leadId: "", dueAt: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [health, setHealth] = useState("Checking");
  const [filters, setFilters] = useState({ q: "", industry: "", city: "", leadStatus: "", websiteStatus: "", emailStatus: "", from: "", to: "" });
  const [pageNo, setPageNo] = useState(1);
  const [limit, setLimit] = useState(20);
  const [form, setForm] = useState({ name: "Rajasthan Real Estate Discovery", industry: "Real Estate", category: "Builder / Developer", city: "Jaipur", cities: ["Jaipur"], state: "Rajasthan", targetCount: 100, dailyEnabled: true });
  const [emailDraft, setEmailDraft] = useState(null);
  const [marketingLeads, setMarketingLeads] = useState([]);
  const [marketingCampaigns, setMarketingCampaigns] = useState([]);
  const [selectedMarketing, setSelectedMarketing] = useState([]);
  const [marketingFilters, setMarketingFilters] = useState({ industry: "", city: "", website: "", status: "" });
  const [campaignDraft, setCampaignDraft] = useState(null);
  const [marketingBusy, setMarketingBusy] = useState(false);
  const [emailEditor, setEmailEditor] = useState(null);
  const [singleEmailDraft, setSingleEmailDraft] = useState(null);
  const [marketingPage, setMarketingPage] = useState(1);
  const [marketingLimit, setMarketingLimit] = useState(20);
  const [marketingTotal, setMarketingTotal] = useState(0);
  const [marketingSearch, setMarketingSearch] = useState("");
  const [campaignPage, setCampaignPage] = useState(1);
  const [followupPage, setFollowupPage] = useState(1);
  const [draftPage, setDraftPage] = useState(1);
  const [profilePage, setProfilePage] = useState(1);
  const [activityPage, setActivityPage] = useState(1);
  const nav = [
    ["Overview", LayoutDashboard], ["Business Leads", Building2], ["Discovery", Search],
    ["Search Profiles", Layers], ["Email Drafts", Mail], ["Follow-ups", CalendarDays], ["Marketing Panel", Send], ["Activity Log", Activity], ["Settings", Settings]
  ];
  if (user?.role === "admin") nav.push(["Admin Panel", ShieldCheck]);
  async function handleLogin(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    try { const d = await api("/auth/login", { method: "POST", body: JSON.stringify(loginForm) }); setUser(d.user); setLoginForm({ email: "", password: "" }); await refresh(); }
    catch (e) { setMessage(e.message); } finally { setBusy(false); setAuthChecking(false); }
  }
  async function handleLogout() {
    try { await api("/auth/logout", { method: "POST", body: "{}" }); } catch { }
    csrfToken = null; setUser(null); setPage("Overview"); setStats({}); setLeads([]); setMessage("You have signed out.");
  }
  async function loadAdminUsers() { try { const d = await api("/auth/users"); setAdminUsers(d.users || []); } catch (e) { setMessage(e.message); } }
  async function createAdminUser(e) {
    e.preventDefault();
    try { await api("/auth/users", { method: "POST", body: JSON.stringify(newUser) }); setNewUser({ name: "", email: "", password: "", role: "staff" }); await loadAdminUsers(); setMessage("User account created."); }
    catch (e) { setMessage(e.message); }
  }
  async function updateAdminUser(id, patch) { try { await api(`/auth/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) }); await loadAdminUsers(); setMessage("User account updated."); } catch (e) { setMessage(e.message); } }
  async function deleteLeads() {
    if (!deleteTarget?.length || deletePhrase !== "DELETE") return;
    setDeleteBusy(true);
    try {
      const d = await api("/leads/bulk-delete", { method: "DELETE", body: JSON.stringify({ leadIds: deleteTarget, confirmation: "DELETE" }) });
      setMessage(d.message); setDeleteTarget(null); setDeletePhrase(""); setSelectedLeadIds([]); setSelectedMarketing([]); await refresh(); if (page === "Marketing Panel") await loadMarketing();
    } catch (e) { setMessage(e.message); } finally { setDeleteBusy(false); }
  }
  async function loadLeads() {
    const params = new URLSearchParams({ page: String(pageNo), limit: String(limit) });
    Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
    const d = await api(`/leads?${params}`);
    setLeads(d.leads); setTotal(d.total);
  }
  async function refresh() {
    try {
      const [o, s, p, a, h] = await Promise.all([
        api("/options"), api("/leads/stats/summary"), api("/profiles"), api("/activity"), api("/health")
      ]);
      setOptions(o.options); setStats(s.stats); setProfiles(p.profiles); setActivity(a.activity);
      setHealth(h.database === "connected" ? "Connected" : "Disconnected");
      await loadLeads();
    } catch (e) { setMessage(e.message); setHealth("Unavailable"); }
  }
  async function loadDrafts() {
    try { const d = await api("/outreach/drafts"); setDrafts(d.drafts); } catch (e) { setMessage(e.message); }
  }
  async function loadFollowups() {
    try { const d = await api("/followups"); setFollowups(d.followups || []); }
    catch (e) { setMessage(e.message); }
  }
  async function createFollowup(e) {
    e.preventDefault();
    try {
      await api("/followups", { method: "POST", body: JSON.stringify(followupDraft) });
      setFollowupDraft({ title: "", leadId: "", dueAt: "", notes: "" });
      await loadFollowups(); setMessage("Follow-up reminder saved.");
    } catch (e) { setMessage(e.message); }
  }
  async function updateFollowup(id, status) {
    try { await api(`/followups/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }); await loadFollowups(); }
    catch (e) { setMessage(e.message); }
  }
  async function loadMarketing() {
    try {
      const params = new URLSearchParams(Object.entries(marketingFilters).filter(([, v]) => v));
      params.set("page", String(marketingPage)); params.set("limit", String(marketingLimit));
      if (marketingSearch.trim()) params.set("q", marketingSearch.trim());
      const [l, c] = await Promise.all([api(`/marketing/leads?${params}`), api("/marketing/campaigns")]);
      setMarketingLeads(l.leads || []); setMarketingTotal(l.total || 0); setMarketingCampaigns(c.campaigns || []);
    } catch (e) { setMessage(e.message); }
  }
  function addMarketingEmail(lead) {
    setEmailEditor({ leadId: lead._id, businessName: lead.businessName, email: lead.email || "", source: lead.emailVerificationSource || "", confirmed: false });
  }
  async function saveMarketingEmail(e) {
    e.preventDefault();
    if (!emailEditor?.confirmed) { setMessage("Confirm that you checked this email against a reliable business source."); return; }
    try {
      await api(`/leads/${emailEditor.leadId}/email`, { method: "PATCH", body: JSON.stringify({ email: emailEditor.email, verified: true, source: emailEditor.source }) });
      setEmailEditor(null); await loadMarketing();
      setMessage("Business email saved and marked manually verified. Record genuine marketing permission separately.");
    } catch (e) { setMessage(e.message); }
  }
  async function setMarketingConsent(lead, consent) {
    const source = consent ? prompt("Enter how the business gave permission (e.g. website enquiry form, event signup, existing client request):") : "";
    if (consent && !source) return;
    try { await api(`/marketing/leads/${lead._id}/consent`, { method: "PATCH", body: JSON.stringify({ consent, source }) }); await loadMarketing(); }
    catch (e) { setMessage(e.message); }
  }
  async function sendSingleEmail(e) {
    e.preventDefault();
    setMarketingBusy(true);
    try {
      const result = await api(`/leads/${singleEmailDraft.leadId}/send-email`, { method: "POST", body: JSON.stringify({ subject: singleEmailDraft.subject, body: singleEmailDraft.body }) });
      setSingleEmailDraft(null); await loadMarketing();
      setMessage(`Email send request accepted by AWS SES. Message ID: ${result.messageId}. Inbox delivery is not yet confirmed.`);
    } catch (e) { setMessage(e.message); } finally { setMarketingBusy(false); }
  }
  async function createMarketingCampaign(e) {
    e.preventDefault(); setMarketingBusy(true);
    try {
      const d = await api("/marketing/campaigns", { method: "POST", body: JSON.stringify({ ...campaignDraft, channel: "EMAIL", leadIds: selectedMarketing }) });
      setCampaignDraft(null); setSelectedMarketing([]); await loadMarketing();
      setMessage(`Campaign draft created with ${d.campaign.recipients.length} approved-consent recipients. Review it below before sending.`);
    } catch (e) { setMessage(e.message); } finally { setMarketingBusy(false); }
  }
  async function sendMarketingCampaign(id) {
    if (!confirm("Send this approved email campaign through AWS SES to all eligible recipients?")) return;
    setMarketingBusy(true);
    try { const d = await api(`/marketing/campaigns/${id}/send`, { method: "POST", body: "{}" }); await loadMarketing(); setMessage(`Campaign finished: ${d.sent} accepted by SES, ${d.failed} failed. SES acceptance is not delivery confirmation.`); }
    catch (e) { setMessage(e.message); } finally { setMarketingBusy(false); }
  }
  useEffect(() => { const onUnauthorized = () => setUser(null); window.addEventListener("stackearn:unauthorized", onUnauthorized); return () => window.removeEventListener("stackearn:unauthorized", onUnauthorized); }, []);
  useEffect(() => {
    let active = true;
    (async () => {
      try { const status = await api("/auth/status"); if (active) setAuthSetupRequired(!!status.setupRequired); const session = await api("/auth/me"); if (active) { setUser(session.user); await refresh(); } }
      catch { if (active) setUser(null); }
      finally { if (active) setAuthChecking(false); }
    })();
    return () => { active = false; };
  }, []);
  useEffect(() => { if (page === "Business Leads") loadLeads().catch(e => setMessage(e.message)); }, [pageNo, limit, filters, page]);
  useEffect(() => { if (page === "Email Drafts") loadDrafts(); }, [page]);
  useEffect(() => { if (page === "Follow-ups") loadFollowups(); }, [page]);
  useEffect(() => { if (page === "Marketing Panel") loadMarketing(); }, [page, marketingFilters, marketingPage, marketingLimit, marketingSearch]);
  useEffect(() => { if (page === "Admin Panel" && user?.role === "admin") loadAdminUsers(); }, [page, user?.role]);
  const categories = options?.categories?.[form.industry] || [];
  const setFormField = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  async function discover(e) {
    e?.preventDefault(); setBusy(true); setMessage("");
    try {
      const payload = { industry: form.industry, category: form.category, state: "Rajasthan", cities: form.cities.length ? form.cities : [form.city], targetCount: Number(form.targetCount) };
      const d = await api("/discovery/search", { method: "POST", body: JSON.stringify(payload) });
      setMessage(`Campaign finished: ${d.received} unique results, ${d.inserted} new, ${d.existing} already known. Requests: ${d.requests}.`);
      setPage("Business Leads"); setPageNo(1); await refresh();
    } catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  async function saveProfile(e) {
    e.preventDefault();
    try {
      await api("/profiles", { method: "POST", body: JSON.stringify({ ...form, targetCount: Number(form.targetCount) }) });
      setMessage("Search profile saved."); await refresh(); setPage("Search Profiles");
    } catch (e) { setMessage(e.message); }
  }
  async function runProfile(id) {
    setBusy(true);
    try { const d = await api(`/profiles/${id}/run`, { method: "POST" }); setMessage(`Profile run: ${d.inserted} new, ${d.existing} existing; ${d.received} unique records.`); await refresh(); }
    catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  async function updateStatus(id, leadStatus) {
    try { await api(`/leads/${id}/status`, { method: "PATCH", body: JSON.stringify({ leadStatus }) }); await loadLeads(); }
    catch (e) { setMessage(e.message); }
  }
  async function toggleProfile(profile) {
    try { await api(`/profiles/${profile._id}`, { method: "PATCH", body: JSON.stringify({ dailyEnabled: !profile.dailyEnabled }) }); await refresh(); }
    catch (e) { setMessage(e.message); }
  }
  async function deleteProfile(id) {
    if (!confirm("Delete this saved search profile?")) return;
    try { await api(`/profiles/${id}`, { method: "DELETE" }); await refresh(); }
    catch (e) { setMessage(e.message); }
  }
  function exportCsv() {
    const columns = ["businessName", "industry", "businessType", "city", "address", "website", "phone", "email", "websiteStatus", "emailStatus", "leadStatus", "firstDiscoveredAt", "lastDiscoveredAt"];
    const csv = [columns.join(","), ...leads.map(row => columns.map(k => `"${String(row[k] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "stackearn-leads-page.csv"; a.click(); URL.revokeObjectURL(a.href);
  }
  function openEmailDraft(lead) {
    setEmailDraft({ leadId: lead._id, recipient: lead.email || "", subject: `Digital growth opportunity for ${lead.businessName}`, body: `Hello ${lead.businessName} team,\n\nI’m reaching out from StackEarn IT Solutions. We help businesses with professional websites, custom CRM/ERP systems, mobile applications and workflow automation.\n\nI would be glad to understand your current digital requirements and explore whether our team can help. Would you be available for a brief discussion?\n\nRegards,\nStackEarn IT Solutions\nwww.stackearn.com | +91 78509 72904` });
  }
  async function createDraft(e) {
    e.preventDefault();
    try { await api("/outreach/drafts", { method: "POST", body: JSON.stringify(emailDraft) }); setEmailDraft(null); setMessage("Draft saved for approval. No email has been sent."); await loadDrafts(); }
    catch (e) { setMessage(e.message); }
  }
  async function decideDraft(id, decision) {
    try { await api(`/outreach/drafts/${id}/decision`, { method: "PATCH", body: JSON.stringify({ decision }) }); await loadDrafts(); setMessage(decision === "approve" ? "Draft approved. Sending is still disabled until an email provider is configured." : "Draft rejected."); }
    catch (e) { setMessage(e.message); }
  }
  const Select = ({ value, onChange, children }) => <select value={value} onChange={onChange}>{children}</select>;
  const cityList = Array.isArray(options?.cities)
  ? options.cities
  : [];
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const marketingTotalPages = Math.max(1, Math.ceil(marketingTotal / marketingLimit));
  const pageSlice = (items, p, size) => items.slice((p - 1) * size, p * size);
  const phoneDigits = value => String(value || "").replace(/\D/g, "");
  const callHref = value => phoneDigits(value) ? `tel:${phoneDigits(value)}` : null;
  const whatsappHref = value => { let n = phoneDigits(value).replace(/^0+/, ""); if (n.length === 10) n = "91" + n; return n ? `https://wa.me/${n}` : null; };
  if (authChecking) return <div className="auth-screen"><div className="auth-card"><b>StackEarn Lead Finder</b><p>Checking secure session…</p></div></div>;
  if (!user) return <LoginScreen form={loginForm} setForm={setLoginForm} onSubmit={handleLogin} busy={busy} setupRequired={authSetupRequired} message={message} />;
  const header = <header className="top"><div className="top-left"><button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)}>{mobileNav ? <X /> : <Menu />}</button><div><div className="crumb">STACK EARN / RAJASTHAN / {page.toUpperCase()}</div><h1>{page}</h1><p>Lead intelligence and client acquisition workspace</p></div></div><div className="top-actions"><span className="user-chip">{user?.name} · {user?.role}</span><button className="outline" onClick={refresh}><RefreshCw size={16} /> Refresh data</button><button className="outline" onClick={handleLogout}><LogOut size={16} /> Sign out</button></div></header>;
  return <div className="app">
    <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
      <div className="brand"><div className="brandicon">S</div><div><b>StackEarn</b><small>Lead Finder V4.3</small></div></div>
      <div className="workspace">WORKSPACE <span>RAJASTHAN</span></div>
      <nav>{nav.map(([name, Icon]) => <button key={name} className={page === name ? "selected" : ""} onClick={() => { setPage(name); setMobileNav(false); setMessage(""); }}><Icon size={19} />{name}<ChevronRight size={15} /></button>)}</nav>
      <div className="sidefoot"><span className={`live ${health !== "Connected" ? "offline" : ""}`}></span> API: {health}<small>V4.3 · Secure CRM</small></div>
    </aside>
    <main className="main">
      {header}
      {message && <div className="toast"><AlertCircle size={17} />{message}<button onClick={() => setMessage("")}>×</button></div>}
      {page === "Overview" && <>
        <div className="metricgrid">
          {[["Total businesses", stats.total || 0, Building2], ["Discovered today", stats.today || 0, Activity], ["Website missing in Places", stats.noWebsite || 0, Globe], ["Real Estate", stats.realEstate || 0, Building2], ["Healthcare", stats.healthcare || 0, Users], ["Education", stats.education || 0, Users], ["Drafts awaiting approval", stats.pendingDrafts || 0, Mail]].map(([label, value, Icon]) => <article className="metric" key={label}><Icon /><span>{label}</span><b>{value}</b></article>)}
        </div>
        <section className="panel">
          <div className="paneltitle"><div><h2>Quick discovery campaign</h2><p>Run Rajasthan business searches across selected cities.</p></div><span className="pill">Google Places API</span></div>
          <DiscoveryForm form={form} setField={setFormField} options={options} cityList={cityList} categories={categories} busy={busy} onSubmit={discover} />
          <p className="subtle">A 100-record target is a campaign goal, not a guaranteed result. Each Places query has provider page limits; selected cities and query variants are deduplicated.</p>
        </section>
        <section className="panel"><div className="paneltitle"><div><h2>Latest discovered businesses</h2><p>Most recently discovered CRM records.</p></div><button className="textbtn" onClick={() => setPage("Business Leads")}>View all →</button></div><LeadTable leads={leads.slice(0, 6)} onStatus={updateStatus} onEmail={openEmailDraft} isAdmin={user.role === "admin"} selectedIds={selectedLeadIds} onToggle={id => setSelectedLeadIds(v => v.includes(id) ? v.filter(x => x !== id) : v.length < 100 ? [...v, id] : v)} onTogglePage={ids => setSelectedLeadIds(v => [...new Set([...v, ...ids])].slice(0, 100))} onDelete={id => { setDeleteTarget([id]); setDeletePhrase(""); }} /></section>
      </>}
      {page === "Business Leads" && <section className="panel">
        <div className="paneltitle"><div><h2>Business database</h2><p>{total.toLocaleString("en-IN")} matching businesses · Server-side pagination</p></div><button className="outline" onClick={exportCsv}><Download size={16} /> Export current page</button></div>
        <div className="filters">
          <input placeholder="Search business name..." value={filters.q} onChange={e => { setPageNo(1); setFilters({ ...filters, q: e.target.value }); }} />
          <Select value={filters.industry} onChange={e => { setPageNo(1); setFilters({ ...filters, industry: e.target.value }); }}><option value="">All industries</option>{options.industries?.map(x => <option key={x}>{x}</option>)}</Select>
          <Select value={filters.city} onChange={e => { setPageNo(1); setFilters({ ...filters, city: e.target.value }); }}><option value="">All Rajasthan cities</option>{cityList.map(x => <option key={x}>{x}</option>)}</Select>
          <Select value={filters.websiteStatus} onChange={e => { setPageNo(1); setFilters({ ...filters, websiteStatus: e.target.value }); }}><option value="">Any website status</option><option value="available">Website found</option><option value="not_found">Not found in Places</option></Select>
          <Select value={filters.emailStatus} onChange={e => { setPageNo(1); setFilters({ ...filters, emailStatus: e.target.value }); }}><option value="">Any email status</option><option value="verified">Verified</option><option value="unverified">Unverified</option><option value="not_found">Not found</option></Select>
          <Select value={filters.leadStatus} onChange={e => { setPageNo(1); setFilters({ ...filters, leadStatus: e.target.value }); }}><option value="">All lead statuses</option>{statuses.map(x => <option key={x}>{x}</option>)}</Select>
          <label className="datefilter">From <input type="date" value={filters.from} onChange={e => { setPageNo(1); setFilters({ ...filters, from: e.target.value }); }} /></label>
          <label className="datefilter">To <input type="date" value={filters.to} onChange={e => { setPageNo(1); setFilters({ ...filters, to: e.target.value }); }} /></label>
        </div>
        <div className="tabletoolbar"><span className="subtle">First discovered and last discovered dates are tracked by this system.</span>{user.role === "admin" && <div className="bulk-actions"><span>{selectedLeadIds.length} selected (max 100 per batch)</span><button className="danger-button" disabled={!selectedLeadIds.length} onClick={() => { setDeleteTarget([...selectedLeadIds]); setDeletePhrase(""); }}>Delete selected</button></div>}</div>
        <LeadTable leads={leads} onStatus={updateStatus} onEmail={openEmailDraft} isAdmin={user.role === "admin"} selectedIds={selectedLeadIds} onToggle={id => setSelectedLeadIds(v => v.includes(id) ? v.filter(x => x !== id) : v.length < 100 ? [...v, id] : v)} onTogglePage={ids => setSelectedLeadIds(v => ids.every(id => v.includes(id)) ? v.filter(id => !ids.includes(id)) : [...new Set([...v, ...ids])].slice(0, 100))} onDelete={id => { setDeleteTarget([id]); setDeletePhrase(""); }} />
        <Pager page={pageNo} totalPages={totalPages} total={total} limit={limit} onPage={setPageNo} onLimit={v => { setLimit(v); setPageNo(1); }} />
      </section>}
      {page === "Discovery" && <section className="panel"><div className="paneltitle"><div><h2>Rajasthan discovery engine</h2><p>Choose one or more cities and set a unique-lead target.</p></div><span className="pill">Multi-city campaign</span></div><DiscoveryForm form={form} setField={setFormField} options={options} cityList={cityList} categories={categories} busy={busy} onSubmit={discover} /><div className="infobox">Google Places Text Search has provider-defined page/result limits. This campaign paginates supported results, uses selected city/category query variants and deduplicates Place IDs. 100 unique leads cannot be guaranteed for every city/category combination. Additional data providers require their own credentials and terms review.</div></section>}
      {page === "Search Profiles" && <>
        <section className="panel"><div className="paneltitle"><div><h2>Saved discovery profiles</h2><p>Profiles can run manually or daily while the backend worker remains online.</p></div></div>
          <form className="formgrid profileform" onSubmit={saveProfile}>
            <label>Profile name<input required value={form.name} onChange={e => setFormField("name", e.target.value)} /></label>
            <label>Industry<Select value={form.industry} onChange={e => { setFormField("industry", e.target.value); setFormField("category", options.categories?.[e.target.value]?.[0] || ""); }}>{options.industries?.map(x => <option key={x}>{x}</option>)}</Select></label>
            <label>Category<Select value={form.category} onChange={e => setFormField("category", e.target.value)}>{categories.map(x => <option key={x}>{x}</option>)}</Select></label>
            <label>Primary city<Select value={form.city} onChange={e => { setFormField("city", e.target.value); setFormField("cities", [e.target.value]); }}>{cityList.map(x => <option key={x}>{x}</option>)}</Select></label>
            <label>Daily schedule<Select value={String(form.dailyEnabled)} onChange={e => setFormField("dailyEnabled", e.target.value === "true")}><option value="true">Enabled</option><option value="false">Paused</option></Select></label>
            <label>Campaign target<Select value={form.targetCount} onChange={e => setFormField("targetCount", Number(e.target.value))}>{[20, 40, 50, 100, 200, 500].map(n => <option key={n} value={n}>{n} leads</option>)}</Select></label>
            <button className="primary"><Plus size={17} /> Save profile</button>
          </form>
        </section>
        <section className="panel">{profiles.length ? pageSlice(profiles, profilePage, 10).map(p => <div className="profile" key={p._id}><div><b>{p.name}</b><small>{p.industry} · {p.category} · {p.city} · target {p.targetCount || 100} · {p.dailyEnabled ? "Daily enabled" : "Paused"}</small><small>Last run: {fmt(p.lastRunAt)} · {p.lastRunStatus || "Not run"}</small></div><button className="outline" disabled={busy} onClick={() => runProfile(p._id)}><Play size={15} /> Run now</button><button className="outline" onClick={() => toggleProfile(p)}>{p.dailyEnabled ? "Pause" : "Enable"}</button>{user.role === "admin" && <button className="iconbtn" onClick={() => deleteProfile(p._id)}><Trash2 size={16} /></button>}</div>) : <p className="empty">No saved profiles yet.</p>}<Pager page={profilePage} totalPages={Math.ceil(profiles.length / 10)} total={profiles.length} limit={10} onPage={setProfilePage} onLimit={null} /></section>
      </>}
      {page === "Email Drafts" && <section className="panel">
        <div className="paneltitle"><div><h2>Legacy email drafts</h2><p>This page stores drafts only. Use Marketing Panel to send one email or a bulk AWS SES campaign.</p></div><span className="pill">Sending is in Marketing Panel</span></div>
        <div className="infobox">Draft approval on this page does not send an email. For actual AWS SES sending, use Marketing Panel, where verified email and recorded permission are checked.</div>
        {drafts.length ? pageSlice(drafts, draftPage, 10).map(d => <article className="draft" key={d._id}><div className="drafthead"><div><b>{d.lead?.businessName || "Business"}</b><small>{d.recipient} · {d.status} · {fmt(d.createdAt)}</small></div>{d.status === "PENDING_APPROVAL" && <div className="actions"><button className="outline" onClick={() => decideDraft(d._id, "approve")}><CheckCircle2 size={15} /> Approve</button><button className="outline" onClick={() => decideDraft(d._id, "reject")}><XCircle size={15} /> Reject</button></div>}</div><h3>{d.subject}</h3><pre>{d.body}</pre></article>) : <p className="empty">No email drafts yet. Use Marketing Panel to create an AWS SES campaign.</p>}
        <Pager page={draftPage} totalPages={Math.ceil(drafts.length / 10)} total={drafts.length} limit={10} onPage={setDraftPage} onLimit={null} />
      </section>}
      {page === "Follow-ups" && <section className="panel">
        <div className="paneltitle"><div><h2>Follow-up reminders</h2><p>Track callbacks, proposal follow-ups and client conversations.</p></div><span className="pill">{followups.filter(f => f.status === "OPEN").length} open</span></div>
        <form className="formgrid followup-form" onSubmit={createFollowup}>
          <label>Follow-up title<input required minLength="3" value={followupDraft.title} onChange={e => setFollowupDraft(v => ({ ...v, title: e.target.value }))} placeholder="Call client about website proposal" /></label>
          <label>Related lead<select value={followupDraft.leadId} onChange={e => setFollowupDraft(v => ({ ...v, leadId: e.target.value }))}><option value="">No linked lead</option>{leads.map(l => <option key={l._id} value={l._id}>{l.businessName}</option>)}</select></label>
          <label>Due date & time<input required type="datetime-local" value={followupDraft.dueAt} onChange={e => setFollowupDraft(v => ({ ...v, dueAt: e.target.value }))} /></label>
          <label className="wide">Notes<textarea rows="2" value={followupDraft.notes} onChange={e => setFollowupDraft(v => ({ ...v, notes: e.target.value }))} placeholder="Discussion points / next action" /></label>
          <button className="primary"><Plus size={16} /> Add follow-up</button>
        </form>
        <div className="followup-list">{pageSlice(followups, followupPage, 10).map(f => <article className="followup-row" key={f._id}><div><b>{f.title}</b><small>{f.lead?.businessName || "No linked lead"} · Due {fmt(f.dueAt)}</small>{f.notes && <p>{f.notes}</p>}</div><span className={`status-pill ${f.status === "DONE" ? "status-completed" : "status-contacted"}`}>{f.status}</span>{f.status === "OPEN" && <button className="outline" onClick={() => updateFollowup(f._id, "DONE")}>Mark complete</button>}{f.status === "DONE" && <button className="outline" onClick={() => updateFollowup(f._id, "OPEN")}>Reopen</button>}</article>)}{!followups.length && <div className="empty">No follow-ups yet. Add a reminder above.</div>}</div>
        <Pager page={followupPage} totalPages={Math.ceil(followups.length / 10)} total={followups.length} limit={10} onPage={setFollowupPage} onLimit={null} />
      </section>}
      {page === "Marketing Panel" && <section className="panel marketing-panel">
        <div className="paneltitle"><div><h2>Marketing prospect database</h2><p>Filter prospects, record permission, select recipients and prepare campaigns.</p></div><span className="tag">AWS SES: {import.meta.env.VITE_SES_STATUS || "configure backend"}</span></div>
        <div className="marketing-howto"><b>Email campaign kaise bhejein?</b><ol><li>Business row me <b>Add email</b> dabakar official source se email enter aur verify karein.</li><li>Permission checkbox tabhi enable karein jab genuine marketing permission ho.</li><li>Eligible rows select karke <b>Create email campaign</b> dabayein.</li><li>Draft save hone ke baad Campaign History me <b>Review & Send</b> dabayein. SES se send confirm karein.</li></ol><small>Important: Google Places se aam taur par email address nahi milta. Email official website/contact page se manually add karein ya separately licensed enrichment source use karein. WhatsApp button one-to-one manual chat kholta hai; bulk WhatsApp API abhi configured nahi hai.</small></div>
        <div className="marketing-filters">
          <label>Industry<select value={marketingFilters.industry} onChange={e => { setMarketingPage(1); setMarketingFilters(v => ({ ...v, industry: e.target.value })); }}><option value="">All industries</option>{options.industries?.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>City<select value={marketingFilters.city} onChange={e => { setMarketingPage(1); setMarketingFilters(v => ({ ...v, city: e.target.value })); }}><option value="">All Rajasthan cities</option>{cityList.map(v => <option key={v}>{v}</option>)}</select></label>
          <label>Website<select value={marketingFilters.website} onChange={e => { setMarketingPage(1); setMarketingFilters(v => ({ ...v, website: e.target.value })); }}><option value="missing">Not returned by Places</option><option value="present">Website available</option><option value="">All</option></select></label>
          <label>Email readiness<select value={marketingFilters.emailStatus || ""} onChange={e => { setMarketingPage(1); setMarketingFilters(v => ({ ...v, emailStatus: e.target.value })); }}><option value="">Any email status</option><option value="verified">Verified</option><option value="unverified">Unverified</option><option value="not_found">Not found</option><option value="not_checked">Not checked</option></select></label><label>Lead status<select value={marketingFilters.status} onChange={e => { setMarketingPage(1); setMarketingFilters(v => ({ ...v, status: e.target.value })); }}><option value="">All statuses</option>{statuses.map(v => <option key={v}>{v}</option>)}</select></label>
        </div>
        <div className="marketing-searchbar"><input value={marketingSearch} placeholder="Search business name..." onChange={e => { setMarketingSearch(e.target.value); setMarketingPage(1); }} /></div>
        <div className="marketing-toolbar"><b>{marketingTotal.toLocaleString("en-IN")} matching prospects · Page {marketingPage} of {marketingTotalPages}</b><div><button className="outline" onClick={() => { const ids = marketingLeads.filter(l => l.emailStatus === "verified" && l.marketingConsent).map(l => l._id); setSelectedMarketing(v => Array.from(new Set([...v, ...ids])).slice(0, 100)); }}>Select all eligible</button><button className="outline" onClick={() => { const ids = marketingLeads.map(l => l._id); setSelectedMarketing(v => v.filter(id => !ids.includes(id))); }} disabled={!marketingLeads.some(l => selectedMarketing.includes(l._id))}>Deselect this page</button><button className="outline" onClick={() => setSelectedMarketing([])} disabled={!selectedMarketing.length}>Clear all</button><button className="outline" disabled title="WhatsApp Business API is not configured; use row-level WhatsApp chat for manual contact">WhatsApp API · Not configured</button><button className="primary" disabled={!selectedMarketing.length} onClick={() => setCampaignDraft({ name: "StackEarn business outreach", subject: "A digital growth idea for {{business_name}}", body: "Hello {{business_name}} team,\n\nI’m reaching out from StackEarn IT Solutions. We help businesses with professional websites, CRM systems, mobile applications and workflow automation.\n\nWould you be open to a brief conversation about your digital requirements?\n\nRegards,\nStackEarn IT Solutions\nwww.stackearn.com | +91 78509 72904" })}>Create email campaign ({selectedMarketing.length})</button></div></div>
        <div className="tablewrap"><table className="marketing-table"><thead><tr><th className="select-col"><input type="checkbox" aria-label="Select or deselect eligible prospects on this page" checked={marketingLeads.filter(l => l.emailStatus === "verified" && l.marketingConsent).length > 0 && marketingLeads.filter(l => l.emailStatus === "verified" && l.marketingConsent).every(l => selectedMarketing.includes(l._id))} onChange={() => { const eligible = marketingLeads.filter(l => l.emailStatus === "verified" && l.marketingConsent).map(l => l._id); const all = eligible.length > 0 && eligible.every(id => selectedMarketing.includes(id)); setSelectedMarketing(v => all ? v.filter(id => !eligible.includes(id)) : Array.from(new Set([...v, ...eligible])).slice(0, 100)); }} /></th><th>S.N.</th><th>Business</th><th>Email</th><th>Phone</th><th>Address</th><th>Date</th><th>Website</th><th>Marketing permission</th><th>Status</th><th>Contact actions</th></tr></thead><tbody>
          {marketingLeads.map((l, i) => <tr key={l._id}><td><input type="checkbox" aria-label={`Select ${l.businessName} for email campaign`} checked={selectedMarketing.includes(l._id)} disabled={(l.emailStatus !== "verified" || !l.marketingConsent) || (!selectedMarketing.includes(l._id) && selectedMarketing.length >= 100)} onChange={e => setSelectedMarketing(v => e.target.checked ? [...v, l._id] : v.filter(id => id !== l._id))} /></td><td>{(marketingPage - 1) * marketingLimit + i + 1}</td><td><b>{l.businessName}</b><small>{l.industry} · {l.city}</small></td><td>{l.email || "Email not added"}<small>{l.emailStatus === "verified" ? "Verified" : "Needs verification"}</small></td><td>{l.phone || "—"}</td><td>{l.address || l.city}</td><td>{fmt(l.firstDiscoveredAt)}</td><td>{l.website ? <a href={l.website} target="_blank" rel="noreferrer">Open</a> : "Not returned"}</td><td><label className="consent-toggle"><input type="checkbox" checked={!!l.marketingConsent} onChange={e => setMarketingConsent(l, e.target.checked)} />{l.marketingConsent ? "Permission recorded" : "No permission"}</label></td><td><span className={`status-pill status-${String(l.leadStatus || "NEW").toLowerCase()}`}>{l.leadStatus}</span></td><td className="contact-actions"><a className="google-profile-action" href={googleBusinessUrl(l)} target="_blank" rel="noreferrer" title="Open Google Business Profile / Maps listing" aria-label="Open Google Business Profile"><MapPinned size={16} /></a><button type="button" className="marketing-action-btn" onClick={() => addMarketingEmail(l)}>{l.email ? "Edit email" : "Add email"}</button><button type="button" className="marketing-action-btn" disabled={l.emailStatus !== "verified" || !l.marketingConsent} onClick={() => setSingleEmailDraft({ leadId: l._id, businessName: l.businessName, subject: "A digital growth idea for {{business_name}}", body: "Hello {{business_name}} team,\\n\\nI’m reaching out from StackEarn IT Solutions. We help businesses with websites, CRM systems and mobile applications. Would you be open to a brief discussion?\\n\\nRegards,\\nStackEarn IT Solutions", email: l.email })}>Send email</button>{l.phone && <><a className="mini-action call-action" href={callHref(l.phone)} onClick={() => api(`/leads/${l._id}/contact`, { method: "POST", body: JSON.stringify({ channel: "CALL" }) }).catch(e => setMessage(e.message))}>Call</a><a className="mini-action" href={whatsappHref(l.phone)} target="_blank" rel="noreferrer" onClick={() => api(`/leads/${l._id}/contact`, { method: "POST", body: JSON.stringify({ channel: "WHATSAPP" }) }).catch(e => setMessage(e.message))}>WhatsApp</a></>}</td></tr>)}
        </tbody></table>{!marketingLeads.length && <div className="empty">No prospects match these filters.</div>}</div>
        <Pager page={marketingPage} totalPages={marketingTotalPages} total={marketingTotal} limit={marketingLimit} onPage={setMarketingPage} onLimit={v => { setMarketingLimit(v); setMarketingPage(1); }} />
        <div className="paneltitle campaign-heading"><div><h2>Campaign history</h2><p>Review campaign drafts before sending.</p></div></div>
        <div className="campaign-list">{pageSlice(marketingCampaigns, campaignPage, 10).map(c => <div className="campaign-row" key={c._id}><div><b>{c.name}</b><small>{c.channel} · {c.recipients?.length || 0} recipients · {c.recipients?.filter(r => r.status === "SENT").length || 0} accepted · {c.recipients?.filter(r => r.status === "FAILED").length || 0} failed · {fmt(c.createdAt)}</small></div><span className={`status-pill status-${String(c.status).toLowerCase()}`}>{c.status}</span><button className="primary" disabled={c.status !== "DRAFT" || marketingBusy || c.channel !== "EMAIL"} onClick={() => sendMarketingCampaign(c._id)}>Review & Send</button></div>)}{!marketingCampaigns.length && <div className="empty">No campaigns created yet.</div>}</div>
        <Pager page={campaignPage} totalPages={Math.ceil(marketingCampaigns.length / 10)} total={marketingCampaigns.length} limit={10} onPage={setCampaignPage} onLimit={null} />
        <div className="infobox">Only leads with a verified email and recorded permission can be selected. Confirm that the recorded permission is genuine and covers marketing email. Website status “Not returned by Places” is not proof that a business has no website. WhatsApp campaigns remain disabled until Meta WhatsApp Business API is configured.</div>
      </section>}
      {page === "Admin Panel" && user.role === "admin" && <section className="panel admin-panel">
        <div className="paneltitle"><div><h2>Administrator console</h2><p>Manage staff access and review account security settings.</p></div><span className="pill">Administrator only</span></div>
        <div className="security-summary"><ShieldCheck /><div><b>Protected API session</b><small>HttpOnly session cookie · CSRF protection · role-based authorization · login rate limiting</small></div></div>
        <h3>Create team account</h3>
        <form className="formgrid admin-user-form" onSubmit={createAdminUser}>
          <label>Full name<input required minLength="2" maxLength="100" value={newUser.name} onChange={e => setNewUser(v => ({ ...v, name: e.target.value }))} /></label>
          <label>Email<input type="email" required value={newUser.email} onChange={e => setNewUser(v => ({ ...v, email: e.target.value }))} /></label>
          <label>Temporary password<input type="password" required minLength="12" value={newUser.password} onChange={e => setNewUser(v => ({ ...v, password: e.target.value }))} /></label>
          <label>Role<select value={newUser.role} onChange={e => setNewUser(v => ({ ...v, role: e.target.value }))}><option value="staff">Staff</option><option value="admin">Admin</option></select></label>
          <button className="primary"><UserPlus size={16} /> Create account</button>
        </form>
        <div className="infobox">Use a unique 12+ character password containing uppercase, lowercase, number and symbol. Give Administrator role only to trusted owners. Staff accounts cannot delete leads or manage users.</div>
        <h3>Team accounts</h3>
        <div className="tablewrap"><table className="admin-users-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead><tbody>{adminUsers.map(u => <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td><select value={u.role} onChange={e => updateAdminUser(u._id, { role: e.target.value })}><option value="staff">Staff</option><option value="admin">Admin</option></select></td><td>{u.active ? "Active" : "Disabled"}</td><td>{fmt(u.lastLoginAt)}</td><td><button className="outline" onClick={() => updateAdminUser(u._id, { active: !u.active })}>{u.active ? "Disable" : "Enable"}</button>{u._id !== user.id && <button className="danger-button" onClick={() => { if (confirm(`Permanently delete user ${u.email}?`)) api(`/auth/users/${u._id}`, { method: "DELETE" }).then(loadAdminUsers).catch(e => setMessage(e.message)); }}>Delete user</button>}</td></tr>)}</tbody></table></div>
      </section>}
      {page === "Activity Log" && <section className="panel"><div className="paneltitle"><div><h2>System activity</h2><p>Discovery, profile and outreach events.</p></div></div>{activity.length ? pageSlice(activity, activityPage, 20).map(a => <div className="activity" key={a._id}><span className="dot" /><div><b>{a.message}</b><small>{a.type} · {fmt(a.createdAt)}</small></div></div>) : <p className="empty">No activity recorded yet.</p>}<Pager page={activityPage} totalPages={Math.ceil(activity.length / 20)} total={activity.length} limit={20} onPage={setActivityPage} onLimit={null} /></section>}
      {page === "Settings" && <section className="panel"><div className="paneltitle"><div><h2>System configuration</h2><p>Environment and integration readiness.</p></div></div>
        {[["Coverage", "Rajasthan cities"], ["Discovery provider", "Google Places API (New) adapter"], ["Additional providers", "Adapter-ready; credentials and compliant source contracts required"], ["Database", "MongoDB Atlas"], ["API port", "5001"], ["Timezone", "Asia/Kolkata"], ["Daily schedule", "DAILY_DISCOVERY_ENABLED=true and DAILY_DISCOVERY_TIME=09:00"], ["Email workflow", "AWS SES v2; one-to-one send + reviewed bulk campaigns"], ["WhatsApp", "Manual wa.me contact active; bulk API pending Meta setup"], ["Chrome Extension", "Manual capture + dashboard launcher"]].map(([k, v]) => <div className="settingsrow" key={k}><b>{k}</b><span>{v}</span></div>)}
        <div className="infobox">Google Places data has usage, attribution, storage and caching requirements. Review current Google Maps Platform terms before production. The API does not provide an original Google listing-created date; V3 displays that as unavailable rather than inventing it. `not_found` website status means no website was returned by Places, not proof that no website exists.</div>
      </section>}
    </main>
    {deleteTarget && <div className="modalback" onClick={() => { if (!deleteBusy) { setDeleteTarget(null); setDeletePhrase(""); } }}><form className="modal danger-modal" onSubmit={e => { e.preventDefault(); deleteLeads(); }} onClick={e => e.stopPropagation()}><div className="paneltitle"><div><h2>Permanent deletion confirmation</h2><p>{deleteTarget.length} business lead(s) selected</p></div><button type="button" className="iconbtn" disabled={deleteBusy} onClick={() => { setDeleteTarget(null); setDeletePhrase(""); }}>×</button></div><p>This permanently deletes the selected business records and linked follow-ups, email drafts, campaign recipient references and attributable activity logs. This action cannot be undone.</p><label>Type DELETE to confirm<input autoComplete="off" value={deletePhrase} onChange={e => setDeletePhrase(e.target.value)} placeholder="DELETE" /></label><button className="danger-button" disabled={deletePhrase !== "DELETE" || deleteBusy}>{deleteBusy ? "Deleting…" : "Permanently delete records"}</button></form></div>}
    {campaignDraft && <div className="modalback" onClick={() => setCampaignDraft(null)}><form className="modal" onSubmit={createMarketingCampaign} onClick={e => e.stopPropagation()}><div className="paneltitle"><div><h2>Review email campaign</h2><p>{selectedMarketing.length} selected recipients. This creates a draft first; AWS SES sends only after you review and confirm.</p></div><button type="button" className="iconbtn" onClick={() => setCampaignDraft(null)}>×</button></div><label>Campaign name<input required value={campaignDraft.name} onChange={e => setCampaignDraft(v => ({ ...v, name: e.target.value }))} /></label><label>Subject<input required value={campaignDraft.subject} onChange={e => setCampaignDraft(v => ({ ...v, subject: e.target.value }))} /></label><label>Message<textarea rows="12" required value={campaignDraft.body} onChange={e => setCampaignDraft(v => ({ ...v, body: e.target.value }))} /></label><p className="email-disclaimer">Use {'{{business_name}}'} to personalize the message. Step 1: Save this draft. Step 2: In Campaign History choose Review & Send. Step 3: Confirm sending through AWS SES. Each recipient must have a verified email and recorded permission.</p><button className="primary" disabled={marketingBusy}>Save campaign draft</button></form></div>}
    {singleEmailDraft && <div className="modalback" onClick={() => setSingleEmailDraft(null)}><form className="modal" onSubmit={sendSingleEmail} onClick={e => e.stopPropagation()}><div className="paneltitle"><div><h2>Send one email via AWS SES</h2><p>{singleEmailDraft.businessName} · {singleEmailDraft.email}</p></div><button type="button" className="iconbtn" onClick={() => setSingleEmailDraft(null)}>×</button></div><label>Subject<input required value={singleEmailDraft.subject} onChange={e => setSingleEmailDraft(v => ({ ...v, subject: e.target.value }))} /></label><label>Message<textarea rows="10" required value={singleEmailDraft.body} onChange={e => setSingleEmailDraft(v => ({ ...v, body: e.target.value }))} /></label><p className="email-disclaimer">This sends immediately to this one verified, permission-recorded recipient after you confirm. An unsubscribe link is added automatically.</p><button className="primary" disabled={marketingBusy}>Send one email now</button></form></div>}
    {emailEditor && <div className="modalback" onClick={() => setEmailEditor(null)}><form className="modal" onSubmit={saveMarketingEmail} onClick={e => e.stopPropagation()}><div className="paneltitle"><div><h2>{emailEditor.email ? "Update business email" : "Add business email"}</h2><p>{emailEditor.businessName}</p></div><button type="button" className="iconbtn" onClick={() => setEmailEditor(null)}>×</button></div><label>Business email address<input type="email" required value={emailEditor.email} onChange={e => setEmailEditor(v => ({ ...v, email: e.target.value }))} placeholder="contact@business.com" /></label><label>Verification source<input required value={emailEditor.source} onChange={e => setEmailEditor(v => ({ ...v, source: e.target.value }))} placeholder="https://business.com/contact" /></label><label className="confirm-check"><input type="checkbox" checked={emailEditor.confirmed} onChange={e => setEmailEditor(v => ({ ...v, confirmed: e.target.checked }))} /> I personally checked that this email belongs to this business.</label><p className="email-disclaimer">This is manual verification by your team, not an automated mailbox validation service. Marketing permission is a separate step.</p><button className="primary" disabled={!emailEditor.confirmed || !emailEditor.email || !emailEditor.source}>Save verified email</button></form></div>}
    {emailDraft && <div className="modalback" onClick={() => setEmailDraft(null)}><form className="modal" onSubmit={createDraft} onClick={e => e.stopPropagation()}><div className="paneltitle"><div><h2>Create outreach draft</h2><p>Save for manual review and approval.</p></div><button type="button" className="iconbtn" onClick={() => setEmailDraft(null)}>×</button></div><label>Recipient email<input type="email" required value={emailDraft.recipient} onChange={e => setEmailDraft({ ...emailDraft, recipient: e.target.value })} /></label><label>Subject<input required value={emailDraft.subject} onChange={e => setEmailDraft({ ...emailDraft, subject: e.target.value })} /></label><label>Message<textarea rows="10" value={emailDraft.body} onChange={e => setEmailDraft({ ...emailDraft, body: e.target.value })} /></label><button className="primary" disabled={!emailDraft.recipient}>Save draft for approval</button></form></div>}
  </div>;
}


function googleBusinessUrl(lead) {
  const query = [lead?.businessName, lead?.address, lead?.city].filter(Boolean).join(", ");
  const params = new URLSearchParams({ api: "1", query: query || "business" });
  if (lead?.placeId) params.set("query_place_id", lead.placeId);
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

function StatusBadge({ status }) {
  const value = String(status || "NEW").toUpperCase();
  const known = ["NEW", "REVIEWED", "QUALIFIED", "CONTACTED", "REPLIED", "MEETING", "PROPOSAL", "WON", "LOST"];
  return <span className={`lead-status-badge status-${known.includes(value) ? value.toLowerCase() : "new"}`}>{value}</span>;
}

function LeadTable({ leads = [], onStatus, onEmail, isAdmin = false, selectedIds = [], onToggle, onTogglePage, onDelete }) {
  const ids = leads.map(lead => lead._id).filter(Boolean);
  const allSelected = ids.length > 0 && ids.every(id => selectedIds.includes(id));
  const someSelected = ids.some(id => selectedIds.includes(id));
  return <div className="tablewrap">
    <table className="lead-table">
      <thead><tr>
        {isAdmin && <th className="select-col"><input type="checkbox" aria-label="Select or deselect all leads on this page" checked={allSelected} ref={el => { if (el) el.indeterminate = !allSelected && someSelected; }} onChange={() => onTogglePage?.(ids)} /></th>}
        <th>Business</th><th>Industry</th><th>City</th><th>Address</th><th>Website</th><th>Phone</th><th>Email</th><th>Lead status</th><th>Discovered</th><th>Actions</th>
      </tr></thead>
      <tbody>
        {leads.map(lead => <tr key={lead._id}>
          {isAdmin && <td className="select-cell"><input type="checkbox" aria-label={`Select ${lead.businessName || "business"}`} checked={selectedIds.includes(lead._id)} onChange={() => onToggle?.(lead._id)} /></td>}
          <td className="business-name-cell"><b title={lead.businessName || ""}>{lead.businessName || "—"}</b><small>{lead.businessType || ""}</small></td>
          <td>{lead.industry || "—"}</td><td>{lead.city || "—"}</td>
          <td className="address-cell"><span>{lead.address || "—"}</span></td>
          <td>{lead.website ? <a href={lead.website} target="_blank" rel="noreferrer">Open website <ExternalLink size={13} /></a> : "—"}</td>
          <td>{lead.phone || "—"}</td><td>{lead.email || "—"}<small>{lead.emailStatus || ""}</small></td>
          <td className="status-cell"><StatusBadge status={lead.leadStatus} /><select aria-label={`Update status for ${lead.businessName || "business"}`} value={lead.leadStatus || "NEW"} onChange={e => onStatus?.(lead._id, e.target.value)}>{statuses.map(status => <option key={status} value={status}>{status}</option>)}</select></td>
          <td><small>{fmt(lead.firstDiscoveredAt)}</small></td>
          <td><div className="lead-row-actions">
            <a className="google-profile-action" href={googleBusinessUrl(lead)} target="_blank" rel="noreferrer" title="Open Google Business Profile / Maps listing" aria-label="Open Google Business Profile"><MapPinned size={16} /></a>
            {lead.email && <button type="button" className="textbtn" onClick={() => onEmail?.(lead)}>Email draft</button>}
            {isAdmin && <button type="button" className="row-delete-icon" title="Delete lead" aria-label="Delete lead" onClick={() => onDelete?.(lead._id)}><Trash2 size={16} /></button>}
          </div></td>
        </tr>)}
        {!leads.length && <tr><td colSpan={isAdmin ? 11 : 10} className="empty">No business leads found.</td></tr>}
      </tbody>
    </table>
  </div>;
}

function Pager({ page, totalPages, total, limit, onPage, onLimit }) {
  return <div className="pagination pager"><span>Showing {total ? ((page - 1) * limit + 1) : 0}–{Math.min(page * limit, total)} of {total}</span><div>{onLimit && <label>Rows <select value={limit} onChange={e => onLimit(Number(e.target.value))}>{[20, 40, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label>}<button className="outline" disabled={page <= 1} onClick={() => onPage(1)}>First</button><button className="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><b>Page {page} / {totalPages}</b><button className="outline" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button><button className="outline" disabled={page >= totalPages} onClick={() => onPage(totalPages)}>Last</button></div></div>;
}
function DiscoveryForm({ form, setField, options, cityList, categories, busy, onSubmit }) {
  return <form className="formgrid discoveryform" onSubmit={onSubmit}>
    <label>Industry<select value={form.industry} onChange={e => { setField("industry", e.target.value); setField("category", options.categories?.[e.target.value]?.[0] || ""); }}>{options.industries?.map(v => <option key={v}>{v}</option>)}</select></label>
    <label>Business category<select value={form.category} onChange={e => setField("category", e.target.value)}>{categories.map(v => <option key={v}>{v}</option>)}</select></label>
    <label>Target records<select value={form.targetCount} onChange={e => setField("targetCount", Number(e.target.value))}>{[20, 40, 50, 100, 200, 500].map(v => <option key={v} value={v}>{v} leads</option>)}</select></label>
    <div className="wide city-picker"><div className="city-picker-head"><b>Cities to include</b><span>{form.cities.length} selected</span><button type="button" className="textbtn" onClick={() => setField("cities", cityList)}>Select all</button><button type="button" className="textbtn" onClick={() => setField("cities", [])}>Clear</button></div><div className="city-grid">{cityList.map(v => <label key={v} className="city-option"><input type="checkbox" checked={form.cities.includes(v)} onChange={e => setField("cities", e.target.checked ? [...form.cities, v] : form.cities.filter(x => x !== v))} />{v}</label>)}</div><small>Select one or more Rajasthan cities.</small></div>
    <button className="primary" disabled={busy}><Search size={17} />{busy ? "Discovering…" : "Start discovery campaign"}</button>
  </form>;
}
function LoginScreen({ form, setForm, onSubmit, busy, setupRequired, message }) {
  return <div className="auth-screen"><form className="auth-card" onSubmit={onSubmit}><div className="auth-brand">S</div><h1>StackEarn Lead Finder</h1><p>Secure administrator and team sign-in</p>{setupRequired && <div className="infobox">No administrator account exists yet. Run the one-time create-admin command from the deployment instructions before signing in.</div>}{message && <div className="auth-error">{message}</div>}<label>Email address<input type="email" autoComplete="username" required value={form.email} onChange={e => setForm(v => ({ ...v, email: e.target.value }))} /></label><label>Password<input type="password" autoComplete="current-password" required value={form.password} onChange={e => setForm(v => ({ ...v, password: e.target.value }))} /></label><button className="primary" disabled={busy || setupRequired}>{busy ? "Signing in…" : "Sign in securely"}</button><small>Access is invite-only. There is no public registration page.</small></form></div>;
}

createRoot(document.getElementById("root")).render(<App />);
