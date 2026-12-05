import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { createRoot } from 'react-dom/client';
import {
  ArrowDown, ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays,
  Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, Clock3, ContactRound,
  Download, Ellipsis, FileText, Filter, Gauge, Globe2, HelpCircle, LayoutDashboard,
  Link2, ListFilter, LockKeyhole, LogOut, Mail, MessageCircle, MessageSquareText, MoreHorizontal, Plus,
  Search, Send, Settings2, ShieldCheck, Smartphone, Sparkles, Users, Wallet,
  X, Zap
} from 'lucide-react';
import './style.css';

const startingContacts = [];
const startingCampaigns = [];
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;
const nav = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Messages', icon: MessageSquareText },
  { label: 'Contacts', icon: ContactRound },
  { label: 'Schedule', icon: CalendarDays },
];
const colorNames = ['lilac', 'peach', 'mint', 'blue', 'rose', 'yellow'];
const normalizePhone = (value) => {
  const raw = String(value || '').trim();
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return `+${digits}`;
  if (digits.startsWith('233')) return `+${digits}`;
  if (digits.startsWith('0')) return `+233${digits.slice(1)}`;
  return digits ? `+233${digits}` : '';
};

const isE164 = (value) => {
  if (!String(value).startsWith('+')) return false;
  const digits = String(value).slice(1);
  return digits.length >= 8 && digits.length <= 15 && digits[0] !== '0' && [...digits].every(char => char >= '0' && char <= '9');
};

