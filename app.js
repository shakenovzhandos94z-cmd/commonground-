/* CommonGround — application logic
   A dependency-free, localStorage-backed time-bank skill exchange. */
(function () {
  'use strict';

  const DATA = window.CG_DATA;
  const CATEGORIES = DATA.CATEGORIES;
  const PEOPLE = DATA.PEOPLE;
  const buildSeedState = DATA.buildSeedState;
  const makeId = DATA.makeId;

  const STORAGE_KEY = 'commonground-riverside-v1';
  const VIEWS = ['home', 'exchange', 'plans', 'messages'];
  const PAGE_NAMES = { home: 'Home', exchange: 'Exchange', plans: 'My plans', messages: 'Messages' };
  const TYPE_LABELS = { request: 'Needs a hand', offer: 'Offering a hand' };
  const CREDIT_OPTIONS = [0.5, 1, 1.5, 2, 3, 4];
  const ROUTE_LABEL = { welcome: 'Welcome bonus', earned: 'Earned', spent: 'Spent' };

  const $ = (sel, root) => (root || document).querySelector(sel);

  const ui = {
    view: 'home',
    popover: null,
    board: { q: '', type: 'all', category: 'all', savedOnly: false, sort: 'soonest' },
    globalQuery: '',
    plansTab: 'upcoming',
    activeThreadId: null,
    mobileChat: false,
    chatDraft: '',
    modal: null,
    newListingId: null,
    newPlanId: null
  };

  let state = null;
  let lastFocused = null;
  let els = {};

  /* ------------------------------------------------------------------ *
   *  Small utilities
   * ------------------------------------------------------------------ */

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
  }

  function icon(name, cls) {
    return `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  function fmtNum(n) {
    const r = round1(Number(n) || 0);
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
  }

  function plural(n, word) { return Number(n) === 1 ? word : word + 's'; }

  function creditAmount(n) { return `${fmtNum(n)} ${plural(n, 'credit')}`; }

  function signedAmount(n) { return `${n > 0 ? '+' : '−'}${fmtNum(Math.abs(n))}`; }

  function todayKey(d) {
    const x = d || new Date();
    return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  }

  const fmtTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
  const fmtDay = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtLongDay = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const fmtWeekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
  const fmtMonthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const fmtMonthShort = new Intl.DateTimeFormat('en-US', { month: 'short' });
  const fmtMonthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
  const fmtFullDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  function formatTime(iso) { return fmtTime.format(new Date(iso)); }
  function formatDay(iso) { return fmtDay.format(new Date(iso)); }
  function formatLongDay(iso) { return fmtLongDay.format(new Date(iso)); }
  function formatFullDate(d) { return fmtFullDate.format(d); }
  function formatMonthYear(d) { return fmtMonthYear.format(d); }

  function dayParts(iso) {
    const d = new Date(iso);
    return { day: d.getDate(), month: fmtMonthShort.format(d).toUpperCase() };
  }

  function formatRelative(iso) {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    if (diff < 60000) return 'just now';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;
    return fmtMonthDay.format(d);
  }

  function threadTime(iso) {
    const d = new Date(iso);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startThat = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.round((startToday - startThat) / 86400000);
    if (diffDays <= 0) return fmtTime.format(d);
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return fmtWeekday.format(d);
    return fmtMonthDay.format(d);
  }

  function toDateInput(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function catOf(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
  }

  function catStyle(c) { return `--tint:${c.tint};--deep:${c.ink}`; }

  /* ------------------------------------------------------------------ *
   *  State accessors
   * ------------------------------------------------------------------ */

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && parsed.user && Array.isArray(parsed.listings) && Array.isArray(parsed.plans) && Array.isArray(parsed.threads)) {
          return parsed;
        }
      }
    } catch (err) { /* storage may be disabled — fall back to in-memory seed */ }
    return buildSeedState();
  }

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { /* ignore */ }
  }

  function getPerson(id) {
    if (id === 'maya' || (state && state.user && id === state.user.id)) return state.user;
    return PEOPLE[id] || {
      id: id || 'neighbor',
      name: 'A neighbor',
      firstName: 'Neighbor',
      role: 'Community member',
      bio: '',
      neighborhood: 'Riverside',
      avatar: 'assets/photos/maya.jpg',
      joined: '',
      swaps: 0
    };
  }

  function getHost(listing) { return getPerson(listing.hostId); }

  function getListing(id) { return state.listings.find((l) => l.id === id) || null; }

  function getPlan(id) { return state.plans.find((p) => p.id === id) || null; }

  function isSaved(id) { return state.saved.includes(id); }

  function activePlanForListing(id) {
    return state.plans.find((p) => p.listingId === id && p.status === 'upcoming') || null;
  }

  function upcomingPlans() {
    return state.plans.filter((p) => p.status === 'upcoming').sort((a, b) => new Date(a.date) - new Date(b.date));
  }

  function completedPlans() {
    return state.plans.filter((p) => p.status === 'completed').sort((a, b) => new Date(b.completedAt || b.date) - new Date(a.completedAt || a.date));
  }

  function ownPosts() {
    return state.listings.filter((l) => l.hostId === 'maya').sort((a, b) => new Date(b.postedAt) - new Date(a.postedAt));
  }

  function unreadThreadCount() { return state.threads.filter((t) => t.unread > 0).length; }
  function unreadNotifCount() { return state.notifications.filter((n) => !n.read).length; }

  function bankTotals() {
    return state.ledger.reduce((acc, e) => {
      if (e.amount > 0) acc.earned += e.amount; else acc.spent += Math.abs(e.amount);
      return acc;
    }, { earned: 0, spent: 0 });
  }

  function ensureActiveThread() {
    if (!state.threads.length) { ui.activeThreadId = null; return; }
    if (!state.threads.some((t) => t.id === ui.activeThreadId)) {
      ui.activeThreadId = state.threads[0].id;
      ui.chatDraft = '';
    }
  }

  function sortedThreads() {
    return state.threads.slice().sort((a, b) => {
      const aLast = a.messages[a.messages.length - 1];
      const bLast = b.messages[b.messages.length - 1];
      return new Date(bLast ? bLast.at : 0) - new Date(aLast ? aLast.at : 0);
    });
  }

  function viewerCredit(l) {
    if (l.hostId === 'maya') return { tone: 'neutral', text: creditAmount(l.credits) };
    if (l.type === 'request') return { tone: 'earn', text: `+${creditAmount(l.credits)}` };
    return { tone: 'spend', text: `−${creditAmount(l.credits)}` };
  }

  /* ------------------------------------------------------------------ *
   *  Focus helpers
   * ------------------------------------------------------------------ */

  function captureFocus() {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    let sel = null;
    if (el.id) {
      sel = '#' + (window.CSS && CSS.escape ? CSS.escape(el.id) : el.id);
    } else if (el.getAttribute && el.getAttribute('data-focus-key')) {
      const key = el.getAttribute('data-focus-key').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      sel = `[data-focus-key="${key}"]`;
    }
    if (!sel) return null;
    let start = null;
    let end = null;
    try {
      if (typeof el.selectionStart === 'number') { start = el.selectionStart; end = el.selectionEnd; }
    } catch (err) { /* not a text control */ }
    return { sel, start, end };
  }

  function restoreFocus(desc) {
    if (!desc) return;
    let el = null;
    try { el = document.querySelector(desc.sel); } catch (err) { el = null; }
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (err) { el.focus(); }
    if (desc.start != null && typeof el.setSelectionRange === 'function') {
      try { el.setSelectionRange(desc.start, desc.end == null ? desc.start : desc.end); } catch (err) { /* ignore */ }
    }
  }

  /* ------------------------------------------------------------------ *
   *  Rendering: chrome
   * ------------------------------------------------------------------ */

  function brandMark() {
    return `<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><circle cx="12.5" cy="16" r="7.5" stroke="#D8F07B" stroke-width="3"/><circle cx="19.5" cy="16" r="7.5" stroke="#EF7350" stroke-width="3"/></svg></span>`;
  }

  function sidebarHTML() {
    const unread = unreadThreadCount();
    const totals = bankTotals();
    const nextCount = upcomingPlans().length;

    const navItem = (view, label, ico, badge, badgeLabel) => {
      const active = ui.view === view;
      return `<button class="nav-item${active ? ' is-active' : ''}" type="button" data-nav="${view}"${active ? ' aria-current="page"' : ''}>
        ${icon(ico)}<span>${label}</span>${badge ? `<span class="nav-badge" aria-label="${badge} ${badgeLabel}">${badge}</span>` : ''}
      </button>`;
    };

    return `
      <button class="brand" type="button" data-nav="home" aria-label="CommonGround home">
        ${brandMark()}
        <span class="brand-text"><strong>CommonGround</strong><small>Riverside skill exchange</small></span>
      </button>
      <div class="side-label">Your space</div>
      <nav class="side-nav" aria-label="Main navigation">
        ${navItem('home', 'Home', 'home')}
        ${navItem('exchange', 'Exchange', 'swap')}
        ${navItem('plans', 'My plans', 'calendar', nextCount, 'upcoming swaps')}
        ${navItem('messages', 'Messages', 'message', unread, 'unread conversations')}
      </nav>
      <div class="side-spacer"></div>
      <button class="how-link" type="button" data-action="openHow">
        ${icon('info')}<span>How credits work</span>${icon('arrow-right')}
      </button>
      <div class="bank-card">
        <div class="bank-head">
          <span>Your time bank</span>
          <button class="bank-activity" type="button" data-action="openLedger">Activity ${icon('arrow-up-right')}</button>
        </div>
        <div class="bank-amount"><strong>${fmtNum(state.user.credits)}</strong><span>credits</span></div>
        <div class="bank-splits">
          <div><small>Earned</small><b>+${fmtNum(totals.earned)}</b></div>
          <div><small>Used</small><b>−${fmtNum(totals.spent)}</b></div>
        </div>
      </div>
      <div class="side-profile">
        <img src="${esc(state.user.avatar)}" alt="">
        <div><strong>${esc(state.user.name)}</strong><small>${esc(state.user.role)}</small></div>
      </div>`;
  }

  function notifIcon(type) {
    const map = { message: 'message', reminder: 'calendar', view: 'eye', plan: 'sparkles', credit: 'award' };
    return map[type] || 'bell';
  }

  function notificationsHTML() {
    const items = state.notifications.slice().sort((a, b) => new Date(b.at) - new Date(a.at));
    const unread = unreadNotifCount();
    return `
      <div class="popover notif-popover" role="dialog" aria-label="Notifications">
        <div class="popover-head">
          <h3>Notifications</h3>
          <button class="text-btn" type="button" data-action="markAllRead"${unread ? '' : ' disabled'}>Mark all read</button>
        </div>
        <div class="notif-list">
          ${items.length ? items.map((n) => `
            <button class="notif-item${n.read ? '' : ' is-unread'}" type="button" data-action="notifClick" data-id="${esc(n.id)}">
              <span class="notif-icon tone-${esc(n.type)}">${icon(notifIcon(n.type))}</span>
              <span class="notif-main">
                <span class="notif-text" style="display:block">${esc(n.text)}</span>
                <span class="notif-meta">${esc(formatRelative(n.at))}${n.read ? '' : '<span class="notif-unread-dot" aria-label="Unread"></span>'}</span>
              </span>
            </button>`).join('') : `<div class="notif-empty">You’re all caught up.</div>`}
        </div>
      </div>`;
  }

  function profileMenuHTML() {
    return `
      <div class="popover profile-popover" role="menu" aria-label="Profile menu">
        <div class="profile-card">
          <img src="${esc(state.user.avatar)}" alt="">
          <div>
            <strong>${esc(state.user.name)}</strong>
            <span>${esc(state.user.role)}<br>${esc(state.user.neighborhood)} · ${esc(state.user.email || '')}</span>
          </div>
        </div>
        <div class="profile-menu">
          <button class="profile-menu-item" type="button" role="menuitem" data-action="profileNav" data-view="plans">${icon('calendar')} My plans</button>
          <button class="profile-menu-item" type="button" role="menuitem" data-action="openHow">${icon('info')} How credits work</button>
          <div class="profile-menu-sep"></div>
          <button class="profile-menu-item danger" type="button" role="menuitem" data-action="askReset">${icon('rotate')} Reset demo data</button>
        </div>
      </div>`;
  }

  function topbarHTML() {
    const unread = unreadNotifCount();
    return `
      <button class="topbar-brand" type="button" data-nav="home" aria-label="CommonGround home">
        ${brandMark()}<strong>CommonGround</strong>
      </button>
      <span class="topbar-page">${PAGE_NAMES[ui.view] || 'Home'}</span>
      <form class="global-search" id="globalSearch" role="search" autocomplete="off">
        ${icon('search')}
        <input id="globalSearchInput" type="search" placeholder="Search swaps, people, places…" value="${esc(ui.globalQuery)}" aria-label="Search the exchange board" maxlength="80">
        <kbd aria-hidden="true">/</kbd>
      </form>
      <div class="top-actions">
        <button class="credit-chip" type="button" data-nav="plans" title="Your time bank" aria-label="Time bank: ${fmtNum(state.user.credits)} credits. View my plans.">
          ${icon('clock')}<span><strong>${fmtNum(state.user.credits)}</strong> <span class="credit-word">credits</span></span>
        </button>
        <button class="icon-btn${ui.popover === 'notifications' ? ' is-active' : ''}" id="notifBtn" type="button" data-action="togglePopover" data-popover="notifications" aria-label="Notifications${unread ? `, ${unread} unread` : ''}" aria-expanded="${ui.popover === 'notifications'}">
          ${icon('bell')}${unread ? '<span class="notif-dot"></span>' : ''}
        </button>
        <button class="avatar-btn" id="profileBtn" type="button" data-action="togglePopover" data-popover="profile" aria-label="Open profile menu for ${esc(state.user.name)}" aria-expanded="${ui.popover === 'profile'}">
          <img src="${esc(state.user.avatar)}" alt="">
        </button>
        ${ui.popover === 'notifications' ? notificationsHTML() : ''}
        ${ui.popover === 'profile' ? profileMenuHTML() : ''}
      </div>`;
  }

  function mobileNavHTML() {
    const unread = unreadThreadCount();
    const item = (view, label, ico, badge) => {
      const active = ui.view === view;
      return `<button class="mnav-item${active ? ' is-active' : ''}" type="button" data-nav="${view}"${active ? ' aria-current="page"' : ''}>
        ${icon(ico)}${badge ? `<span class="mnav-badge" aria-label="${badge} unread">${badge}</span>` : ''}<span>${label}</span>
      </button>`;
    };
    return `
      ${item('home', 'Home', 'home')}
      ${item('exchange', 'Exchange', 'swap')}
      <button class="mnav-item mnav-post" type="button" data-action="openPost" aria-label="Post a request or an offer">
        <span class="mnav-fab">${icon('plus')}</span><span>Post</span>
      </button>
      ${item('plans', 'Plans', 'calendar')}
      ${item('messages', 'Inbox', 'message', unread)}`;
  }

  /* ------------------------------------------------------------------ *
   *  Rendering: views
   * ------------------------------------------------------------------ */

  function viewHTML() {
    switch (ui.view) {
      case 'exchange': return boardHTML();
      case 'plans': return plansHTML();
      case 'messages': return messagesHTML();
      default: return homeHTML();
    }
  }

  /* ---------- Home ---------- */

  function homeHTML() {
    const user = state.user;
    const fresh = state.listings
      .filter((l) => l.hostId !== 'maya')
      .sort((a, b) => new Date(b.postedAt) - new Date(a.postedAt))
      .slice(0, 6);
    const next = upcomingPlans()[0] || null;
    const hours = round1(state.communityHours);
    const goal = state.communityGoal || 300;
    const pct = Math.min(100, Math.round((hours / goal) * 100));
    const proofIds = ['rosa', 'jordan', 'amara', 'theo'].filter((id) => PEOPLE[id]);

    const hero = `
      <section class="hero" aria-labelledby="heroTitle">
        <div class="hero-copy">
          <p class="eyebrow"><span class="dot"></span>Riverside skill exchange · ${esc(formatFullDate(new Date()))}</p>
          <h1 id="heroTitle">${greeting()}, ${esc(user.firstName)}.<br><em>Give an hour,</em><br>get an hour.</h1>
          <p class="hero-sub">Borrow a skill, lend a hand, meet a neighbor. Every swap runs on time credits — one hour of help is one hour of credit. No money, just mutual goodwill.</p>
          <div class="hero-actions">
            <button class="btn btn-lime btn-lg" type="button" data-nav="exchange">Explore the board ${icon('arrow-right')}</button>
            <button class="btn btn-on-dark btn-lg" type="button" data-action="openPost" data-type="request">${icon('plus')} Post a request</button>
          </div>
          <div class="hero-proof">
            <span class="avatar-stack" aria-hidden="true">${proofIds.map((id) => `<img src="${esc(PEOPLE[id].avatar)}" alt="">`).join('')}</span>
            <span><strong>${state.members} neighbors</strong> have swapped ${fmtNum(hours)} hours this season</span>
          </div>
        </div>
        <div class="hero-visual">
          <div class="hero-blob" aria-hidden="true"></div>
          <figure class="hero-photo" style="margin:0">
            <img src="assets/photos/hero-community.jpg" alt="Friends sitting close together with their arms around one another, looking out over the water.">
            <figcaption class="hero-photo-quote">“We go further when we go together.”</figcaption>
          </figure>
          <div class="hero-float float-top" aria-hidden="true">
            <span class="float-icon">${icon('book')}</span>
            <span><small>Just booked</small><strong>Calculus study session</strong></span>
          </div>
          <div class="hero-float float-bottom" aria-hidden="true">
            <span class="float-icon coral">${icon('heart')}</span>
            <span><small>Local impact</small><strong>${fmtNum(hours)} hrs exchanged</strong></span>
          </div>
          <div class="hero-sticker" aria-hidden="true"><b>1 hour</b><small>= 1 credit</small></div>
        </div>
      </section>`;

    const categories = `
      <section class="cat-section" aria-labelledby="catTitle">
        <div class="section-head">
          <div>
            <p class="eyebrow">Pick a lane</p>
            <h2 id="catTitle">What do you need a hand with?</h2>
          </div>
          <button class="link-btn" type="button" data-action="browseAll">Browse all swaps ${icon('arrow-right')}</button>
        </div>
        <div class="cat-grid">
          ${CATEGORIES.map((c, i) => {
            const count = state.listings.filter((l) => l.category === c.id).length;
            return `<button class="cat-tile" type="button" data-action="browseCategory" data-value="${c.id}" style="${catStyle(c)}" data-focus-key="cat-${c.id}">
              <span class="cat-icon">${icon(c.icon)}</span>
              <strong>${esc(c.tile || c.name)}</strong>
              <small>${count} open ${plural(count, 'swap')}</small>
            </button>`;
          }).join('')}
        </div>
      </section>`;

    const freshRows = fresh.map((l) => {
      const c = catOf(l.category);
      const host = getHost(l);
      const credit = viewerCredit(l);
      return `
        <div class="fresh-row" role="button" tabindex="0" data-detail="${esc(l.id)}" data-focus-key="fresh-${esc(l.id)}" aria-label="${esc(TYPE_LABELS[l.type])}: ${esc(l.title)} by ${esc(host.name)}. View details.">
          <span class="fresh-icon" style="${catStyle(c)}">${icon(c.icon)}</span>
          <div class="fresh-main">
            <div class="fresh-tags">
              <span class="pill ${l.type}">${TYPE_LABELS[l.type]}</span>
              <span class="fresh-cat">${esc(c.name)}</span>
              <span class="fresh-posted">${esc(formatRelative(l.postedAt))}</span>
            </div>
            <h3>${esc(l.title)}</h3>
            <div class="fresh-meta">
              <img src="${esc(host.avatar)}" alt=""><strong>${esc(host.name)}</strong>
              <span class="sep" aria-hidden="true"></span><span>${esc(formatDay(l.date))} · ${esc(formatTime(l.date))}</span>
              <span class="sep meta-loc" aria-hidden="true"></span><span class="meta-loc">${esc(l.location)}</span>
              <span class="credit-pill ${credit.tone}">${credit.text}</span>
            </div>
          </div>
          <span class="fresh-go" aria-hidden="true">${icon('arrow-up-right')}</span>
        </div>`;
    }).join('');

    const nextCard = next ? (() => {
      const person = getPerson(next.counterpartId);
      const giving = next.role === 'helper';
      return `
        <div class="rail-card next-card">
          <div class="rail-label"><span>Your next swap</span>${icon('sparkles')}</div>
          <span class="pill ${giving ? 'role-give' : 'role-get'}">${giving ? 'You’re giving a hand' : 'You’re getting a hand'}</span>
          <h3 class="next-title">${esc(next.title)}</h3>
          <div class="next-with"><img src="${esc(person.avatar)}" alt=""><span>with <strong>${esc(person.name)}</strong></span></div>
          <div class="next-meta">
            <span>${icon('calendar')}${esc(formatDay(next.date))} · ${esc(formatTime(next.date))}</span>
            <span>${icon('pin')}${esc(next.location)}</span>
            <span>${icon('clock')}${giving ? `Earn ${creditAmount(next.credits)} on completion` : `Use ${creditAmount(next.credits)} on completion`}</span>
          </div>
          <button class="btn btn-primary btn-sm" type="button" data-action="goPlans" data-tab="upcoming">View plan ${icon('arrow-right')}</button>
        </div>`;
    })() : `
      <div class="rail-card next-card next-empty">
        <div class="rail-label"><span>Your next swap</span>${icon('sparkles')}</div>
        <h3 class="next-title">Nothing on the calendar yet.</h3>
        <p>Find a neighbor who could use a hand — or one who has the skill you need.</p>
        <button class="btn btn-primary btn-sm" type="button" data-nav="exchange">Explore the board ${icon('arrow-right')}</button>
      </div>`;

    const pulse = `
      <div class="rail-card pulse-card">
        <div class="rail-label"><span>Community pulse</span>${icon('heart')}</div>
        <div class="pulse-num">${fmtNum(hours)}<span>hours swapped</span></div>
        <p class="pulse-copy">Every swap adds an hour of know-how, help and company to Riverside.</p>
        <div class="pulse-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${hours}" aria-label="Winter goal progress"><span style="--w:${pct}%"></span></div>
        <div class="pulse-goal"><span>Winter goal · ${goal} hrs</span><span>${pct}% there</span></div>
        <div class="pulse-members">
          <span class="avatar-stack" aria-hidden="true"><img src="${PEOPLE.rosa.avatar}" alt=""><img src="${PEOPLE.jordan.avatar}" alt=""><img src="${PEOPLE.amara.avatar}" alt=""></span>
          <span><b>${state.members} neighbors</b> across 6 neighborhoods</span>
        </div>
      </div>`;

    const tip = `
      <div class="rail-card rail-tip">
        <span class="tip-icon">${icon('clock')}</span>
        <div>
          <strong>New here? An hour is an hour.</strong>
          <p>Give help to earn credits. Spend them on something you need. Everyone starts with two on the house.</p>
          <button class="link-btn" type="button" data-action="openHow">How credits work ${icon('arrow-right')}</button>
        </div>
      </div>`;

    return `
      <div class="page home-page">
        ${hero}
        ${categories}
        <div class="home-lower">
          <section class="fresh-section" aria-labelledby="freshTitle">
            <div class="section-head">
              <div>
                <p class="eyebrow">Just posted</p>
                <h2 id="freshTitle">Fresh on the board</h2>
              </div>
              <button class="link-btn" type="button" data-nav="exchange">See all ${icon('arrow-right')}</button>
            </div>
            <div class="fresh-list">${freshRows || `<div class="empty-state"><h3>It’s quiet in here</h3><p>Be the first to post a request or an offer.</p><button class="btn btn-primary" type="button" data-action="openPost">Post to the board</button></div>`}</div>
          </section>
          <aside class="home-rail" aria-label="Your swap snapshot">
            ${nextCard}
            ${pulse}
            ${tip}
          </aside>
        </div>
      </div>`;
  }

  /* ---------- Exchange board ---------- */

  function matchesBoardBase(l) {
    const b = ui.board;
    if (b.category !== 'all' && l.category !== b.category) return false;
    if (b.savedOnly && !isSaved(l.id)) return false;
    const q = b.q.trim().toLowerCase();
    if (!q) return true;
    const host = getHost(l);
    const c = catOf(l.category);
    const haystack = [l.title, l.description, l.location, c.name, host.name, host.role, (l.tags || []).join(' ')].join(' ').toLowerCase();
    return q.split(/\s+/).every((token) => haystack.includes(token));
  }

  function creditOptionsHTML(selected) {
    return CREDIT_OPTIONS.map((v) => {
      const label = v < 1 ? `${Math.round(v * 60)} minutes · 0.5 credit` : `${fmtNum(v)} ${v === 1 ? 'hour' : 'hours'} · ${v} ${plural(v, 'credit')}`;
      return `<option value="${v}"${Number(selected) === v ? ' selected' : ''}>${label}</option>`;
    }).join('');
  }

  function listingCardHTML(l, highlight) {
    const c = catOf(l.category);
    const host = getHost(l);
    const saved = isSaved(l.id);
    const own = l.hostId === 'maya';
    const active = activePlanForListing(l.id);
    const credit = viewerCredit(l);

    let action;
    if (own) {
      action = `<button class="btn btn-sm btn-outline is-disabled" type="button" disabled>Your post</button>`;
    } else if (active) {
      action = `<button class="btn btn-sm btn-primary" type="button" data-action="goPlans" data-tab="upcoming">View plan</button>`;
    } else {
      action = `<button class="btn btn-sm ${l.type === 'offer' ? 'btn-coral' : 'btn-primary'}" type="button" data-action="startPlan" data-id="${esc(l.id)}">${l.type === 'offer' ? 'Request swap' : 'I can help'}</button>`;
    }

    return `
      <article class="listing-card${own ? ' is-own' : ''}${highlight ? ' is-highlight' : ''}" data-detail="${esc(l.id)}">
        <div class="lc-head">
          <span class="lc-cat-icon" style="${catStyle(c)}">${icon(c.icon)}</span>
          <div class="lc-type-wrap">
            <span class="pill ${l.type}">${TYPE_LABELS[l.type]}</span>
            <small>${esc(c.name)}</small>
          </div>
          <button class="save-btn${saved ? ' is-saved' : ''}" type="button" data-action="toggleSave" data-id="${esc(l.id)}" data-title="${esc(l.title)}" data-focus-key="save-${esc(l.id)}" aria-label="${saved ? 'Remove from saved' : 'Save to your list'}: ${esc(l.title)}" aria-pressed="${saved}">${icon('bookmark')}</button>
        </div>
        <h3 class="lc-title"><button class="lc-title-btn" type="button" data-detail="${esc(l.id)}" data-focus-key="detail-${esc(l.id)}">${esc(l.title)}</button></h3>
        <p class="lc-desc">${esc(l.description)}</p>
        <div class="lc-meta">
          <div class="lc-meta-row">${icon('calendar')}<span>${esc(formatDay(l.date))} · ${esc(formatTime(l.date))}</span></div>
          <div class="lc-meta-row">${icon('pin')}<span title="${esc(l.location)}">${esc(l.location)}</span></div>
        </div>
        <div class="lc-foot">
          <div class="lc-host">
            <img src="${esc(host.avatar)}" alt="">
            <div>
              <strong>${own ? 'You' : esc(host.name)}</strong>
              <small>${own ? 'Your post' : esc(host.role)}</small>
            </div>
          </div>
          <div class="lc-actions">
            <span class="credit-pill ${credit.tone}">${credit.text}</span>
            ${action}
          </div>
        </div>
      </article>`;
  }

  function boardHTML() {
    const b = ui.board;
    const base = state.listings.filter(matchesBoardBase);
    const counts = {
      all: base.length,
      request: base.filter((l) => l.type === 'request').length,
      offer: base.filter((l) => l.type === 'offer').length
    };
    const sorters = {
      soonest: (a, c) => new Date(a.date) - new Date(c.date),
      newest: (a, c) => new Date(c.postedAt) - new Date(a.postedAt),
      credits: (a, c) => a.credits - c.credits || new Date(a.date) - new Date(c.date)
    };
    const results = base
      .filter((l) => b.type === 'all' || l.type === b.type)
      .sort(sorters[b.sort] || sorters.soonest);
    const hasFilters = Boolean(b.q.trim()) || b.type !== 'all' || b.category !== 'all' || b.savedOnly;

    const seg = (value, label) => `
      <button class="seg-btn${b.type === value ? ' is-active' : ''}" type="button" data-action="filterType" data-value="${value}" data-focus-key="seg-${value}" aria-pressed="${b.type === value}">
        ${label} <span class="seg-count">${counts[value]}</span>
      </button>`;

    let emptyTitle = 'No swaps match those filters';
    let emptyDesc = 'Try a different category, a broader search, or clear your filters to see everything on the board.';
    let emptyIcon = 'search';
    let emptyAction = `<button class="btn btn-primary" type="button" data-action="clearFilters">Clear filters</button>`;
    if (b.savedOnly && !hasSearchOrCategory(b)) {
      emptyTitle = 'Nothing saved yet';
      emptyDesc = 'Tap the bookmark on any swap and it will wait for you here.';
      emptyIcon = 'bookmark';
      emptyAction = `<button class="btn btn-primary" type="button" data-action="clearFilters">Browse all swaps</button>`;
    } else if (b.savedOnly) {
      emptyTitle = 'No saved swaps match';
      emptyDesc = 'Your saved swaps don’t match this search or category. Try clearing the filters.';
      emptyIcon = 'bookmark';
    }
    if (b.q.trim() && !b.savedOnly) {
      emptyTitle = `No swaps for “${esc(b.q.trim())}” yet`;
      emptyDesc = 'Try fewer words, a different spelling, or browse a category. You could also post a request for it.';
    }

    return `
      <div class="page board-page">
        <header class="page-head">
          <div>
            <p class="eyebrow">Exchange board</p>
            <h1>Find your next <em>swap.</em></h1>
            <p class="lede">Need a hand or happy to give one? Browse real requests and offers from students and neighbors around Riverside.</p>
          </div>
          <div class="page-head-actions">
            <button class="btn btn-primary btn-lg" type="button" data-action="openPost">${icon('plus')} Post to the board</button>
          </div>
        </header>

        <section class="board-toolbar" aria-label="Filter swaps">
          <div class="toolbar-row">
            <div class="segmented" role="group" aria-label="Swap type">
              ${seg('all', 'All')}${seg('request', 'Requests')}${seg('offer', 'Offers')}
            </div>
            <div class="board-search">
              ${icon('search')}
              <input id="boardSearch" type="search" placeholder="Search skills, people, places…" value="${esc(b.q)}" aria-label="Search swaps" autocomplete="off" maxlength="80">
              ${b.q ? `<button class="search-clear" type="button" data-action="clearBoardSearch" aria-label="Clear search">${icon('x')}</button>` : ''}
            </div>
            <div class="sort-select">
              <select id="boardSort" aria-label="Sort swaps">
                <option value="soonest"${b.sort === 'soonest' ? ' selected' : ''}>Soonest first</option>
                <option value="newest"${b.sort === 'newest' ? ' selected' : ''}>Newest first</option>
                <option value="credits"${b.sort === 'credits' ? ' selected' : ''}>Fewest credits</option>
              </select>
              ${icon('chevron-down')}
            </div>
          </div>
          <div class="chip-row" role="group" aria-label="Filter by category">
            <button class="chip${b.category === 'all' && !b.savedOnly ? ' is-active' : ''}" type="button" data-action="filterCategory" data-value="all" data-focus-key="chip-all">All <span class="chip-count">${state.listings.length}</span></button>
            <button class="chip${b.savedOnly ? ' is-active' : ''}" type="button" data-action="toggleSavedOnly" data-focus-key="chip-saved" aria-pressed="${b.savedOnly}">${icon('bookmark')} Saved${state.saved.length ? ` <span class="chip-count">${state.saved.length}</span>` : ''}</button>
            ${CATEGORIES.map((c) => `<button class="chip${b.category === c.id ? ' is-active' : ''}" type="button" data-action="filterCategory" data-value="${c.id}" data-focus-key="chip-${c.id}">${esc(c.name)}</button>`).join('')}
          </div>
        </section>

        <div class="board-meta">
          <span><strong>${results.length}</strong> ${plural(results.length, 'swap')}${b.q.trim() ? ` for “${esc(b.q.trim())}”` : ''}${b.type !== 'all' ? ` · ${b.type === 'request' ? 'requests' : 'offers'}` : ''}${b.category !== 'all' ? ` · ${esc(catOf(b.category).name)}` : ''}${b.savedOnly ? ' · saved' : ''}</span>
          ${hasFilters ? `<button class="text-btn" type="button" data-action="clearFilters">Clear filters</button>` : ''}
        </div>

        <div class="listing-grid" id="listingGrid">
          ${results.length ? results.map((l) => listingCardHTML(l, l.id === ui.newListingId)).join('') : `
            <div class="empty-state">
              <span class="empty-illo">${icon(emptyIcon)}</span>
              <h3>${b.q.trim() && !b.savedOnly ? emptyTitle : emptyTitle}</h3>
              <p>${emptyDesc}</p>
              ${emptyAction}
            </div>`}
        </div>
        ${results.length > 6 ? `<p class="load-more-note">That’s all ${results.length} swaps for now — check back soon for new posts.</p>` : ''}
      </div>`;
  }

  function hasSearchOrCategory(b) {
    return Boolean(b.q.trim()) || b.type !== 'all' || b.category !== 'all';
  }

  /* ---------- My plans ---------- */

  function planCardHTML(plan, kind, highlight) {
    const person = getPerson(plan.counterpartId);
    const c = catOf(plan.category);
    const giving = plan.role === 'helper';
    const parts = dayParts(plan.date);
    const isUpcoming = kind === 'upcoming';
    const isCompleted = kind === 'completed';

    if (isUpcoming) {
      return `
        <article class="plan-card${highlight ? ' is-highlight' : ''}" data-plan-id="${esc(plan.id)}">
          <div class="plan-date ${giving ? 'give' : 'get'}">
            <strong>${parts.day}</strong><span>${parts.month}</span>
          </div>
          <div class="plan-main">
            <div class="plan-tags">
              <span class="pill ${giving ? 'role-give' : 'role-get'}">${giving ? 'You’re giving a hand' : 'You’re getting a hand'}</span>
              <span class="plan-cat">${esc(c.name)}</span>
            </div>
            <h3 class="plan-title">${esc(plan.title)}</h3>
            <div class="plan-meta">
              <span><img src="${esc(person.avatar)}" alt="">with ${esc(person.name)}</span>
              <span>${icon('calendar')}${esc(formatDay(plan.date))} · ${esc(formatTime(plan.date))}</span>
              <span>${icon('pin')}${esc(plan.location)}</span>
            </div>
          </div>
          <div class="plan-side">
            <span class="plan-credit ${giving ? '' : 'spend'}">${giving ? '+' : '−'}${fmtNum(plan.credits)} ${plural(plan.credits, 'credit')} on completion</span>
            <div class="plan-actions">
              ${plan.threadId ? `<button class="btn btn-sm btn-outline" type="button" data-action="messagePlan" data-id="${esc(plan.id)}">${icon('message')} Message</button>` : ''}
              <button class="btn btn-sm btn-primary" type="button" data-action="askComplete" data-id="${esc(plan.id)}">Mark complete</button>
              <button class="plan-cancel" type="button" data-action="askCancel" data-id="${esc(plan.id)}">Cancel</button>
            </div>
          </div>
        </article>`;
    }

    if (isCompleted) {
      const listingStillThere = Boolean(getListing(plan.listingId));
      return `
        <article class="plan-card is-completed${highlight ? ' is-highlight' : ''}" data-plan-id="${esc(plan.id)}">
          <div class="plan-date done" aria-hidden="true">${icon('check')}</div>
          <div class="plan-main">
            <div class="plan-tags">
              <span class="pill completed">Completed</span>
              <span class="pill ${giving ? 'role-give' : 'role-get'}">${giving ? 'You gave a hand' : 'You got a hand'}</span>
              <span class="plan-cat">${esc(c.name)}</span>
            </div>
            <h3 class="plan-title">${esc(plan.title)}</h3>
            <div class="plan-meta">
              <span><img src="${esc(person.avatar)}" alt="">with ${esc(person.name)}</span>
              <span>${icon('calendar')}Completed ${esc(formatDay(plan.completedAt || plan.date))}</span>
              <span>${icon('pin')}${esc(plan.location)}</span>
            </div>
          </div>
          <div class="plan-side">
            <span class="plan-credit ${giving ? '' : 'spend'}">${signedAmount(giving ? plan.credits : -plan.credits)} ${plural(plan.credits, 'credit')} ${giving ? 'earned' : 'released'}</span>
            ${listingStillThere ? `<div class="plan-actions"><button class="btn btn-sm btn-outline" type="button" data-action="startPlan" data-id="${esc(plan.listingId)}">Swap again</button></div>` : ''}
          </div>
        </article>`;
    }

    return '';
  }

  function postCardHTML(l, highlight) {
    const c = catOf(l.category);
    const parts = dayParts(l.date);
    const credit = viewerCredit(l);
    return `
      <article class="plan-card${highlight ? ' is-highlight' : ''}">
        <div class="plan-date">
          <strong>${parts.day}</strong><span>${parts.month}</span>
        </div>
        <div class="plan-main">
          <div class="plan-tags">
            <span class="pill ${l.type}">${TYPE_LABELS[l.type]}</span>
            <span class="plan-cat">${esc(c.name)}</span>
          </div>
          <h3 class="plan-title">${esc(l.title)}</h3>
          <div class="plan-meta">
            <span>${icon('calendar')}${esc(formatDay(l.date))} · ${esc(formatTime(l.date))}</span>
            <span>${icon('pin')}${esc(l.location)}</span>
            <span>${icon('clock')}Posted ${esc(formatRelative(l.postedAt))}</span>
          </div>
        </div>
        <div class="plan-side">
          <span class="credit-pill ${credit.tone}">${credit.text}</span>
          <div class="plan-actions">
            <button class="btn btn-sm btn-outline" type="button" data-action="openDetail" data-id="${esc(l.id)}">View post</button>
            <button class="plan-cancel" type="button" data-action="askRemovePost" data-id="${esc(l.id)}">Remove</button>
          </div>
        </div>
      </article>`;
  }

  function plansHTML() {
    const upcoming = upcomingPlans();
    const completed = completedPlans();
    const posts = ownPosts();
    const totals = bankTotals();
    const next = upcoming[0] || null;
    const completedHours = round1(completed.reduce((sum, p) => sum + p.credits, 0));
    const tab = ['upcoming', 'completed', 'posts'].includes(ui.plansTab) ? ui.plansTab : 'upcoming';
    const recentLedger = state.ledger.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);

    const tabs = [
      { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
      { id: 'completed', label: 'Completed', count: completed.length },
      { id: 'posts', label: 'Your posts', count: posts.length }
    ];

    let listHTML = '';
    if (tab === 'upcoming') {
      listHTML = upcoming.length
        ? upcoming.map((p) => planCardHTML(p, 'upcoming', p.id === ui.newPlanId)).join('')
        : `<div class="empty-state">
            <span class="empty-illo">${icon('calendar')}</span>
            <h3>No swaps on the calendar</h3>
            <p>Find someone who needs a hand or book an offer from the board. Your plans and messages will live here.</p>
            <button class="btn btn-primary" type="button" data-nav="exchange">Explore the board ${icon('arrow-right')}</button>
          </div>`;
    } else if (tab === 'completed') {
      listHTML = completed.length
        ? completed.map((p) => planCardHTML(p, 'completed', p.id === ui.newPlanId)).join('')
        : `<div class="empty-state">
            <span class="empty-illo">${icon('award')}</span>
            <h3>No completed swaps yet</h3>
            <p>Once you’ve swapped, mark it complete and the credits will move automatically. It will be saved here as a little proof of good.</p>
            <button class="btn btn-primary" type="button" data-action="setPlansTab" data-tab="upcoming">See upcoming swaps</button>
          </div>`;
    } else {
      listHTML = posts.length
        ? posts.map((l) => postCardHTML(l, l.id === ui.newListingId)).join('')
        : `<div class="empty-state">
            <span class="empty-illo">${icon('edit')}</span>
            <h3>You haven’t posted anything yet</h3>
            <p>Ask for a hand with something specific, or offer a skill you’d happily share for an hour.</p>
            <button class="btn btn-primary" type="button" data-action="openPost">${icon('plus')} Post to the board</button>
          </div>`;
    }

    return `
      <div class="page plans-page">
        <header class="page-head">
          <div>
            <p class="eyebrow">My plans</p>
            <h1>Time well <em>spent.</em></h1>
            <p class="lede">Everything you’ve got coming up, everything you’ve wrapped up, and the posts you’ve put on the board.</p>
          </div>
          <div class="page-head-actions">
            <button class="btn btn-primary btn-lg" type="button" data-action="openPost">${icon('plus')} Post to the board</button>
          </div>
        </header>

        <section class="plans-summary" aria-label="Your swap summary">
          <button class="stat-card bank" type="button" data-action="openLedger" aria-label="Time bank: ${fmtNum(state.user.credits)} credits. View credit activity.">
            <span class="stat-icon">${icon('clock')}</span>
            <span class="stat-body">
              <small>Time bank</small>
              <strong>${fmtNum(state.user.credits)} <em>credits</em></strong>
              <p>+${fmtNum(totals.earned)} earned · −${fmtNum(totals.spent)} used</p>
            </span>
            <span class="stat-go" aria-hidden="true">${icon('arrow-up-right')}</span>
          </button>
          <div class="stat-card mint">
            <span class="stat-icon">${icon('calendar')}</span>
            <span class="stat-body">
              <small>Upcoming swaps</small>
              <strong>${upcoming.length} <em>${plural(upcoming.length, 'swap')}</em></strong>
              <p>${next ? `Next: ${esc(formatDay(next.date))} at ${esc(formatTime(next.date))}` : 'Nothing booked yet — browse the board.'}</p>
            </span>
          </div>
          <div class="stat-card butter">
            <span class="stat-icon">${icon('award')}</span>
            <span class="stat-body">
              <small>Completed swaps</small>
              <strong>${completed.length} <em>${plural(completed.length, 'swap')}</em></strong>
              <p>${completed.length ? `${fmtNum(completedHours)} ${plural(completedHours, 'hour')} of give-and-take` : 'Your first completed swap will show up here.'}</p>
            </span>
          </div>
        </section>

        <div class="tabs" role="tablist" aria-label="My plans sections">
          ${tabs.map((t) => `
            <button class="tab${tab === t.id ? ' is-active' : ''}" type="button" role="tab" aria-selected="${tab === t.id}" data-action="setPlansTab" data-tab="${t.id}" data-focus-key="plan-tab-${t.id}">
              ${t.label} <span class="count">${t.count}</span>
            </button>`).join('')}
        </div>

        <div class="plan-list" role="tabpanel">
          ${listHTML}
        </div>

        <section class="activity-section" aria-labelledby="activityTitle">
          <div class="section-head">
            <div>
              <p class="eyebrow">Time bank</p>
              <h2 id="activityTitle">Recent credit activity</h2>
            </div>
            <button class="link-btn" type="button" data-action="openLedger">Full activity ${icon('arrow-right')}</button>
          </div>
          <div class="activity-card">
            ${recentLedger.map((e) => `
              <div class="ledger-item">
                <span class="ledger-icon ${esc(e.kind)}">${icon(e.icon || 'clock')}</span>
                <span class="ledger-main">
                  <strong>${esc(e.title)}</strong>
                  <small>${esc(formatDay(e.date))} · ${ROUTE_LABEL[e.kind] || 'Activity'}</small>
                </span>
                <span class="ledger-amount ${e.amount > 0 ? 'plus' : 'minus'}">${signedAmount(e.amount)}</span>
              </div>`).join('')}
          </div>
        </section>
      </div>`;
  }

  /* ---------- Messages ---------- */

  function threadSnippet(thread) {
    const last = thread.messages[thread.messages.length - 1];
    if (!last) return 'Start the conversation';
    if (last.from === 'system') return last.text;
    return (last.from === 'me' ? 'You: ' : '') + last.text;
  }

  function msgHTML(m) {
    if (m.from === 'system') {
      return `<div class="msg-system">${esc(m.text)}</div>`;
    }
    const mine = m.from === 'me';
    return `
      <div class="msg ${mine ? 'me' : 'them'}">
        <div class="msg-bubble">${esc(m.text).replace(/\n/g, '<br>')}</div>
        <time datetime="${esc(m.at)}">${esc(formatTime(m.at))}</time>
      </div>`;
  }

  function messagesHTML() {
    ensureActiveThread();
    const threads = sortedThreads();
    const active = state.threads.find((t) => t.id === ui.activeThreadId) || null;
    const unread = unreadThreadCount();

    const list = threads.map((t) => {
      const person = getPerson(t.counterpartId);
      const last = t.messages[t.messages.length - 1];
      const isActive = active && active.id === t.id;
      return `
        <button class="thread-item${isActive ? ' is-active' : ''}${t.unread > 0 ? ' has-unread' : ''}" type="button" data-action="openThread" data-id="${esc(t.id)}" data-focus-key="thread-${esc(t.id)}" aria-current="${isActive ? 'true' : 'false'}">
          <span class="thread-avatar"><img src="${esc(person.avatar)}" alt=""></span>
          <span class="thread-body">
            <span class="thread-top"><strong>${esc(person.name)}</strong><time datetime="${esc(last ? last.at : '')}">${last ? esc(threadTime(last.at)) : ''}</time></span>
            <span class="thread-snippet" style="display:block">${esc(threadSnippet(t))}</span>
          </span>
          ${t.unread > 0 ? '<span class="thread-unread" aria-label="Unread"></span>' : ''}
        </button>`;
    }).join('');

    let panel = '';
    if (active) {
      const person = getPerson(active.counterpartId);
      const plan = active.planId ? getPlan(active.planId) : null;
      panel = `
        <div class="chat-head">
          <button class="chat-back" type="button" data-action="chatBack" aria-label="Back to conversations">${icon('arrow-left')}</button>
          <img src="${esc(person.avatar)}" alt="">
          <div class="chat-head-main">
            <h3>${esc(person.name)}</h3>
            <small>${esc(person.role)} · ${esc(person.neighborhood || 'Riverside')}</small>
          </div>
        </div>
        ${plan ? `
          <div class="chat-about">
            ${icon('calendar')}
            <span>About: <strong>${esc(plan.title)}</strong> · ${esc(formatDay(plan.date))} · ${esc(formatTime(plan.date))}${plan.status === 'completed' ? ' · completed' : ''}</span>
            <button type="button" data-action="goPlans" data-tab="${plan.status === 'completed' ? 'completed' : 'upcoming'}">View swap</button>
          </div>` : ''}
        <div class="chat-messages" id="chatMessages" role="log" aria-label="Conversation with ${esc(person.name)}">
          ${active.messages.length ? active.messages.map(msgHTML).join('') : `<div class="msg-system">Say hello to ${esc(person.firstName)} and sort out the details.</div>`}
        </div>
        <form class="chat-compose" id="chatForm" autocomplete="off">
          <input id="chatInput" type="text" placeholder="Message ${esc(person.firstName)}…" maxlength="600" value="${esc(ui.chatDraft)}" aria-label="Message ${esc(person.name)}">
          <button class="send-btn" id="chatSend" type="submit" aria-label="Send message"${ui.chatDraft.trim() ? '' : ' disabled'}>${icon('send')}</button>
        </form>`;
    } else {
      panel = `
        <div class="chat-empty">
          <span class="empty-illo">${icon('message')}</span>
          <h3>Your inbox is ready when you are.</h3>
          <p>When you offer help or book a swap, you’ll be able to chat with your neighbor right here.</p>
        </div>`;
    }

    return `
      <div class="page messages-page">
        <header class="page-head">
          <div>
            <p class="eyebrow">Messages</p>
            <h1>Good swaps start with a <em>hello.</em></h1>
            <p class="lede">Sort out the where and when, swap tips, or just say thanks. Keep it kind and clear.</p>
          </div>
        </header>
        <div class="messages-shell${ui.mobileChat ? ' mobile-open' : ''}">
          <aside class="chat-list" aria-label="Conversations">
            <div class="chat-list-head">
              <h2>Inbox</h2>
              <span>${threads.length} ${plural(threads.length, 'conversation')}${unread ? ` · ${unread} unread` : ''}</span>
            </div>
            <div class="thread-list">
              ${list || `<div class="notif-empty">No conversations yet.<br>Offer a hand on the board to start one.</div>`}
            </div>
          </aside>
          <section class="chat-panel" aria-label="Conversation">
            ${panel}
          </section>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------ *
   *  Rendering: modals
   * ------------------------------------------------------------------ */

  function postModalHTML(m) {
    const type = m.postType === 'offer' ? 'offer' : 'request';
    const draft = m.draft || {};
    const cat = m.postCategory && CATEGORIES.some((c) => c.id === m.postCategory) ? m.postCategory : 'tutoring';
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const defaultDate = draft.date || toDateInput(tomorrow);
    const defaultTime = draft.time || '17:00';
    const titlePh = type === 'offer' ? 'e.g. I can help you build a budget spreadsheet' : 'e.g. Help setting up a bike lock in 20 minutes';
    const descPh = 'The details, what you’ll bring, and anything that would make it easier.';

    return `
      <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="postModalTitle">
        <div class="modal-head">
          <div>
            <p class="eyebrow">Add to the board</p>
            <h2 id="postModalTitle">What are you swapping?</h2>
            <p class="modal-sub">Keep it clear and friendly — a neighbor should know exactly what to expect.</p>
          </div>
          <button class="modal-close" type="button" data-action="closeModal" aria-label="Close dialog">${icon('x')}</button>
        </div>
        <form id="postForm" novalidate autocomplete="off">
          <div class="modal-body">
            <div class="type-toggle" role="group" aria-label="Post type">
              <button class="type-option${type === 'request' ? ' is-active' : ''}" type="button" data-action="setPostType" data-value="request" aria-pressed="${type === 'request'}">
                <span class="type-opt-icon">${icon('heart')}</span>
                <span><strong>I need a hand</strong><small>Ask for help with something specific</small></span>
              </button>
              <button class="type-option${type === 'offer' ? ' is-active' : ''}" type="button" data-action="setPostType" data-value="offer" aria-pressed="${type === 'offer'}">
                <span class="type-opt-icon">${icon('sparkles')}</span>
                <span><strong>I can offer a hand</strong><small>Share a skill or some time</small></span>
              </button>
            </div>
            <input type="hidden" id="postType" name="type" value="${type}">
            <div class="post-hint${type === 'offer' ? ' is-offer' : ''}" id="postTypeHint">
              ${icon(type === 'offer' ? 'sparkles' : 'info')}
              <span>${type === 'offer' ? 'Offering help earns you time credits when the swap is completed.' : 'Requesting help uses your time credits when the swap is completed.'}</span>
            </div>
            <div class="form-grid">
              <div class="field span-2">
                <label for="postTitle">Give it a clear title <span class="counter"><span id="titleCount">${(draft.title || '').length}</span>/68</span></label>
                <input id="postTitle" type="text" maxlength="68" placeholder="${titlePh}" value="${esc(draft.title || '')}" data-autofocus>
                <span class="field-error">Add a short title so neighbors know what it is.</span>
              </div>
              <div class="field">
                <label for="postCategory">Category</label>
                <select id="postCategory">${CATEGORIES.map((c) => `<option value="${c.id}"${cat === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
                <span class="field-error">Pick a category.</span>
              </div>
              <div class="field">
                <label for="postCredits">Time it takes</label>
                <select id="postCredits">${creditOptionsHTML(draft.credits || 1)}</select>
                <span class="field-hint">1 hour = 1 credit.</span>
                <span class="field-error">Choose how long it takes.</span>
              </div>
              <div class="field span-2">
                <label for="postDesc">What should a neighbor know? <span class="counter"><span id="descCount">${(draft.description || '').length}</span>/280</span></label>
                <textarea id="postDesc" maxlength="280" placeholder="${descPh}">${esc(draft.description || '')}</textarea>
                <span class="field-error">Add a sentence or two of detail.</span>
              </div>
              <div class="field">
                <label for="postDate">Date</label>
                <input id="postDate" type="date" min="${toDateInput(new Date())}" value="${esc(defaultDate)}">
                <span class="field-error">Choose a date.</span>
              </div>
              <div class="field">
                <label for="postTime">Start time</label>
                <input id="postTime" type="time" value="${esc(defaultTime)}">
                <span class="field-error">Choose a time.</span>
              </div>
              <div class="field span-2">
                <label for="postLocation">Where? <span class="optional">Campus, neighborhood or online</span></label>
                <input id="postLocation" type="text" maxlength="60" placeholder="e.g. Riverside Library · Study Room 204" value="${esc(draft.location || '')}">
                <span class="field-error">Let neighbors know where to meet (or say remote).</span>
              </div>
            </div>
            <div class="form-error" id="postFormError" role="alert" hidden>Almost there — check the highlighted fields.</div>
          </div>
          <div class="modal-foot">
            <span class="foot-note">Free to post. You can remove it any time.</span>
            <button class="btn btn-ghost" type="button" data-action="closeModal">Cancel</button>
            <button class="btn btn-primary btn-lg" type="submit">${icon('plus')} ${type === 'offer' ? 'Post my offer' : 'Post my request'}</button>
          </div>
        </form>
      </div>`;
  }

  function detailModalHTML(m) {
    const l = getListing(m.id);
    if (!l) return '';
    const c = catOf(l.category);
    const host = getHost(l);
    const own = l.hostId === 'maya';
    const active = activePlanForListing(l.id);
    const saved = isSaved(l.id);
    const giving = l.type === 'request';
    const bio = host.bio || 'Environmental Science student, weekend gardener and firm believer that neighbors make the best teachers.';

    const credit = viewerCredit(l);
    let creditFact = '';
    let note = '';
    let big = '';
    let small = '';
    let cta = '';
    let actionState = '';

    if (own) {
      creditFact = `${creditAmount(l.credits)} · your ${l.type}`;
      note = 'This is your post. When a neighbor offers a hand, you’ll be able to arrange the details in Messages.';
      big = credit.tone === 'neutral' ? creditAmount(l.credits) : credit.text;
      small = l.type === 'request' ? 'you’ll release on completion' : 'you’ll earn on completion';
      cta = `<button class="btn btn-outline btn-lg is-disabled" type="button" disabled>Your post</button>`;
      actionState = 'This is your post';
    } else if (active) {
      creditFact = `${giving ? 'Earn' : 'Use'} ${creditAmount(l.credits)} on completion`;
      note = 'This swap is already in your plans. Head there to message, complete or cancel it.';
      big = credit.text;
      small = 'already in your plans';
      cta = `<button class="btn btn-primary btn-lg" type="button" data-action="goPlans" data-tab="upcoming">View plan ${icon('arrow-right')}</button>`;
      actionState = 'Already in your plans';
    } else if (giving) {
      creditFact = `Earn ${creditAmount(l.credits)}`;
      note = `Offering a hand is free. Once the swap is complete, ${creditAmount(l.credits)} will move from ${host.firstName}’s time bank to yours.`;
      big = `+${fmtNum(l.credits)} ${plural(l.credits, 'credit')}`;
      small = 'earned when you help';
      cta = `<button class="btn btn-primary btn-lg" type="button" data-action="startPlan" data-id="${esc(l.id)}">I can help ${icon('arrow-right')}</button>`;
    } else {
      creditFact = `Use ${creditAmount(l.credits)}`;
      note = `Booking is free now. When you mark the swap complete, ${creditAmount(l.credits)} will be released from your time bank to ${host.firstName}.`;
      big = `−${fmtNum(l.credits)} ${plural(l.credits, 'credit')}`;
      small = 'released when complete';
      cta = `<button class="btn btn-coral btn-lg" type="button" data-action="startPlan" data-id="${esc(l.id)}">Request this swap ${icon('arrow-right')}</button>`;
    }

    return `
      <div class="modal modal-lg detail-modal" role="dialog" aria-modal="true" aria-labelledby="detailTitle">
        <div class="detail-banner" style="${catStyle(c)}">
          <button class="modal-close" type="button" data-action="closeModal" aria-label="Close dialog">${icon('x')}</button>
          <div class="detail-banner-top">
            <span class="lc-cat-icon">${icon(c.icon)}</span>
            <span class="pill ${l.type}">${TYPE_LABELS[l.type]}</span>
            <button class="save-btn detail-save${saved ? ' is-saved' : ''}" type="button" data-action="toggleSave" data-id="${esc(l.id)}" data-title="${esc(l.title)}" aria-label="${saved ? 'Remove from saved' : 'Save to your list'}: ${esc(l.title)}" aria-pressed="${saved}">${icon('bookmark')}</button>
          </div>
          <h2 id="detailTitle">${esc(l.title)}</h2>
          <p class="detail-byline"><img src="${esc(host.avatar)}" alt=""><span>Posted by <strong>${own ? 'you' : esc(host.name)}</strong> · ${esc(c.name)} · ${esc(formatRelative(l.postedAt))}</span></p>
        </div>
        <div class="modal-body">
          <p class="detail-desc">${esc(l.description)}</p>
          <div class="detail-facts">
            <div class="detail-fact">
              <span class="detail-fact-icon">${icon('calendar')}</span>
              <div><small>When</small><strong>${esc(formatDay(l.date))} · ${esc(formatTime(l.date))}</strong></div>
            </div>
            <div class="detail-fact">
              <span class="detail-fact-icon">${icon('pin')}</span>
              <div><small>Where</small><strong>${esc(l.location)}</strong></div>
            </div>
            <div class="detail-fact">
              <span class="detail-fact-icon">${icon('clock')}</span>
              <div><small>Time credit</small><strong>${esc(creditFact)}</strong></div>
            </div>
            <div class="detail-fact">
              <span class="detail-fact-icon">${icon(c.icon)}</span>
              <div><small>Category</small><strong>${esc(c.name)}</strong></div>
            </div>
          </div>
          <div class="host-card">
            <img src="${esc(host.avatar)}" alt="">
            <div class="host-card-main">
              <div class="host-card-top">
                <strong>${own ? 'You' : esc(host.name)}</strong>
                <span>${own ? 'Your post' : `${host.swaps} ${plural(host.swaps, 'swap')} completed`}</span>
              </div>
              <p class="host-card-role">${esc(host.role)}${host.joined ? ` · Member since ${esc(host.joined)}` : ''}</p>
              <p class="host-card-bio">${esc(bio)}</p>
            </div>
          </div>
          <div class="detail-note">${icon('shield')}<span>${esc(note)}</span></div>
        </div>
        <div class="modal-foot detail-foot">
          <div class="detail-credit-big"><strong>${esc(big)}</strong><small>${esc(small)}${actionState ? ` · ${esc(actionState)}` : ''}</small></div>
          ${cta}
        </div>
      </div>`;
  }

  function howModalHTML() {
    return `
      <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="howTitle">
        <div class="modal-head">
          <div>
            <p class="eyebrow">How CommonGround works</p>
            <h2 id="howTitle">An hour is always an hour.</h2>
            <p class="modal-sub">Money complicates favors. We run on time credits instead — a simple way to keep giving and getting balanced.</p>
          </div>
          <button class="modal-close" type="button" data-action="closeModal" aria-label="Close dialog">${icon('x')}</button>
        </div>
        <div class="modal-body">
          <div class="how-grid">
            <div class="how-step">
              <div class="how-step-top"><span class="how-num">01</span><span class="how-step-icon">${icon('edit')}</span></div>
              <h3>Post a swap</h3>
              <p>Ask for a hand or offer a skill. Pick a time, a place and how many hours it’ll take.</p>
            </div>
            <div class="how-step">
              <div class="how-step-top"><span class="how-num">02</span><span class="how-step-icon">${icon('message')}</span></div>
              <h3>Match up</h3>
              <p>A neighbor steps in. Your swap appears in My plans, where you can message and sort out the details.</p>
            </div>
            <div class="how-step">
              <div class="how-step-top"><span class="how-num">03</span><span class="how-step-icon">${icon('check')}</span></div>
              <h3>Swap &amp; log it</h3>
              <p>After you meet, mark it complete. Credits move from the person who got help to the person who gave it.</p>
            </div>
          </div>
          <div class="how-credit-card" aria-label="Give an hour, earn one credit. Get an hour, use one credit.">
            <div class="how-credit-side">
              <span class="pill">Give an hour</span>
              <strong>+1 credit</strong>
              <small>lands in your time bank</small>
            </div>
            <span class="how-eq" aria-hidden="true">=</span>
            <div class="how-credit-side">
              <span class="pill">Get an hour</span>
              <strong>−1 credit</strong>
              <small>released to your neighbor</small>
            </div>
          </div>
          <ul class="how-list">
            <li>${icon('check')}<span>Everyone starts with <strong>2 welcome credits</strong>. No money changes hands — ever.</span></li>
            <li>${icon('check')}<span>Offering help is always free. You only release credits when you mark a swap complete.</span></li>
            <li>${icon('check')}<span>Short on credits? Offer a hand on a request first, then spend them on something you need.</span></li>
            <li>${icon('check')}<span>This is a local demo: your posts, plans and messages are saved in this browser only.</span></li>
          </ul>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary btn-lg" type="button" data-action="closeModal" data-autofocus>Got it — let’s swap ${icon('arrow-right')}</button>
        </div>
      </div>`;
  }

  function confirmModalHTML(m) {
    const tone = m.iconTone || 'earn';
    return `
      <div class="modal modal-md" role="dialog" aria-modal="true" aria-labelledby="confirmTitle">
        <div class="modal-head">
          <div>
            <p class="eyebrow">${esc(m.eyebrow || 'Just checking')}</p>
            <h2 id="confirmTitle">${esc(m.title)}</h2>
          </div>
          <button class="modal-close" type="button" data-action="closeModal" aria-label="Close dialog">${icon('x')}</button>
        </div>
        <div class="modal-body">
          <p class="confirm-text">${m.body}</p>
          ${m.boxTitle ? `
            <div class="confirm-box">
              <span class="confirm-box-icon ${tone}">${icon(m.boxIcon || 'info')}</span>
              <div><strong>${esc(m.boxTitle)}</strong><small>${esc(m.boxText || '')}</small></div>
            </div>` : ''}
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" type="button" data-action="closeModal" data-autofocus>${esc(m.cancelLabel || 'Cancel')}</button>
          <button class="btn ${m.tone === 'coral' ? 'btn-coral' : 'btn-primary'}" type="button" data-action="confirmModal">${esc(m.confirmLabel || 'Confirm')}</button>
        </div>
      </div>`;
  }

  function ledgerModalHTML() {
    const entries = state.ledger.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    return `
      <div class="modal modal-md" role="dialog" aria-modal="true" aria-labelledby="ledgerTitle">
        <div class="modal-head">
          <div>
            <p class="eyebrow">Time bank activity</p>
            <h2 id="ledgerTitle">Your time, accounted for.</h2>
          </div>
          <button class="modal-close" type="button" data-action="closeModal" aria-label="Close dialog">${icon('x')}</button>
        </div>
        <div class="modal-body">
          <p class="how-lede" style="margin-bottom:8px">Every credit comes from an hour you gave, or goes to an hour you received. Here’s where yours have been.</p>
          <ul class="ledger-list">
            ${entries.map((e) => `
              <li class="ledger-item">
                <span class="ledger-icon ${esc(e.kind)}">${icon(e.icon || 'clock')}</span>
                <span class="ledger-main">
                  <strong>${esc(e.title)}</strong>
                  <small>${esc(formatDay(e.date))} · ${ROUTE_LABEL[e.kind] || 'Activity'}</small>
                </span>
                <span class="ledger-amount ${e.amount > 0 ? 'plus' : 'minus'}">${signedAmount(e.amount)}</span>
              </li>`).join('')}
          </ul>
          <div class="ledger-total"><span>Current balance</span><strong>${fmtNum(state.user.credits)} credits</strong></div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" type="button" data-action="closeModal" data-autofocus>Done</button>
        </div>
      </div>`;
  }

  function modalHTML(m) {
    switch (m.type) {
      case 'post': return postModalHTML(m);
      case 'detail': return detailModalHTML(m);
      case 'how': return howModalHTML();
      case 'confirm': return confirmModalHTML(m);
      case 'ledger': return ledgerModalHTML();
      default: return '';
    }
  }

  function renderModal() {
    if (!ui.modal) {
      els.modalRoot.innerHTML = '';
      document.body.classList.remove('modal-open');
      return;
    }
    const html = modalHTML(ui.modal);
    if (!html) {
      ui.modal = null;
      els.modalRoot.innerHTML = '';
      document.body.classList.remove('modal-open');
      return;
    }
    els.modalRoot.innerHTML = `<div class="modal-backdrop" data-backdrop="true">${html}</div>`;
    document.body.classList.add('modal-open');
    const first = els.modalRoot.querySelector('[data-autofocus]') || els.modalRoot.querySelector('.modal button, .modal input:not([type="hidden"]), .modal select, .modal textarea');
    if (first) {
      try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); }
    }
  }

  function openModal(modal) {
    let trigger = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    const hadPopover = Boolean(ui.popover);
    ui.popover = null;
    if (hadPopover) {
      renderChromeOnly(true);
      if (trigger && !document.contains(trigger)) trigger = null;
    }
    lastFocused = trigger;
    ui.modal = modal;
    renderModal();
  }

  function closeModal() {
    if (!ui.modal) return;
    ui.modal = null;
    renderModal();
    if (lastFocused && document.contains(lastFocused)) {
      try { lastFocused.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
    lastFocused = null;
  }

  /* ------------------------------------------------------------------ *
   *  Rendering: orchestration
   * ------------------------------------------------------------------ */

  function scrollChat() {
    const box = document.getElementById('chatMessages');
    if (box) box.scrollTop = box.scrollHeight;
  }

  function afterView(opts) {
    if (ui.view !== 'messages') return;
    scrollChat();
    if (opts && opts.focusChat) {
      const input = document.getElementById('chatInput');
      if (input) {
        try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
        const len = input.value.length;
        try { input.setSelectionRange(len, len); } catch (err) { /* ignore */ }
      }
    }
  }

  function renderChromeOnly(skipCapture) {
    const desc = skipCapture ? null : captureFocus();
    els.sidebar.innerHTML = sidebarHTML();
    els.topbar.innerHTML = topbarHTML();
    els.mobileNav.innerHTML = mobileNavHTML();
    if (desc) restoreFocus(desc);
  }

  function renderAll(opts) {
    opts = opts || {};
    const desc = opts.focus === false ? null : (opts.focus || (opts.preserveFocus ? captureFocus() : null));
    els.sidebar.innerHTML = sidebarHTML();
    els.topbar.innerHTML = topbarHTML();
    els.mobileNav.innerHTML = mobileNavHTML();
    els.view.innerHTML = viewHTML();

    if (opts.scrollTop) window.scrollTo(0, 0);

    if (opts.focusSel) {
      const el = document.querySelector(opts.focusSel);
      if (el) { try { el.focus({ preventScroll: true }); } catch (err) { el.focus(); } }
    } else if (opts.focusTitle) {
      const h = els.view.querySelector('h1');
      if (h) {
        h.setAttribute('tabindex', '-1');
        try { h.focus({ preventScroll: true }); } catch (err) { h.focus(); }
      }
    } else if (desc) {
      restoreFocus(desc);
    }
    afterView(opts);
  }

  function renderViewOnly(opts) {
    opts = opts || {};
    const desc = opts.focus === false ? null : (opts.focus || captureFocus());
    // A highlight is a one-time welcome for a freshly posted swap; clear it once the user starts interacting.
    ui.newListingId = null;
    ui.newPlanId = null;
    els.view.innerHTML = viewHTML();
    if (opts.anim === false) {
      const grid = document.getElementById('listingGrid');
      if (grid) grid.classList.add('no-anim');
      els.view.querySelectorAll('.plan-card').forEach((card) => { card.style.animation = 'none'; });
    }
    if (opts.focusSel) {
      const el = document.querySelector(opts.focusSel);
      if (el) { try { el.focus({ preventScroll: true }); } catch (err) { el.focus(); } }
    } else if (desc) {
      restoreFocus(desc);
    }
    afterView(opts);
  }

  /* ------------------------------------------------------------------ *
   *  Navigation
   * ------------------------------------------------------------------ */

  function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
    return VIEWS.includes(raw) ? raw : 'home';
  }

  function isDesktopMessages() {
    return window.matchMedia('(min-width: 861px)').matches;
  }

  function markThreadRead(id) {
    const t = state.threads.find((x) => x.id === id);
    if (t && t.unread > 0) { t.unread = 0; persist(); }
  }

  function clearToasts() {
    if (els.toastRoot) els.toastRoot.innerHTML = '';
  }

  function navigate(view, opts) {
    opts = opts || {};
    if (!VIEWS.includes(view)) view = 'home';
    const changed = ui.view !== view;
    closeModal();
    clearToasts();
    ui.view = view;
    ui.popover = null;
    if (view === 'messages') {
      ui.mobileChat = false;
      ensureActiveThread();
      if (isDesktopMessages() && ui.activeThreadId) markThreadRead(ui.activeThreadId);
    }
    if (view !== 'exchange') ui.newListingId = null;
    if (view !== 'plans') ui.newPlanId = null;
    if (parseHash() !== view) location.hash = view;
    renderAll({ scrollTop: changed || opts.scrollTop !== false, focusTitle: changed || Boolean(opts.focusTitle) });
  }

  /* ------------------------------------------------------------------ *
   *  Toasts
   * ------------------------------------------------------------------ */

  function showToast(message, tone) {
    const el = document.createElement('div');
    el.className = `toast${tone && tone !== 'success' ? ' tone-' + tone : ''}`;
    const ico = tone === 'coral' ? 'alert' : tone === 'info' ? 'info' : 'check';
    el.innerHTML = `<span class="toast-icon">${icon(ico)}</span><span>${esc(message)}</span>`;
    els.toastRoot.appendChild(el);
    while (els.toastRoot.children.length > 3) els.toastRoot.removeChild(els.toastRoot.firstElementChild);
    window.setTimeout(() => {
      el.classList.add('is-leaving');
      window.setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 3600);
  }

  /* ------------------------------------------------------------------ *
   *  Actions
   * ------------------------------------------------------------------ */

  function openPostModal(type, category) {
    const preferredCat = category && CATEGORIES.some((c) => c.id === category)
      ? category
      : (ui.board.category !== 'all' ? ui.board.category : 'tutoring');
    openModal({
      type: 'post',
      postType: type === 'offer' ? 'offer' : 'request',
      postCategory: preferredCat,
      draft: {}
    });
  }

  function openDetail(id) {
    if (!getListing(id)) return;
    openModal({ type: 'detail', id });
  }

  function syncSaveButtons(id, saved) {
    let selector = '';
    try { selector = `.save-btn[data-id="${(window.CSS && CSS.escape ? CSS.escape(id) : id).replace(/"/g, '\\"')}"]`; }
    catch (err) { return; }
    document.querySelectorAll(selector).forEach((btn) => {
      btn.classList.toggle('is-saved', saved);
      btn.setAttribute('aria-pressed', String(saved));
      btn.setAttribute('aria-label', `${saved ? 'Remove from saved' : 'Save to your list'}: ${btn.dataset.title || 'swap'}`);
    });
  }

  function toggleSave(id) {
    if (!getListing(id)) return;
    const idx = state.saved.indexOf(id);
    let nowSaved;
    if (idx >= 0) { state.saved.splice(idx, 1); nowSaved = false; } else { state.saved.push(id); nowSaved = true; }
    persist();
    if (ui.view === 'exchange' || ui.view === 'home') renderViewOnly();
    syncSaveButtons(id, nowSaved);
    showToast(nowSaved ? 'Saved to your list.' : 'Removed from your saved swaps.', 'info');
  }

  function startPlan(listingId) {
    const listing = getListing(listingId);
    if (!listing) return;
    if (listing.hostId === 'maya') { showToast('This is your own post.', 'info'); return; }

    const existing = activePlanForListing(listingId);
    if (existing) {
      closeModal();
      ui.plansTab = 'upcoming';
      navigate('plans');
      showToast('This swap is already in your plans.', 'info');
      return;
    }

    const host = getHost(listing);
    const role = listing.type === 'request' ? 'helper' : 'receiver';

    if (role === 'receiver' && state.user.credits + 0.0001 < listing.credits) {
      const diff = round1(listing.credits - state.user.credits);
      const need = creditAmount(listing.credits);
      const have = creditAmount(state.user.credits);
      openModal({
        type: 'confirm',
        eyebrow: 'Time bank check',
        title: 'You’re a little short on credits.',
        body: `<strong>${esc(listing.title)}</strong> uses <strong>${esc(need)}</strong>, and your time bank has <strong>${esc(have)}</strong>. Offer a hand on a request first to top up — that’s how the circle keeps turning.`,
        boxTitle: `You need ${fmtNum(diff)} more ${plural(diff, 'credit')}`,
        boxText: 'Browse “Needs a hand” posts to earn them.',
        boxIcon: 'clock',
        iconTone: 'warn',
        confirmLabel: 'Browse requests',
        cancelLabel: 'Maybe later',
        tone: 'primary',
        onConfirm: () => {
          ui.board = { q: '', type: 'request', category: 'all', savedOnly: false, sort: 'soonest' };
          closeModal();
          navigate('exchange');
        }
      });
      return;
    }

    const now = new Date().toISOString();
    const planId = makeId('p');
    const systemText = role === 'helper'
      ? `You offered to help ${host.firstName} with “${listing.title}”. Say hello and sort out the details.`
      : `You booked “${listing.title}” with ${host.firstName}. Say hello and sort out the details.`;
    const systemMsg = { id: makeId('m'), from: 'system', text: systemText, at: now };

    // Keep one conversation per neighbor: reuse an existing thread and point it at the new swap.
    let thread = state.threads.find((t) => t.counterpartId === host.id);
    if (thread) {
      thread.planId = planId;
      thread.messages.push(systemMsg);
      state.threads = [thread, ...state.threads.filter((t) => t.id !== thread.id)];
    } else {
      thread = { id: makeId('t'), counterpartId: host.id, planId, unread: 0, messages: [systemMsg] };
      state.threads.unshift(thread);
    }
    const plan = {
      id: planId,
      listingId: listing.id,
      listingType: listing.type,
      title: listing.title,
      category: listing.category,
      credits: listing.credits,
      role,
      counterpartId: host.id,
      date: listing.date,
      location: listing.location,
      status: 'upcoming',
      createdAt: now,
      threadId: thread.id
    };
    state.plans.unshift(plan);
    state.notifications.unshift({
      id: makeId('n'),
      type: 'plan',
      text: role === 'helper'
        ? `You’re in! ${host.name} can see your offer to help with “${listing.title}”.`
        : `You’re booked with ${host.name}. Send a quick hello.`,
      at: now,
      read: false,
      target: 'plans',
      tab: 'upcoming',
      planId: plan.id
    });
    ui.plansTab = 'upcoming';
    ui.newPlanId = plan.id;
    closeModal();
    persist();
    navigate('plans');
    showToast(role === 'helper'
      ? `You’re on! ${host.firstName} will see your offer.`
      : `Booked with ${host.firstName}! ${fmtNum(listing.credits)} ${plural(listing.credits, 'credit')} released on completion.`, 'success');
  }

  function askComplete(planId) {
    const plan = getPlan(planId);
    if (!plan || plan.status !== 'upcoming') return;
    const giving = plan.role === 'helper';
    const person = getPerson(plan.counterpartId);
    const amt = creditAmount(plan.credits);
    if (!giving && state.user.credits + 0.0001 < plan.credits) {
      const diff = round1(plan.credits - state.user.credits);
      openModal({
        type: 'confirm',
        eyebrow: 'Time bank check',
        title: 'You need a little more time.',
        body: `“${esc(plan.title)}” releases <strong>${esc(amt)}</strong> to ${esc(person.name)}, and your time bank has <strong>${esc(creditAmount(state.user.credits))}</strong>. Offer a hand on a request first, then come back to wrap this one up.`,
        boxTitle: `You need ${fmtNum(diff)} more ${plural(diff, 'credit')}`,
        boxText: 'Browse “Needs a hand” posts to earn them.',
        boxIcon: 'clock',
        iconTone: 'warn',
        confirmLabel: 'Browse requests',
        cancelLabel: 'Maybe later',
        tone: 'primary',
        onConfirm: () => {
          ui.board = { q: '', type: 'request', category: 'all', savedOnly: false, sort: 'soonest' };
          closeModal();
          navigate('exchange');
        }
      });
      return;
    }
    openModal({
      type: 'confirm',
      eyebrow: 'Wrap it up',
      title: giving ? 'Mark this swap complete?' : 'Ready to release your credits?',
      body: giving
        ? `Once you’ve swapped, mark it complete and <strong>${esc(amt)}</strong> will land in your time bank from ${esc(person.name)}.`
        : `When you mark this complete, <strong>${esc(amt)}</strong> will move from your time bank to ${esc(person.name)}.`,
      boxTitle: giving ? `+${fmtNum(plan.credits)} ${plural(plan.credits, 'credit')} to you` : `−${fmtNum(plan.credits)} ${plural(plan.credits, 'credit')} from your time bank`,
      boxText: `“${plan.title}” · with ${person.name}`,
      boxIcon: giving ? 'award' : 'clock',
      iconTone: giving ? 'earn' : 'spend',
      confirmLabel: giving ? 'Complete & bank credits' : 'Complete & release credits',
      cancelLabel: 'Not yet',
      tone: 'primary',
      onConfirm: () => completePlan(plan.id)
    });
  }

  function completePlan(planId) {
    const plan = getPlan(planId);
    if (!plan || plan.status !== 'upcoming') return;
    const giving = plan.role === 'helper';
    const person = getPerson(plan.counterpartId);
    if (!giving && state.user.credits + 0.0001 < plan.credits) {
      showToast('You need a few more credits to complete this swap.', 'coral');
      return;
    }
    const now = new Date().toISOString();
    plan.status = 'completed';
    plan.completedAt = now;

    if (giving) {
      state.user.credits = round1(state.user.credits + plan.credits);
      state.ledger.unshift({
        id: makeId('e'),
        title: plan.title,
        amount: plan.credits,
        kind: 'earned',
        date: now,
        icon: catOf(plan.category).icon
      });
    } else {
      state.user.credits = round1(state.user.credits - plan.credits);
      state.ledger.unshift({
        id: makeId('e'),
        title: plan.title,
        amount: -plan.credits,
        kind: 'spent',
        date: now,
        icon: catOf(plan.category).icon
      });
    }
    state.communityHours = round1(state.communityHours + plan.credits);
    state.notifications.unshift({
      id: makeId('n'),
      type: 'credit',
      text: giving
        ? `You earned +${creditAmount(plan.credits)} for “${plan.title}”.`
        : `${creditAmount(plan.credits)} released to ${person.name} for “${plan.title}”.`,
      at: now,
      read: false,
      target: 'plans',
      tab: 'completed',
      planId: plan.id
    });

    ui.plansTab = 'completed';
    ui.newPlanId = plan.id;
    persist();
    renderAll({ focus: false });
    showToast(giving
      ? `+${fmtNum(plan.credits)} ${plural(plan.credits, 'credit')} banked. Thank you, ${state.user.firstName}!`
      : `Swap complete. ${fmtNum(plan.credits)} ${plural(plan.credits, 'credit')} released to ${person.firstName}.`, 'success');
  }

  function askCancel(planId) {
    const plan = getPlan(planId);
    if (!plan || plan.status !== 'upcoming') return;
    const person = getPerson(plan.counterpartId);
    openModal({
      type: 'confirm',
      eyebrow: 'Change of plans',
      title: 'Cancel this swap?',
      body: `This removes <strong>${esc(plan.title)}</strong> from your upcoming plans and lets ${esc(person.name)} know it’s off. No credits change hands.`,
      boxTitle: 'Nothing will be charged',
      boxText: 'You can always book or offer again later.',
      boxIcon: 'calendar',
      iconTone: 'warn',
      confirmLabel: 'Cancel swap',
      cancelLabel: 'Keep it',
      tone: 'coral',
      onConfirm: () => cancelPlan(plan.id)
    });
  }

  function cancelPlan(planId) {
    const idx = state.plans.findIndex((p) => p.id === planId && p.status === 'upcoming');
    if (idx < 0) return;
    const plan = state.plans[idx];
    state.plans.splice(idx, 1);

    const thread = plan.threadId ? state.threads.find((t) => t.id === plan.threadId) : null;
    if (thread) {
      const onlySystem = thread.messages.every((m) => m.from === 'system');
      if (onlySystem) {
        state.threads = state.threads.filter((t) => t.id !== thread.id);
        if (ui.activeThreadId === thread.id) {
          ui.activeThreadId = state.threads[0] ? state.threads[0].id : null;
          ui.chatDraft = '';
        }
      } else {
        thread.planId = null;
        thread.messages.push({ id: makeId('m'), from: 'system', text: `The swap “${plan.title}” was cancelled.`, at: new Date().toISOString() });
      }
    }
    state.notifications = state.notifications.filter((n) => !(n.target === 'plans' && (n.planId === plan.id || (!n.read && n.text.includes(plan.title)))));
    persist();
    renderAll({ focus: false });
    showToast('Swap cancelled. No credits changed.', 'info');
  }

  function askRemovePost(listingId) {
    const listing = getListing(listingId);
    if (!listing || listing.hostId !== 'maya') return;
    openModal({
      type: 'confirm',
      eyebrow: 'Your post',
      title: 'Remove this post?',
      body: `<strong>${esc(listing.title)}</strong> will come off the board. Any conversations about it stay in your inbox.`,
      boxTitle: 'Your post will be removed',
      boxText: 'You can always post it again later.',
      boxIcon: 'trash',
      iconTone: 'warn',
      confirmLabel: 'Remove post',
      cancelLabel: 'Keep it',
      tone: 'coral',
      onConfirm: () => removePost(listing.id)
    });
  }

  function removePost(listingId) {
    const listing = getListing(listingId);
    if (!listing || listing.hostId !== 'maya') return;
    state.listings = state.listings.filter((l) => l.id !== listingId);
    state.saved = state.saved.filter((id) => id !== listingId);
    persist();
    renderAll({ focus: false });
    showToast('Post removed from the board.', 'info');
  }

  function resetDemo() {
    state = buildSeedState();
    ui.board = { q: '', type: 'all', category: 'all', savedOnly: false, sort: 'soonest' };
    ui.globalQuery = '';
    ui.plansTab = 'upcoming';
    ui.activeThreadId = state.threads[0] ? state.threads[0].id : null;
    ui.chatDraft = '';
    ui.mobileChat = false;
    ui.newListingId = null;
    ui.newPlanId = null;
    ui.popover = null;
    persist();
    navigate('home');
    showToast('Demo reset. Welcome back, Maya!', 'info');
  }

  function openThread(threadId) {
    const thread = state.threads.find((t) => t.id === threadId);
    if (!thread) return;
    if (ui.activeThreadId !== thread.id) ui.chatDraft = '';
    const wasMessages = ui.view === 'messages';
    ui.activeThreadId = thread.id;
    ui.mobileChat = true;
    ui.popover = null;
    closeModal();
    clearToasts();
    if (thread.unread > 0) { thread.unread = 0; persist(); }
    ui.view = 'messages';
    if (parseHash() !== 'messages') location.hash = 'messages';
    const desktop = isDesktopMessages();
    renderAll({ scrollTop: !wasMessages, focusTitle: !wasMessages && !desktop, focusChat: desktop });
    if (!desktop) afterView({ focusChat: false });
  }

  function submitChat(e) {
    e.preventDefault();
    const thread = state.threads.find((t) => t.id === ui.activeThreadId);
    const text = ui.chatDraft.trim();
    if (!thread || !text) return;
    thread.messages.push({ id: makeId('m'), from: 'me', text, at: new Date().toISOString() });
    ui.chatDraft = '';
    persist();
    renderAll({ focusChat: true });
  }

  function submitPost(e) {
    e.preventDefault();
    const form = e.target;
    const errBox = $('#postFormError', form);
    errBox.hidden = true;
    form.querySelectorAll('.field.has-error').forEach((f) => f.classList.remove('has-error'));

    const type = $('#postType', form).value === 'offer' ? 'offer' : 'request';
    const title = $('#postTitle', form).value.trim();
    const category = $('#postCategory', form).value;
    const credits = Number($('#postCredits', form).value);
    const description = $('#postDesc', form).value.trim();
    const dateVal = $('#postDate', form).value;
    const timeVal = $('#postTime', form).value;
    const location = $('#postLocation', form).value.trim();

    const invalid = [];
    const mark = (id) => {
      const field = $(id, form).closest('.field');
      if (field) field.classList.add('has-error');
      invalid.push($(id, form));
    };

    if (!title) mark('#postTitle');
    if (!CATEGORIES.some((c) => c.id === category)) mark('#postCategory');
    if (!CREDIT_OPTIONS.includes(credits)) mark('#postCredits');
    if (description.length < 10) mark('#postDesc');
    if (!location) mark('#postLocation');

    let when = null;
    if (dateVal && timeVal) when = new Date(`${dateVal}T${timeVal}:00`);
    if (!when || Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
      if (!dateVal) mark('#postDate');
      else mark('#postTime');
      when = null;
    }

    if (invalid.length) {
      errBox.hidden = false;
      try { invalid[0].focus({ preventScroll: false }); } catch (err) { invalid[0].focus(); }
      return;
    }

    const listing = {
      id: makeId('l'),
      type,
      category,
      hostId: 'maya',
      title,
      description,
      credits,
      location,
      date: when.toISOString(),
      postedAt: new Date().toISOString(),
      tags: []
    };
    state.listings.unshift(listing);
    ui.board = { q: '', type: 'all', category: 'all', savedOnly: false, sort: 'newest' };
    ui.newListingId = listing.id;
    closeModal();
    persist();
    navigate('exchange');
    showToast(type === 'offer' ? 'Your offer is live on the board.' : 'Your request is live on the board.', 'success');
  }

  function setPostType(value) {
    const val = value === 'offer' ? 'offer' : 'request';
    document.querySelectorAll('.type-option').forEach((btn) => {
      const on = btn.dataset.value === val;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const hidden = document.getElementById('postType');
    if (hidden) hidden.value = val;
    const hint = document.getElementById('postTypeHint');
    if (hint) {
      hint.classList.toggle('is-offer', val === 'offer');
      hint.innerHTML = `${icon(val === 'offer' ? 'sparkles' : 'info')}<span>${val === 'offer' ? 'Offering help earns you time credits when the swap is completed.' : 'Requesting help uses your time credits when the swap is completed.'}</span>`;
    }
    const submit = document.querySelector('#postForm button[type="submit"]');
    if (submit) submit.innerHTML = `${icon('plus')} ${val === 'offer' ? 'Post my offer' : 'Post my request'}`;
    const title = document.getElementById('postTitle');
    if (title) title.placeholder = val === 'offer' ? 'e.g. I can help you build a budget spreadsheet' : 'e.g. Help setting up a bike lock in 20 minutes';
  }

  function clearBoardFilters(focusSel) {
    ui.board.q = '';
    ui.board.type = 'all';
    ui.board.category = 'all';
    ui.board.savedOnly = false;
    renderViewOnly(focusSel ? { focusSel } : {});
  }

  /* ------------------------------------------------------------------ *
   *  Event handling
   * ------------------------------------------------------------------ */

  function handleAction(el) {
    const action = el.dataset.action;
    switch (action) {
      case 'closeModal':
        closeModal();
        break;

      case 'confirmModal': {
        const m = ui.modal;
        if (!m || m.type !== 'confirm') break;
        const fn = m.onConfirm;
        closeModal();
        if (typeof fn === 'function') fn();
        break;
      }

      case 'togglePopover': {
        const name = el.dataset.popover;
        ui.popover = ui.popover === name ? null : name;
        renderChromeOnly();
        break;
      }

      case 'openHow':
        openModal({ type: 'how' });
        break;

      case 'openLedger':
        openModal({ type: 'ledger' });
        break;

      case 'openPost':
        openPostModal(el.dataset.type || 'request', el.dataset.category);
        break;

      case 'openDetail':
        openDetail(el.dataset.id);
        break;

      case 'toggleSave':
        toggleSave(el.dataset.id);
        break;

      case 'startPlan':
        startPlan(el.dataset.id);
        break;

      case 'askComplete':
        askComplete(el.dataset.id);
        break;

      case 'askCancel':
        askCancel(el.dataset.id);
        break;

      case 'askRemovePost':
        askRemovePost(el.dataset.id);
        break;

      case 'messagePlan': {
        const plan = getPlan(el.dataset.id);
        if (plan && plan.threadId) openThread(plan.threadId);
        break;
      }

      case 'goPlans': {
        ui.plansTab = el.dataset.tab || 'upcoming';
        navigate('plans');
        break;
      }

      case 'profileNav':
        ui.popover = null;
        navigate(el.dataset.view || 'home');
        break;

      case 'askReset':
        openModal({
          type: 'confirm',
          eyebrow: 'Fresh start',
          title: 'Reset the demo?',
          body: 'This restores the original board, conversations and credit history for Maya. Anything you’ve posted, saved or completed will be cleared.',
          boxTitle: 'Back to the beginning',
          boxText: '3.5 credits · 1 upcoming swap · 148 neighbors',
          boxIcon: 'rotate',
          iconTone: 'warn',
          confirmLabel: 'Reset demo',
          cancelLabel: 'Keep my changes',
          tone: 'coral',
          onConfirm: resetDemo
        });
        break;

      case 'markAllRead':
        state.notifications.forEach((n) => { n.read = true; });
        persist();
        renderChromeOnly();
        break;

      case 'notifClick': {
        const n = state.notifications.find((x) => x.id === el.dataset.id);
        if (!n) break;
        n.read = true;
        ui.popover = null;
        persist();
        if (n.target === 'messages' && n.threadId) {
          openThread(n.threadId);
        } else if (n.target === 'plans') {
          ui.plansTab = n.tab || 'upcoming';
          navigate('plans');
        } else if (n.target === 'exchange') {
          navigate('exchange');
        } else {
          renderChromeOnly();
          renderViewOnly({ focus: false });
        }
        break;
      }

      case 'setPlansTab':
        if (el.dataset.tab && el.dataset.tab !== ui.plansTab) {
          ui.plansTab = el.dataset.tab;
          ui.newPlanId = null;
          renderViewOnly();
        }
        break;

      case 'filterType':
        ui.board.type = el.dataset.value || 'all';
        renderViewOnly();
        break;

      case 'filterCategory':
        ui.board.category = el.dataset.value || 'all';
        if (ui.board.category === 'all') ui.board.savedOnly = false;
        renderViewOnly();
        break;

      case 'toggleSavedOnly':
        ui.board.savedOnly = !ui.board.savedOnly;
        renderViewOnly();
        break;

      case 'clearFilters':
        clearBoardFilters('#boardSearch');
        break;

      case 'clearBoardSearch':
        ui.board.q = '';
        renderViewOnly({ focusSel: '#boardSearch' });
        break;

      case 'browseAll':
        ui.board.q = '';
        ui.board.type = 'all';
        ui.board.category = 'all';
        ui.board.savedOnly = false;
        navigate('exchange');
        break;

      case 'browseCategory':
        ui.board.q = '';
        ui.board.type = 'all';
        ui.board.category = el.dataset.value || 'all';
        ui.board.savedOnly = false;
        navigate('exchange');
        break;

      case 'setPostType':
        setPostType(el.dataset.value);
        break;

      case 'openThread':
        openThread(el.dataset.id);
        break;

      case 'chatBack':
        ui.mobileChat = false;
        renderAll({ focus: false });
        break;

      default:
        break;
    }
  }

  function onDocumentClick(e) {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    if (target.matches('[data-backdrop]')) {
      closeModal();
      return;
    }

    if (ui.popover && !target.closest('.popover') && !target.closest('[data-popover]')) {
      ui.popover = null;
      renderChromeOnly();
    }

    const actionEl = target.closest('[data-action]');
    if (actionEl) {
      handleAction(actionEl);
      return;
    }

    const navEl = target.closest('[data-nav]');
    if (navEl) {
      navigate(navEl.dataset.nav);
      return;
    }

    const detailEl = target.closest('[data-detail]');
    if (detailEl && detailEl.dataset.detail) {
      openDetail(detailEl.dataset.detail);
    }
  }

  function onDocumentSubmit(e) {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id === 'globalSearch') {
      e.preventDefault();
      const q = (ui.globalQuery || '').trim();
      if (q) {
        ui.board.q = q;
        ui.board.type = 'all';
        ui.board.category = 'all';
        ui.board.savedOnly = false;
        ui.globalQuery = '';
      }
      navigate('exchange');
      return;
    }
    if (form.id === 'postForm') { submitPost(e); return; }
    if (form.id === 'chatForm') { submitChat(e); return; }
  }

  function clearFieldError(el) {
    if (!(el instanceof Element)) return;
    const field = el.closest('.field.has-error');
    if (!field) return;
    field.classList.remove('has-error');
    const form = field.closest('#postForm');
    if (form && !form.querySelector('.field.has-error')) {
      const box = document.getElementById('postFormError');
      if (box) box.hidden = true;
    }
  }

  function onDocumentInput(e) {
    const t = e.target;
    if (!t) return;
    clearFieldError(t);
    if (t.id === 'boardSearch') {
      ui.board.q = t.value;
      renderViewOnly({ anim: false });
    } else if (t.id === 'globalSearchInput') {
      ui.globalQuery = t.value;
    } else if (t.id === 'chatInput') {
      ui.chatDraft = t.value;
      const send = document.getElementById('chatSend');
      if (send) send.disabled = !t.value.trim();
    } else if (t.id === 'postTitle') {
      const c = document.getElementById('titleCount');
      if (c) c.textContent = String(t.value.length);
    } else if (t.id === 'postDesc') {
      const c = document.getElementById('descCount');
      if (c) c.textContent = String(t.value.length);
    }
  }

  function onDocumentChange(e) {
    const t = e.target;
    clearFieldError(t);
    if (t && t.id === 'boardSort') {
      ui.board.sort = t.value;
      renderViewOnly();
    }
  }

  function isTypingTarget(t) {
    if (!(t instanceof Element)) return false;
    const tag = t.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  }

  function trapFocus(e) {
    const focusables = Array.from(els.modalRoot.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focusables.length) { e.preventDefault(); return; }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !els.modalRoot.contains(active)) { e.preventDefault(); last.focus(); }
    } else if (active === last || !els.modalRoot.contains(active)) {
      e.preventDefault(); first.focus();
    }
  }

  function onDocumentKeydown(e) {
    if (ui.modal) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') { trapFocus(e); return; }
      return;
    }

    if (e.key === 'Escape' && ui.popover) {
      const which = ui.popover;
      ui.popover = null;
      renderChromeOnly();
      const btn = document.getElementById(which === 'notifications' ? 'notifBtn' : 'profileBtn');
      if (btn) btn.focus();
      return;
    }

    if (e.key === '/' && !isTypingTarget(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const input = document.getElementById('globalSearchInput');
      if (input && input.offsetParent !== null) {
        e.preventDefault();
        if (ui.popover) { ui.popover = null; renderChromeOnly(true); }
        const liveInput = document.getElementById('globalSearchInput');
        if (liveInput) { liveInput.focus(); liveInput.select(); }
      } else if (ui.view !== 'exchange') {
        e.preventDefault();
        navigate('exchange');
        const boardSearch = document.getElementById('boardSearch');
        if (boardSearch) boardSearch.focus();
      }
      return;
    }

    if ((e.key === 'Enter' || e.key === ' ') && !isTypingTarget(e.target)) {
      const detailEl = e.target instanceof Element ? e.target.closest('[data-detail][role="button"]') : null;
      if (detailEl && e.target === detailEl) {
        e.preventDefault();
        openDetail(detailEl.dataset.detail);
      }
    }
  }

  function onHashChange() {
    const v = parseHash();
    if (v === ui.view) return;
    closeModal();
    ui.view = v;
    ui.popover = null;
    if (v === 'messages') {
      ui.mobileChat = false;
      ensureActiveThread();
      if (isDesktopMessages() && ui.activeThreadId) markThreadRead(ui.activeThreadId);
    }
    if (v !== 'exchange') ui.newListingId = null;
    if (v !== 'plans') ui.newPlanId = null;
    renderAll({ scrollTop: true, focusTitle: true });
  }

  /* ------------------------------------------------------------------ *
   *  Init
   * ------------------------------------------------------------------ */

  function init() {
    els = {
      sidebar: document.getElementById('sidebar'),
      topbar: document.getElementById('topbar'),
      mobileNav: document.getElementById('mobileNav'),
      view: document.getElementById('view'),
      modalRoot: document.getElementById('modalRoot'),
      toastRoot: document.getElementById('toastRoot')
    };

    state = loadState();
    ui.view = parseHash();
    ensureActiveThread();
    if (ui.view === 'messages' && isDesktopMessages() && ui.activeThreadId) markThreadRead(ui.activeThreadId);

    document.addEventListener('click', onDocumentClick);
    document.addEventListener('submit', onDocumentSubmit);
    document.addEventListener('input', onDocumentInput);
    document.addEventListener('change', onDocumentChange);
    document.addEventListener('keydown', onDocumentKeydown);
    window.addEventListener('hashchange', onHashChange);

    renderAll({ scrollTop: false });
    persist();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