function App() {
  const [page, setPage] = useState('Overview');
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [contacts, setContacts] = useState(startingContacts);
  const [campaigns, setCampaigns] = useState(startingCampaigns);
  const [composerOpen, setComposerOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [contactModal, setContactModal] = useState(false);
  const [contactDraft, setContactDraft] = useState({ name: '', phone: '', group: 'Friends' });

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/service-worker.js').catch(() => {});
  }, []);

  useEffect(() => {
    setIsInstalled(window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
    const onBeforeInstall = (event) => { event.preventDefault(); setInstallPrompt(event); };
    const onInstalled = () => { setIsInstalled(true); setInstallPrompt(null); };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthLoading(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession); setAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) { setContacts([]); setCampaigns([]); return; }
    try {
      const newContactsKey = `hump-sms-contacts-${userId}`;
      const newCampaignsKey = `hump-sms-campaigns-${userId}`;
      const contactsValue = localStorage.getItem(newContactsKey) ?? localStorage.getItem(`nudge-live-contacts-${userId}`) ?? '[]';
      const campaignsValue = localStorage.getItem(newCampaignsKey) ?? localStorage.getItem(`nudge-live-campaigns-${userId}`) ?? '[]';
      setContacts(JSON.parse(contactsValue));
      setCampaigns(JSON.parse(campaignsValue));
      if (!localStorage.getItem(newContactsKey)) localStorage.setItem(newContactsKey, contactsValue);
      if (!localStorage.getItem(newCampaignsKey)) localStorage.setItem(newCampaignsKey, campaignsValue);
    } catch {
      setContacts([]); setCampaigns([]);
    }
  }, [session?.user?.id]);

  const flash = (message) => { setToast(message); window.clearTimeout(window.__toastTimer); window.__toastTimer = window.setTimeout(() => setToast(''), 3000); };
  const updateContacts = (next) => { setContacts(next); if (session?.user?.id) localStorage.setItem(`hump-sms-contacts-${session.user.id}`, JSON.stringify(next)); };
  const updateCampaigns = (next) => { setCampaigns(next); if (session?.user?.id) localStorage.setItem(`hump-sms-campaigns-${session.user.id}`, JSON.stringify(next)); };
  const saveMessage = async (message) => {
    if (message.status === 'Scheduled') {
      updateCampaigns([message, ...campaigns]); setComposerOpen(false);
      flash('Reminder saved in this browser only. It will not auto-send yet.');
      return true;
    }
    if (!message.destinations?.length) { flash('Select at least one valid recipient.'); return false; }
    const confirmed = window.confirm(`Send this SMS to ${message.destinations.length} recipient${message.destinations.length === 1 ? '' : 's'} using the Hump Credit SMSOnlineGH account? Provider charges may apply.`);
    if (!confirmed) return false;
    const { data, error } = await supabase.functions.invoke('hump-sms-send', {
      body: { to: message.destinations, message: message.text },
    });
    if (error || !data?.success) {
      let messageText = data?.error || error?.message || 'The SMS could not be submitted.';
      if (error?.context?.clone) {
        try { const detail = await error.context.clone().json(); messageText = detail?.error || messageText; } catch { /* keep SDK error text */ }
      }
      flash(messageText);
      return false;
    }
    const sent = { ...message, status: 'Submitted', date: 'Just now', sender: data.sender };
    updateCampaigns([sent, ...campaigns]); setComposerOpen(false);
    flash(`Submitted to SMSOnlineGH for ${data.recipientCount} recipient${data.recipientCount === 1 ? '' : 's'}.`);
    return true;
  };
  const addContact = (e) => {
    e.preventDefault();
    if (!contactDraft.name.trim() || !contactDraft.phone.trim()) return;
    const name = contactDraft.name.trim();
    const phone = normalizePhone(contactDraft.phone);
    if (!isE164(phone)) { flash('Enter a valid phone number with country code.'); return; }
    updateContacts([{ ...contactDraft, name, phone, initials: name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase(), color: colorNames[contacts.length % colorNames.length] }, ...contacts]);
    setContactModal(false); setContactDraft({ name: '', phone: '', group: 'Friends' }); flash('Contact added.');
  };
  const removeCampaign = (campaign) => { updateCampaigns(campaigns.filter(item => item !== campaign)); flash('Message removed.'); };
  const installApp = async () => {
    if (isInstalled) { flash('Hump SMS is already installed on this device.'); return; }
    if (!installPrompt) { flash('Use your browser menu: Install app or Add to Home Screen. iPhone users can open Share → Add to Home Screen.'); return; }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === 'accepted') setIsInstalled(true);
    setInstallPrompt(null);
  };

  if (!supabase) return <ConnectionNotice />;
  if (authLoading) return <AuthLoading />;
  if (!session) return <SignIn supabase={supabase} />;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><img src="/hump-logo.png" alt="" /></div><span>Hump SMS</span><span className="beta-pill">BETA</span></div>
      <div className="workspace"><div className="workspace-avatar">E</div><div className="workspace-copy"><strong>Hump Credit</strong><small>SMS gateway account</small></div><ChevronDown size={15} /></div>
      <div className="nav-label">WORKSPACE</div>
      <nav className="nav-list">
        {nav.map(item => <button key={item.label} className={`nav-item ${page === item.label ? 'active' : ''}`} onClick={() => setPage(item.label)}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.count && <span className="nav-count">{item.count}</span>}</button>)}
      </nav>
      <div className="nav-label tools-label">TOOLS</div>
      <nav className="nav-list">
        <button className={`nav-item ${page === 'Sender IDs' ? 'active' : ''}`} onClick={() => setPage('Sender IDs')}><ShieldCheck size={18} strokeWidth={1.8}/><span>Sender IDs</span><span className="mini-dot"></span></button>
        <button className={`nav-item ${page === 'Settings' ? 'active' : ''}`} onClick={() => setPage('Settings')}><Settings2 size={18} strokeWidth={1.8}/><span>Settings</span></button>
      </nav>
      <div className="sidebar-bottom">
        <div className="plan-card"><div className="plan-top"><span className="plan-icon"><Zap size={15} fill="currentColor" /></span><span>SMS ROUTE</span><span className="plan-tag">CONFIG</span></div><div className="credit-line"><strong>SMSOnlineGH</strong></div><p>Charges follow the Hump Credit gateway account.</p><button onClick={() => setPage('Sender IDs')}>Sender details <ArrowRight size={14}/></button></div>
        <button className="help-link" onClick={() => flash('Help centre coming soon.')}><HelpCircle size={17}/> Help & support <ArrowUpRight size={14}/></button>
        <button type="button" className="profile-row" title="Sign out" onClick={() => supabase.auth.signOut()}><div className="profile-avatar">{(session.user.email || 'HC').slice(0,2).toUpperCase()}</div><div className="profile-info"><strong>{session.user.email || 'Hump Credit user'}</strong><small>Sign out</small></div><LogOut size={17}/></button>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="mobile-brand"><div className="brand-mark"><img src="/hump-logo.png" alt="" /></div><b>Hump SMS</b></div><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14}/><strong>{page}</strong></div><div className="topbar-actions"><div className="top-search"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search anything"/><kbd>⌘ K</kbd></div><button className="icon-button notification" onClick={() => flash('You’re all caught up.')} aria-label="Notifications"><Bell size={18}/><i></i></button><button className="top-avatar top-avatar-button" title="Sign out" onClick={() => supabase.auth.signOut()}>{(session.user.email||'HC').slice(0,2).toUpperCase()}</button></div></header>
      <div className="page-content">
        {page === 'Overview' && <Overview campaigns={campaigns} contacts={contacts} onCompose={() => setComposerOpen(true)} onNavigate={setPage} onRemove={removeCampaign} />}
        {page === 'Messages' && <Messages campaigns={campaigns} onCompose={() => setComposerOpen(true)} onRemove={removeCampaign} search={search} />}
        {page === 'Contacts' && <Contacts contacts={contacts} onAdd={() => setContactModal(true)} search={search} />}
        {page === 'Schedule' && <Schedule campaigns={campaigns} onCompose={() => setComposerOpen(true)} onRemove={removeCampaign} />}
        {page === 'Sender IDs' && <SenderIds flash={flash} />}
        {page === 'Settings' && <Settings flash={flash} session={session} installPrompt={installPrompt} isInstalled={isInstalled} onInstall={installApp} />}
        <AppFooter />
      </div>
    </main>
    {composerOpen && <Composer contacts={contacts} onClose={() => setComposerOpen(false)} onSave={saveMessage} />}
    {contactModal && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setContactModal(false)}><div className="small-modal"><div className="modal-title"><div><span className="eyebrow">YOUR ADDRESS BOOK</span><h2>Add a contact</h2></div><button className="icon-button" onClick={() => setContactModal(false)}><X size={19}/></button></div><form onSubmit={addContact}><label>Full name<input autoFocus placeholder="e.g. Ama Serwaa" value={contactDraft.name} onChange={e => setContactDraft({...contactDraft, name: e.target.value})}/></label><label>Phone number<input placeholder="+233 20 000 0000" value={contactDraft.phone} onChange={e => setContactDraft({...contactDraft, phone: e.target.value})}/></label><label>Group<select value={contactDraft.group} onChange={e => setContactDraft({...contactDraft, group: e.target.value})}><option>Friends</option><option>Family</option><option>Work</option></select></label><div className="modal-actions"><button type="button" className="button secondary" onClick={() => setContactModal(false)}>Cancel</button><button className="button primary">Save contact <ArrowRight size={15}/></button></div></form></div></div>}
    {toast && <div className="toast"><span><Check size={15}/></span>{toast}</div>}
  </div>;
}

function ConnectionNotice(){return <div className="auth-screen"><div className="auth-card"><div className="brand"><div className="brand-mark"><img src="/hump-logo.png" alt="" /></div><span>Hump SMS</span></div><span className="eyebrow">SETUP REQUIRED</span><h1>Connect this app to Supabase</h1><p>Set the public Supabase URL and publishable key in your local environment, then restart the dev server. Never put service-role or SMS gateway keys in browser code.</p><code>VITE_SUPABASE_URL<br/>VITE_SUPABASE_ANON_KEY</code></div></div>}
function AuthLoading(){return <div className="auth-screen"><div className="auth-card loading-card"><div className="brand-mark"><img src="/hump-logo.png" alt="" /></div><h2>Checking your session</h2><p>Connecting securely to Hump Credit.</p></div></div>}
function SignIn({supabase}){const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const submit=async(e)=>{e.preventDefault();setError('');setNotice('');setLoading(true);const {error:authError}=await supabase.auth.signInWithPassword({email:email.trim(),password});setLoading(false);if(authError)setError(authError.message);else setNotice('Signed in. Checking your Hump Credit account…');};return <div className="auth-screen"><div className="auth-card"><div className="brand auth-brand"><div className="brand-mark"><img src="/hump-logo.png" alt="" /></div><span>Hump SMS</span><span className="beta-pill">SMS</span></div><span className="eyebrow">HUMP CREDIT GATEWAY</span><h1>Sign in to send</h1><p>Use your existing Hump Credit account. Authenticated Hump Credit staff with a dispatch-enabled role can send SMS. New staff accounts receive access from their Hump Credit role.</p><form onSubmit={submit}><label><span>Email address</span><div className="auth-input"><Mail size={16}/><input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com"/></div></label><label><span>Password</span><div className="auth-input"><LockKeyhole size={16}/><input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your Hump Credit password"/></div></label>{error&&<div className="auth-error">{error}</div>}{notice&&<div className="auth-notice">{notice}</div>}<button className="button primary auth-submit" disabled={loading}>{loading?'Signing in…':'Continue securely'} <ArrowRight size={15}/></button></form><div className="auth-foot"><ShieldCheck size={15}/> Signup is disabled. This app does not create or change Hump Credit accounts.</div></div><AppFooter/><span className="auth-caption">Your gateway credentials stay on Hump Credit’s server.</span></div>}

function AppFooter(){return <footer className="app-footer"><img src="/hump-logo.png" alt="Hump Credit logo"/><span>Developed by <strong>Hump Credit</strong></span></footer>}

function PageHeading({ eyebrow, title, description, action, actionText='New message', actionIcon: Icon=Plus }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action && <button className="button primary heading-button" onClick={action}><Icon size={16}/>{actionText}</button>}</div>;
}
function Overview({ campaigns, contacts, onCompose, onNavigate, onRemove }) {
  const submitted = campaigns.filter(c => c.status === 'Submitted');
  const sentCount = submitted.reduce((sum, item) => sum + item.recipients, 0);
  const reachedCount = new Set(submitted.flatMap(item => item.destinations || [])).size;
  const scheduled = campaigns.filter(c => c.status === 'Scheduled').length;
  return <>
    <PageHeading eyebrow={new Intl.DateTimeFormat('en-GH',{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date()).toUpperCase()} title="SMS, simply sorted." description="Your messages, people, and plans — all in one place." action={onCompose} actionText="Write a message" actionIcon={Plus}/>
    <div className="demo-banner live-banner"><div className="demo-icon"><Zap size={16}/></div><div><strong>Hump Credit SMSOnlineGH route is configured</strong><span>Immediate sends will use the Hump Credit sender and account after you confirm. Sender ID and charges are managed by Hump Credit.</span></div><button onClick={() => onNavigate('Sender IDs')}>Sender details <ArrowRight size={14}/></button></div>
    <section className="stats-grid">
      <StatCard icon={MessageSquareText} label="Submitted to gateway" value={sentCount.toLocaleString()} delta="Live" note="SMSOnlineGH accepted" color="violet" trend="up"/>
      <StatCard icon={Users} label="Unique recipients" value={reachedCount.toLocaleString()} delta="Live" note="Based on submitted messages" color="green" trend="up"/>
      <StatCard icon={CheckCheck} label="Delivery receipts" value="—" delta="Unavailable" note="Not exposed in this integration" color="orange" trend="clock"/>
      <StatCard icon={Clock3} label="Local reminders" value={String(scheduled).padStart(2,'0')} delta="Not auto-sent" note="Saved in this browser only" color="blue" trend="clock"/>
    </section>
    <div className="dashboard-grid">
      <section className="panel activity-panel"><div className="panel-heading"><div><h2>Message activity</h2><p>Gateway submission analytics</p></div><span className="stat-tag">Live data</span></div><div className="activity-empty"><div className="activity-empty-icon"><Gauge size={20}/></div><strong>{sentCount ? `${sentCount} recipient submissions recorded locally` : 'Your message activity will appear here'}</strong><span>Delivery reports and long-term analytics are not exposed by this SMSOnlineGH integration yet.</span></div></section>
      <section className="panel quick-panel"><div className="panel-heading"><div><h2>Quick send</h2><p>Send a little something</p></div><span className="quick-icon"><Zap size={16}/></span></div><button className="quick-action" onClick={onCompose}><span className="quick-action-icon mint-bg"><MessageSquareText size={17}/></span><span><strong>Write a message</strong><small>Start with a blank message</small></span><ArrowRight size={16}/></button><button className="quick-action" onClick={onCompose}><span className="quick-action-icon peach-bg"><Users size={17}/></span><span><strong>Message a group</strong><small>Reach your people at once</small></span><ArrowRight size={16}/></button><button className="quick-action" onClick={onCompose}><span className="quick-action-icon blue-bg"><CalendarDays size={17}/></span><span><strong>Schedule a reminder</strong><small>Send it when it matters</small></span><ArrowRight size={16}/></button><div className="quick-foot"><ShieldCheck size={14}/> Thoughtful messaging starts with consent.</div></section>
    </div>
    <div className="lower-grid"><section className="panel recent-panel"><div className="panel-heading"><div><h2>Recent messages</h2><p>Your latest activity at a glance</p></div><button className="text-button" onClick={() => onNavigate('Messages')}>View all <ArrowRight size={15}/></button></div>{campaigns.length?<CampaignTable campaigns={campaigns.slice(0,4)} onRemove={onRemove}/>:<div className="empty-state compact-empty"><MessageSquareText size={23}/><b>No messages submitted yet</b><span>Your confirmed SMS submissions will appear here.</span></div>}</section><section className="panel audience-panel"><div className="panel-heading"><div><h2>Your people</h2><p>Good things are better shared</p></div><button className="more-button" onClick={() => onNavigate('Contacts')}><MoreHorizontal size={20}/></button></div><div className="audience-number"><strong>{contacts.length.toString().padStart(2,'0')}</strong><span>people in your circle</span></div><div className="avatar-stack">{contacts.slice(0,5).map(c => <Avatar key={c.phone} contact={c}/ >)}<button className="avatar-more" onClick={() => onNavigate('Contacts')}>+{Math.max(contacts.length-5,0)}</button></div><div className="group-list">{['Family','Friends','Work'].map((group,i) => <div className="group-line" key={group}><span className={`group-color group-${i}`}></span><span>{group}</span><strong>{contacts.filter(c=>c.group===group).length.toString().padStart(2,'0')}</strong></div>)}</div><button className="manage-link" onClick={() => onNavigate('Contacts')}>Manage contacts <ArrowRight size={15}/></button></section></div>
    <div className="footer-note"><ShieldCheck size={14}/> Your contacts stay yours. We never send without your say-so.</div>
  </>;
}
function StatCard({ icon: Icon, label, value, delta, note, color, trend }) { return <div className="stat-card"><div className="stat-top"><span className={`stat-icon ${color}`}><Icon size={17} strokeWidth={1.9}/></span>{trend==='clock' ? <span className="stat-tag">{delta}</span> : <span className="stat-delta"><ArrowUpRight size={13}/>{delta}</span>}</div><div className="stat-value">{value}</div><div className="stat-label">{label}</div><div className="stat-note">{trend==='clock'?<Clock3 size={12}/>:null}{note}</div></div>; }
function ActivityChart(){return <div className="chart"><div className="chart-y"><span>400</span><span>300</span><span>200</span><span>100</span><span>0</span></div><div className="chart-content"><div className="chart-gridlines"><i/><i/><i/><i/><i/></div><svg viewBox="0 0 700 184" preserveAspectRatio="none" className="chart-svg" aria-label="Message activity graph"><defs><linearGradient id="fillSent" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#97ba92" stopOpacity=".2"/><stop offset="100%" stopColor="#97ba92" stopOpacity="0"/></linearGradient></defs><path d="M0 128 C35 118 45 143 82 115 S130 78 170 100 S214 124 250 86 S298 75 335 80 S385 105 420 72 S471 98 505 60 S552 81 586 53 S641 48 700 30 L700 184 L0 184Z" fill="url(#fillSent)"/><path d="M0 128 C35 118 45 143 82 115 S130 78 170 100 S214 124 250 86 S298 75 335 80 S385 105 420 72 S471 98 505 60 S552 81 586 53 S641 48 700 30" fill="none" stroke="#8bab83" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/><path d="M0 148 C35 142 45 151 82 136 S130 104 170 121 S214 137 250 112 S298 101 335 111 S385 127 420 94 S471 115 505 87 S552 104 586 77 S641 70 700 52" fill="none" stroke="#c3d5bd" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke"/><circle cx="505" cy="60" r="5" fill="#fff" stroke="#8bab83" strokeWidth="3"/></svg><div className="chart-tooltip"><small>Friday, May 23</small><b>326 messages</b><span>Delivered <strong>318</strong></span></div></div></div>}
function Avatar({contact, small=false}){return <span className={`contact-avatar ${contact.color} ${small?'small':''}`}>{contact.initials}</span>}
function CampaignTable({campaigns,onRemove}){return <div className="table-wrap"><table className="campaign-table"><thead><tr><th>MESSAGE</th><th>RECIPIENTS</th><th>DATE</th><th>STATUS</th><th></th></tr></thead><tbody>{campaigns.map((c,i)=><tr key={`${c.title}-${i}`}><td><div className="campaign-name"><span className={`campaign-icon ${c.status==='Scheduled'?'scheduled':''}`}><MessageSquareText size={15}/></span><span><strong>{c.title}</strong><small>{c.text}</small></span></div></td><td><span className="recipient-count"><Users size={13}/>{c.recipients}</span></td><td className="date-cell">{c.date}</td><td><span className={`status-pill ${c.status.toLowerCase()}`}><i></i>{c.status}</span></td><td><button className="row-more" title="Remove" onClick={()=>onRemove(c)}><MoreHorizontal size={17}/></button></td></tr>)}</tbody></table></div>}

function Messages({campaigns,onCompose,onRemove,search}){const [filter,setFilter]=useState('All messages');const list=campaigns.filter(c=>(filter==='All messages'||c.status===filter)&&(!search||c.title.toLowerCase().includes(search.toLowerCase())||c.text.toLowerCase().includes(search.toLowerCase())));return <><PageHeading eyebrow="YOUR OUTBOX" title="Messages" description="Every thoughtful note, all in one place." action={onCompose} actionText="New message"/><div className="list-toolbar"><div className="filter-tabs">{['All messages','Scheduled','Submitted'].map(f=><button className={filter===f?'selected':''} onClick={()=>setFilter(f)} key={f}>{f}<span>{f==='All messages'?campaigns.length:campaigns.filter(c=>c.status===f).length}</span></button>)}</div><button className="select-button"><Filter size={14}/> Filter <ChevronDown size={13}/></button></div><section className="panel full-list"><CampaignTable campaigns={list} onRemove={onRemove}/>{!list.length&&<div className="empty-state"><MessageSquareText size={26}/><b>No messages found</b><span>Try another filter or start a new message.</span></div>}</section></>}
function Contacts({contacts,onAdd,search}){const [group,setGroup]=useState('All people');const [query,setQuery]=useState('');const filtered=contacts.filter(c=>(group==='All people'||c.group===group)&&(`${c.name} ${c.phone}`.toLowerCase().includes((query||search).toLowerCase())));return <><PageHeading eyebrow="YOUR ADDRESS BOOK" title="Your people" description="Keep your favorite people close, wherever they are." action={onAdd} actionText="Add contact"/><div className="contact-summary"><div className="summary-people"><div className="summary-icon"><Users size={18}/></div><span><strong>{contacts.length} people</strong><small>across {new Set(contacts.map(c=>c.group)).size} groups</small></span></div><div className="contact-tools"><div className="inline-search"><Search size={15}/><input placeholder="Find someone..." value={query} onChange={e=>setQuery(e.target.value)}/></div><button className="button secondary" onClick={()=>alert('CSV import is planned for the connected version.') }><Download size={15}/> Import</button><button className="button secondary" onClick={()=>alert('Contact picker is available in the native mobile version.') }><Smartphone size={15}/> Phonebook</button></div></div><div className="contact-layout"><aside className="group-sidebar"><span className="eyebrow">CONTACT GROUPS</span><button className={`group-filter ${group==='All people'?'active':''}`} onClick={()=>setGroup('All people')}><Users size={16}/> All people <span>{contacts.length}</span></button>{['Family','Friends','Work'].map((g,i)=><button key={g} className={`group-filter ${group===g?'active':''}`} onClick={()=>setGroup(g)}><span className={`group-color group-${i}`}></span>{g}<span>{contacts.filter(c=>c.group===g).length}</span></button>)}<button className="add-group" onClick={()=>alert('Custom groups are coming soon.')}><Plus size={15}/> Create a group</button></aside><section className="panel contacts-panel"><div className="contact-panel-heading"><strong>{group}</strong><span>{filtered.length} contacts</span><button className="select-button"><ListFilter size={14}/> Sort <ChevronDown size={13}/></button></div><div className="contacts-list">{filtered.map(c=><div className="contact-row" key={c.phone}><Avatar contact={c}/><span className="contact-data"><strong>{c.name}</strong><small>{c.phone}</small></span><span className="group-chip">{c.group}</span><button className="contact-send" onClick={()=>alert('Select “New message” to compose a note for '+c.name+'.')}><MessageSquareText size={16}/></button><button className="row-more"><MoreHorizontal size={18}/></button></div>)}{!filtered.length&&<div className="empty-state"><Users size={26}/><b>No people in this group yet</b><span>Add a contact to get started.</span></div>}</div></section></div></>}
function Schedule({campaigns,onCompose,onRemove}){const scheduled=campaigns.filter(c=>c.status==='Scheduled');const today=new Date();const monthStart=new Date(today.getFullYear(),today.getMonth(),1);const monthOffset=(monthStart.getDay()+6)%7;const daysInMonth=new Date(today.getFullYear(),today.getMonth()+1,0).getDate();const calendarCells=Array.from({length:Math.ceil((monthOffset+daysInMonth)/7)*7},(_,i)=>{const day=i-monthOffset+1;return {day:day<1?new Date(today.getFullYear(),today.getMonth(),0).getDate()+day:day>daysInMonth?day-daysInMonth:day,muted:day<1||day>daysInMonth,today:day===today.getDate()}});return <><PageHeading eyebrow="MAKE IT A MOMENT" title="Your schedule" description="A good message, at just the right time." action={onCompose} actionText="Schedule a message" actionIcon={CalendarDays}/><div className="schedule-summary"><div className="schedule-summary-icon"><CalendarDays size={21}/></div><div><strong>{scheduled.length} messages coming up</strong><span>Reminders are saved in this browser only; they will not automatically send.</span></div><div className="schedule-date">{today.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'}).toUpperCase()}</div></div><div className="schedule-layout"><section className="panel schedule-list"><div className="panel-heading"><div><h2>Coming up</h2><p>Your next thoughtful moments</p></div><button className="select-button">All dates <ChevronDown size={14}/></button></div>{scheduled.length?scheduled.map((c,i)=><div className="scheduled-card" key={i}><div className="schedule-time"><b>{c.date.match(/\d{1,2}:\d{2}\s?(?:AM|PM)/i)?.[0]||'Later'}</b><span>Today</span></div><div className="schedule-line"><i></i></div><div className="scheduled-content"><span className="scheduled-type"><CalendarDays size={13}/> REMINDER</span><h3>{c.title}</h3><p>{c.text}</p><div className="scheduled-meta"><Users size={13}/>{c.recipients} recipients <span>·</span> <span className="status-pill scheduled"><i></i>Scheduled</span></div></div><button className="row-more" onClick={()=>onRemove(c)}><MoreHorizontal size={18}/></button></div>):<div className="empty-state"><CalendarDays size={27}/><b>Your calendar has room for a little kindness</b><span>Schedule a message to get started.</span></div>}<div className="schedule-tip"><Sparkles size={15}/><span><strong>Reminder only for now.</strong> Saved reminders stay on this device and do not automatically send through SMSOnlineGH yet.</span></div></section><aside className="panel calendar-card"><div className="calendar-header"><button onClick={()=>{}}><ChevronLeft size={17}/></button><strong>{today.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</strong><button onClick={()=>{}}><ChevronRight size={17}/></button></div><div className="calendar-grid calendar-days">{['M','T','W','T','F','S','S'].map((d,i)=><span key={i}>{d}</span>)}</div><div className="calendar-grid calendar-dates">{calendarCells.map((cell,i)=><button key={i} className={`${cell.today?'today':''} ${cell.muted?'muted':''} ${cell.today&&scheduled.length?'has-event':''}`}>{cell.day}</button>)}</div><div className="calendar-key"><i></i>Scheduled message</div><div className="timezone-note"><Globe2 size={14}/> All times shown in GMT</div></aside></div></>}
function SenderIds(){return <><PageHeading eyebrow="SENDER IDENTITY" title="Sender ID" description="The active sender is controlled by the Hump Credit SMS gateway."/><div className="provider-alert"><ShieldCheck size={19}/><div><strong>Hump Credit SMSOnlineGH is the active route</strong><span>The sender ID is read securely from the Hump Credit Supabase secret and is never accepted from the browser. This app cannot spoof or choose arbitrary identities.</span></div></div><section className="panel sender-panel"><div className="panel-heading"><div><h2>Gateway configuration</h2><p>Managed by the Hump Credit project administrators</p></div><span className="status-pill submitted"><i></i>Configured</span></div><div className="sender-detail-grid"><div><small>SMS PROVIDER</small><strong>SMSOnlineGH</strong></div><div><small>API ROUTE</small><strong>Hump Credit Supabase Edge Function</strong></div><div><small>SENDER ID</small><strong>Configured in Supabase · hidden in client</strong></div><div><small>ACCESS</small><strong>Authenticated Hump Credit admins only</strong></div></div></section><div className="info-callout"><MessageCircle size={17}/><span><strong>About replies</strong> Whether recipients can reply depends on the approved sender ID and SMSOnlineGH route. Marketing messages may still need a working opt-out method.</span></div></>}
function Settings({flash,session,installPrompt,isInstalled,onInstall}){return <><PageHeading eyebrow="MAKE IT YOURS" title="Settings" description="Keep your account and messaging preferences in good shape."/><div className="install-card"><span className="install-card-icon"><Smartphone size={19}/></span><span><strong>Install Hump SMS</strong><small>Use it like an app on your phone, tablet, laptop, or PC. Offline access is limited to the cached app shell.</small></span><button className="button secondary" onClick={onInstall}>{isInstalled?'Installed':installPrompt?'Install app':'How to install'} <ArrowRight size={14}/></button></div><div className="settings-layout"><div className="settings-nav"><button className="active"><Settings2 size={16}/> General</button><button onClick={()=>flash('Account settings are coming soon.')}><ShieldCheck size={16}/> Security</button><button onClick={()=>flash('Notifications settings are coming soon.')}><Bell size={16}/> Notifications</button><button onClick={()=>flash('SMSOnlineGH settings are managed in the Hump Credit Supabase project.')}><Link2 size={16}/> SMS provider</button></div><section className="panel settings-panel"><div className="settings-section"><span className="eyebrow">PROFILE</span><h2>Your details</h2><p>Your Hump SMS account details.</p><div className="settings-form"><label>Full name<input defaultValue="Elorm Kofi Amelordzi"/></label><label>Email address<input defaultValue={session?.user?.email||''} readOnly/></label><label>Time zone<select defaultValue="GMT"><option value="GMT">GMT — Accra</option><option>UTC</option></select></label></div></div><div className="settings-section"><span className="eyebrow">MESSAGING</span><h2>Sending preferences</h2><p>Set some guardrails for your messages.</p><div className="setting-row"><span><strong>Require confirmation for bulk sends</strong><small>Review message and recipient count before sending.</small></span><Toggle checked/></div><div className="setting-row"><span><strong>Quiet hours</strong><small>Pause non-urgent scheduled messages overnight.</small></span><Toggle checked/></div><div className="setting-row"><span><strong>Delivery notifications</strong><small>Get a heads-up when messages are delivered or fail.</small></span><Toggle/></div></div><div className="settings-save"><span><ShieldCheck size={14}/> Settings are saved locally in this demo.</span><button className="button primary" onClick={()=>flash('Your preferences are saved.')}>Save changes <Check size={15}/></button></div></section></div></>}
function Toggle({checked=false}){const [value,setValue]=useState(checked);return <button className={`toggle ${value?'on':''}`} onClick={()=>setValue(!value)} aria-pressed={value}><i/></button>}

function Composer({contacts,onClose,onSave}){
  const [step,setStep]=useState(1);
  const [recipientMode,setRecipientMode]=useState('people');
  const [selected,setSelected]=useState([]);
  const [groups,setGroups]=useState([]);
  const [number,setNumber]=useState('');
  const [message,setMessage]=useState('');
  const [schedule,setSchedule]=useState(false);
  const [date,setDate]=useState(()=>{const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;});
  const [time,setTime]=useState('18:30');
  const [sending,setSending]=useState(false);
  const manualNumber=normalizePhone(number);
  const destinations=recipientMode==='people'
    ? contacts.filter(c=>selected.includes(c.phone)).map(c=>normalizePhone(c.phone))
    : recipientMode==='group'
      ? contacts.filter(c=>groups.includes(c.group)).map(c=>normalizePhone(c.phone))
      : (manualNumber?[manualNumber]:[]);
  const uniqueDestinations=[...new Set(destinations)];
  const recipientCount=uniqueDestinations.length;
  const toggleContact=(phone)=>setSelected(selected.includes(phone)?selected.filter(p=>p!==phone):[...selected,phone]);
  const toggleGroup=(value)=>setGroups(groups.includes(value)?groups.filter(g=>g!==value):[...groups,value]);
  const chars=message.length;
  const canNext=recipientCount>0;
  const submit=async()=>{
    if(!message.trim()||!recipientCount||sending)return;
    const when=schedule?new Date(`${date}T${time}:00`).toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Just now';
    setSending(true);
    try {
      await onSave({title:message.trim().slice(0,40)+(message.trim().length>40?'…':''),recipients:recipientCount,destinations:uniqueDestinations,date:when,status:schedule?'Scheduled':'Ready',text:message.trim(),type:schedule?'reminder':'outbound'});
    } finally { setSending(false); }
  };
  return <div className="composer-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className="composer"><div className="composer-header"><div className="composer-heading"><div className="composer-mark"><MessageSquareText size={18}/></div><span><strong>{schedule?'New reminder':'New message'}</strong><small>Send through the Hump Credit gateway.</small></span></div><div className="composer-header-right"><span className="draft-label"><i/> Secure route</span><button className="icon-button" onClick={onClose}><X size={18}/></button></div></div><div className="composer-progress"><span className={step>=1?'done':''}></span><span className={step>=2?'done':''}></span></div>{step===1?<div className="composer-body"><div className="composer-section-label"><span>01</span> WHO'S IT FOR?</div><div className="recipient-tabs"><button className={recipientMode==='people'?'active':''} onClick={()=>setRecipientMode('people')}><Users size={15}/> People</button><button className={recipientMode==='group'?'active':''} onClick={()=>setRecipientMode('group')}><ContactRound size={15}/> Groups</button><button className={recipientMode==='number'?'active':''} onClick={()=>setRecipientMode('number')}><Plus size={15}/> Number</button></div>{recipientMode==='people'&&<div className="recipient-picker"><div className="picker-heading"><span>Select people <small>({selected.length} selected)</small></span><button onClick={()=>setSelected(selected.length===contacts.length?[]:contacts.map(c=>c.phone))}>{selected.length===contacts.length&&contacts.length?'Clear all':'Select all'}</button></div><div className="picker-list">{contacts.map(c=><button className={`picker-person ${selected.includes(c.phone)?'selected':''}`} key={c.phone} onClick={()=>toggleContact(c.phone)}><Avatar contact={c} small/><span><strong>{c.name}</strong><small>{c.phone}</small></span><i className="check-box">{selected.includes(c.phone)&&<Check size={12}/>}</i></button>)}{!contacts.length&&<div className="picker-empty">Add your own contacts first, or enter a number.</div>}</div></div>}{recipientMode==='group'&&<div className="group-picker">{['Family','Friends','Work'].map((g,i)=><button className={`group-option ${groups.includes(g)?'selected':''}`} key={g} onClick={()=>toggleGroup(g)}><span className={`group-color group-${i}`}></span><span><strong>{g}</strong><small>{contacts.filter(c=>c.group===g).length} people</small></span><i className="check-box">{groups.includes(g)&&<Check size={12}/>}</i></button>)}</div>}{recipientMode==='number'&&<div className="manual-number"><label>Phone number</label><div className="phone-field"><span>GH +233</span><input inputMode="tel" value={number} onChange={e=>setNumber(e.target.value)} placeholder="20 000 0000"/></div><small>Enter a Ghana number. The SMS route validates E.164 formatting before send.</small></div>}<div className="extra-recipient"><span className="step-recipient-count"><Users size={14}/>{recipientCount} recipient{recipientCount!==1?'s':''}</span><span className="step-recipient-hint">Recipients are sent only after confirmation.</span></div><div className="composer-footer"><button className="quiet-button" onClick={onClose}>Cancel</button><button className="button primary" disabled={!canNext} onClick={()=>setStep(2)}>Write your message <ArrowRight size={15}/></button></div></div>:<div className="composer-body"><button className="back-step" onClick={()=>setStep(1)}><ArrowLeft size={15}/> Back to recipients</button><div className="composer-section-label"><span>02</span> YOUR MESSAGE</div><label className="field-label">Sender identity</label><div className="sender-select-wrap"><ShieldCheck size={16}/><span>Hump Credit · approved gateway sender</span></div><div className="sender-warning"><ShieldCheck size={14}/> Sender ID and API credentials are kept in Supabase and cannot be changed from this screen.</div><label className="field-label message-label">Message</label><div className="message-box"><textarea autoFocus value={message} onChange={e=>setMessage(e.target.value)} maxLength={1000} placeholder="Write something thoughtful…"/><div className="message-box-footer"><button disabled title="Personalized merge fields aren't enabled for this gateway route"><Sparkles size={14}/> Personalize · soon</button><span>{chars} characters <i/> Gateway determines SMS segments</span></div></div><div className="schedule-toggle-row"><span className="schedule-toggle-icon"><CalendarDays size={17}/></span><span><strong>Save as a reminder</strong><small>Reminder is local only; it will not auto-send.</small></span><button className={`toggle ${schedule?'on':''}`} onClick={()=>setSchedule(!schedule)} aria-pressed={schedule}><i/></button></div>{schedule&&<div className="schedule-fields"><label>Date<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Time (GMT)<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div>}<div className="message-summary"><span><Users size={14}/>{recipientCount} recipient{recipientCount!==1?'s':''}</span><span><Wallet size={14}/>Charges follow Hump Credit SMSOnlineGH rates</span></div><div className="composer-footer"><button className="quiet-button" onClick={onClose}>Cancel</button><button className="button primary" disabled={!message.trim()||sending} onClick={submit}>{sending?'Working…':schedule?<><CalendarDays size={15}/> Save local reminder</>:<><Send size={15}/> Review & send SMS</>}</button></div></div>}</section></div>;
}

createRoot(document.getElementById('root')).render(<App/>);
