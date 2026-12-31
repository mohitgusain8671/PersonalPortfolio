/* Admin editor: reads/writes the JSON data files through the server API. */
(function () {
  'use strict';

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (html != null) n.innerHTML = html;
    return n;
  }
  function val(id) { var n = document.getElementById(id); return n ? n.value : ''; }

  /* ---------- schemas ---------- */
  var LIST_SCHEMAS = {
    education: [
      { key: 'active', label: 'Show this entry on the site', type: 'check' },
      { key: 'period', label: 'Period', type: 'text', ph: 'e.g. 2020 — 2024' },
      { key: 'title', label: 'Title', type: 'text', ph: 'B.Tech, Computer Science' },
      { key: 'org', label: 'Institution', type: 'text' },
      { key: 'description', label: 'Description', type: 'area' },
      { key: 'highlights', label: 'Highlights (one per line)', type: 'lines' }
    ],
    experience: [
      { key: 'active', label: 'Show this entry on the site', type: 'check' },
      { key: 'period', label: 'Period', type: 'text', ph: 'e.g. 2023 — Present' },
      { key: 'role', label: 'Role', type: 'text' },
      { key: 'company', label: 'Company', type: 'text' },
      { key: 'description', label: 'Summary', type: 'area' },
      { key: 'points', label: 'Key points (one per line)', type: 'lines' },
      { key: 'tags', label: 'Tags (comma separated)', type: 'csv' }
    ],
    projects: [
      { key: 'active', label: 'Show this entry on the site', type: 'check' },
      { key: 'title', label: 'Project name', type: 'text' },
      { key: 'image', label: 'Cover image URL (Google Drive or direct link)', type: 'text', ph: 'https://drive.google.com/file/d/…/view' },
      { key: 'description', label: 'Short description (shown on card)', type: 'area' },
      { key: 'longDescription', label: 'Full description (shown in modal)', type: 'area' },
      { key: 'images', label: 'Extra images (shown in modal slideshow)', type: 'urls', ph: 'https://…' },
      { key: 'tech', label: 'Tech (comma separated)', type: 'csv' },
      { key: 'link', label: 'Live link', type: 'text', ph: 'https://…' },
      { key: 'repo', label: 'Repository link', type: 'text', ph: 'https://github.com/…' }
    ]
  };

  var SKILLS_SCHEMAS = {
    domains: [
      { key: 'active', label: 'Show on site', type: 'check' },
      { key: 'short', label: 'Orbit node label (short)', type: 'text', ph: 'e.g. AI & GenAI' },
      { key: 'title', label: 'Full domain title', type: 'text', ph: 'e.g. AI & GenAI Engineering' },
      { key: 'description', label: 'Description', type: 'area' },
      { key: 'skills', label: 'Skills (comma separated)', type: 'csv', ph: 'Python, FastAPI, Django' },
      { key: 'usedIn', label: 'Applied in (optional)', type: 'text', ph: 'HashedIn · WanderSphere' }
    ],
    certifications: [
      { key: 'active', label: 'Show on site', type: 'check' },
      { key: 'code', label: 'Badge code', type: 'text', ph: 'e.g. CERT-01' },
      { key: 'issuer', label: 'Issuer', type: 'text', ph: 'e.g. Google Cloud Partner' },
      { key: 'title', label: 'Certification title', type: 'text' },
      { key: 'description', label: 'Description', type: 'area' },
      { key: 'topics', label: 'Topics (comma separated)', type: 'csv', ph: 'GraphQL, Schemas, Resolvers' },
      { key: 'url', label: 'Credential URL (optional — Credly, Google, etc.)', type: 'text', ph: 'https://www.credly.com/...' }
    ],
    achievements: [
      { key: 'active', label: 'Show on site', type: 'check' },
      { key: 'value', label: 'Highlight value', type: 'text', ph: 'e.g. 500+, 1400+, 4' },
      { key: 'label', label: 'Title', type: 'text', ph: 'e.g. DSA Problems Solved' },
      { key: 'detail', label: 'Subtitle / platforms', type: 'text', ph: 'LeetCode · GFG · Code360' }
    ]
  };

  var store = {
    profile: {},
    education: [],
    experience: [],
    projects: [],
    skills: { domains: [], certifications: [], achievements: [] },
    contact: []
  };

  /* ---------- API ---------- */
  function api(path, opts) { return fetch(path, opts || {}).then(function (r) { return r.json(); }); }
  function save(name, data) {
    return api('/api/data/' + name, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (res) {
      if (!res.ok) throw new Error(res.error || 'Save failed');
      return res;
    });
  }
  function loadAll() {
    return Promise.all(['profile', 'education', 'experience', 'projects', 'skills', 'contact'].map(function (n) {
      return api('/api/data/' + n).then(function (d) {
        if (n === 'profile') {
          store[n] = (d && typeof d === 'object' && !Array.isArray(d)) ? d : {};
        } else if (n === 'skills') {
          var obj = (d && typeof d === 'object' && !Array.isArray(d)) ? d : {};
          store.skills = {
            domains: Array.isArray(obj.domains) ? obj.domains : [],
            certifications: Array.isArray(obj.certifications) ? obj.certifications : [],
            achievements: Array.isArray(obj.achievements) ? obj.achievements : []
          };
        } else {
          store[n] = Array.isArray(d) ? d : [];
        }
      }, function () {
        if (n === 'profile') store[n] = {};
        else if (n === 'skills') store.skills = { domains: [], certifications: [], achievements: [] };
        else store[n] = [];
      });
    }));
  }

  function flash(msg, bad) {
    var hint = $('#saveHint');
    if (!hint) return;
    hint.textContent = msg;
    hint.style.color = bad ? '#ff9090' : '#2F6BFF';
    window.setTimeout(function () {
      hint.textContent = 'Edits are kept on this page until you press Save — then they are written straight into the JSON files.';
      hint.style.color = '';
    }, 3200);
  }

  /* ---------- field builders ---------- */
  function fieldInput(schema, value, id) {
    var box = el('div', { class: schema.type === 'check' ? 'field check' : 'field' });
    box.appendChild(el('label', { for: id }, schema.label));
    if (schema.type === 'check') {
      var cb = el('input', { id: id, type: 'checkbox' });
      cb.checked = value !== false;
      box.appendChild(cb);
    } else if (schema.type === 'urls') {
      var listWrap = el('div', { id: id, class: 'repeat-list' });
      var urls = Array.isArray(value) ? value : [];

      function addUrlRow(u, shouldFocus) {
        var row = el('div', { class: 'repeat-row' });
        var inp = el('input', { type: 'text', value: u == null ? '' : String(u), placeholder: schema.ph || 'https://…' });
        var rm = el('button', { class: 'icon-btn danger', type: 'button' }, 'Remove');
        rm.addEventListener('click', function () { row.remove(); });
        row.appendChild(inp);
        row.appendChild(rm);
        listWrap.appendChild(row);
        if (shouldFocus) inp.focus();
      }

      urls.forEach(function (u) { addUrlRow(u, false); });

      var addBtn = el('button', { class: 'icon-btn', type: 'button', style: 'justify-self:start;margin-top:0.2rem;' }, '+ Add image');
      addBtn.addEventListener('click', function () { addUrlRow('', true); });

      box.appendChild(listWrap);
      box.appendChild(addBtn);
    } else if (schema.type === 'area') {
      box.appendChild(el('textarea', { id: id, placeholder: schema.ph || '' }, value || ''));
    } else {
      box.appendChild(el('input', {
        id: id, type: 'text', value: value == null ? '' : String(value), placeholder: schema.ph || ''
      }));
    }
    return box;
  }
  function readField(schema, id) {
    var node = document.getElementById(id);
    if (schema.type === 'check') return !!(node && node.checked);
    if (schema.type === 'urls') {
      if (!node) return [];
      return $all('input[type="text"]', node).map(function (inp) { return inp.value.trim(); }).filter(Boolean);
    }
    var raw = node ? node.value : '';
    if (schema.type === 'lines') {
      return raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    }
    if (schema.type === 'csv') {
      return raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    }
    return raw;
  }

  /* ---------- list editor ---------- */
  function renderList(name) {
    var panel = $('#panel-' + name);
    panel.innerHTML = '';
    panel.appendChild(el('p', { class: 'admin-hint' },
      'Each card below is one ' + name + ' entry. Add, reorder or remove, then Save.'));

    var listWrap = el('div');
    panel.appendChild(listWrap);

    var schema = LIST_SCHEMAS[name];

    /* pull current input values back into the store before any structural change */
    function collect() {
      $all('.entry-card[data-idx]', panel).forEach(function (card) {
        var idx = parseInt(card.getAttribute('data-idx'), 10);
        var item = store[name][idx];
        if (!item) return;
        schema.forEach(function (sch, si) {
          item[sch.key] = readField(sch, 'f_' + name + '_' + idx + '_' + si);
        });
      });
    }

    function itemCard(item, idx) {
      var card = el('div', { class: 'entry-card', 'data-idx': String(idx) });
      var top = el('div', { class: 'entry-top' });
      top.appendChild(el('h3', {}, (idx + 1) + '. ' + (item.title || item.role || 'New entry')));
      var btns = el('div', { class: 'icon-btns' });
      if (idx > 0) {
        var up = el('button', { class: 'icon-btn', type: 'button' }, '↑ Move up');
        up.addEventListener('click', function () {
          collect();
          store[name].splice(idx - 1, 0, store[name].splice(idx, 1)[0]);
          renderList(name);
        });
        btns.appendChild(up);
      }
      if (idx < store[name].length - 1) {
        var down = el('button', { class: 'icon-btn', type: 'button' }, '↓ Move down');
        down.addEventListener('click', function () {
          collect();
          var tmp = store[name][idx];
          store[name][idx] = store[name][idx + 1];
          store[name][idx + 1] = tmp;
          renderList(name);
        });
        btns.appendChild(down);
      }
      var del = el('button', { class: 'icon-btn danger', type: 'button' }, 'Delete');
      del.addEventListener('click', function () {
        if (window.confirm('Delete this entry?')) { store[name].splice(idx, 1); renderList(name); }
      });
      btns.appendChild(del);
      top.appendChild(btns);
      card.appendChild(top);

      schema.forEach(function (sch, si) {
        var v = item[sch.key];
        if (sch.type === 'lines') v = (Array.isArray(v) ? v : []).join('\n');
        if (sch.type === 'csv') v = (Array.isArray(v) ? v : []).join(', ');
        card.appendChild(fieldInput(sch, v, 'f_' + name + '_' + idx + '_' + si));
      });
      return card;
    }

    store[name].forEach(function (item, idx) { listWrap.appendChild(itemCard(item, idx)); });

    var addBtn = el('button', { class: 'btn btn-ghost', type: 'button' }, '+ Add ' + name.slice(0, -1) + ' entry');
    addBtn.addEventListener('click', function () {
      collect();
      var blank = { id: name[0] + '-' + Date.now().toString(36) };
      schema.forEach(function (s) {
        blank[s.key] = s.type === 'check' ? true
          : (s.type === 'lines' || s.type === 'csv' || s.type === 'urls' ? [] : '');
      });
      store[name].push(blank);
      renderList(name);
    });
    panel.appendChild(addBtn);

    var saveBtn = el('button', { class: 'btn btn-primary', type: 'button' }, 'Save ' + name);
    saveBtn.style.margin = '0 0 0 1rem';
    saveBtn.addEventListener('click', function () {
      var data = store[name].map(function (item, idx) {
        var out = {};
        Object.keys(item).forEach(function (k) { out[k] = item[k]; });
        schema.forEach(function (sch, si) { out[sch.key] = readField(sch, 'f_' + name + '_' + idx + '_' + si); });
        if (!out.id) out.id = name[0] + '-' + Date.now().toString(36);
        return out;
      });
      save(name, data).then(function () {
        store[name] = data;
        flash('Saved — ' + name + '.json updated on disk.');
        renderList(name);
      }).catch(function (e) { flash(e.message, true); });
    });
    panel.appendChild(saveBtn);
  }

  /* ---------- profile editor ---------- */
  var PROFILE_FIELDS = [
    { key: 'name', label: 'Display name', type: 'text' },
    { key: 'tagline', label: 'Tagline', type: 'text' },
    { key: 'intro', label: 'Home intro', type: 'area' },
    { key: 'location', label: 'Location', type: 'text' },
    { key: 'email', label: 'Public email', type: 'text' },
    { key: 'portrait', label: 'Portrait image path', type: 'text' },
    { key: 'resume', label: 'Resume file path', type: 'text' }
  ];

  function renderProfile() {
    var panel = $('#panel-profile');
    panel.innerHTML = '';
    var card = el('div', { class: 'entry-card' });
    PROFILE_FIELDS.forEach(function (sch, i) {
      card.appendChild(fieldInput(sch, store.profile[sch.key], 'f_profile_' + i));
    });

    /* hero name parts */
    card.appendChild(el('h3', {}, 'Hero name'));
    var hp = store.profile.heroNameParts || { first: 'MOHIT', last: 'Gusain', dockLetters: ['M', 'G'] };
    card.appendChild(fieldInput({ key: 'first', label: 'First line (the M docks to the navbar)', type: 'text' }, hp.first, 'f_profile_first'));
    card.appendChild(fieldInput({ key: 'last', label: 'Second line (the G docks to the navbar)', type: 'text' }, hp.last, 'f_profile_last'));

    /* socials */
    card.appendChild(el('h3', {}, 'Social links'));
    var socialsWrap = el('div');
    socialsWrap.id = 'socialsEditor';
    card.appendChild(socialsWrap);

    panel.appendChild(card);

    function renderSocials() {
      socialsWrap.innerHTML = '';
      (store.profile.socials = store.profile.socials || []).forEach(function (s, idx) {
        var row = el('div', { class: 'entry-card' });
        row.appendChild(fieldInput({ key: 'id', label: 'Icon id (github / linkedin / instagram / gmail)', type: 'text' }, s.id, 'f_soc_' + idx + '_0'));
        row.appendChild(fieldInput({ key: 'label', label: 'Label', type: 'text' }, s.label, 'f_soc_' + idx + '_1'));
        row.appendChild(fieldInput({ key: 'url', label: 'URL', type: 'text' }, s.url, 'f_soc_' + idx + '_2'));
        var del = el('button', { class: 'icon-btn danger', type: 'button' }, 'Remove');
        del.addEventListener('click', function () { store.profile.socials.splice(idx, 1); renderSocials(); });
        row.appendChild(del);
        socialsWrap.appendChild(row);
      });
      var add = el('button', { class: 'btn btn-ghost', type: 'button' }, '+ Add social link');
      add.addEventListener('click', function () {
        store.profile.socials.push({ id: 'github', label: 'GitHub', url: 'https://' });
        renderSocials();
      });
      socialsWrap.appendChild(add);
    }
    renderSocials();

    var saveBtn = el('button', { class: 'btn btn-primary', type: 'button' }, 'Save profile');
    saveBtn.addEventListener('click', function () {
      var p = {};
      PROFILE_FIELDS.forEach(function (sch, i) { p[sch.key] = val('f_profile_' + i); });
      p.heroNameParts = {
        first: val('f_profile_first') || 'MOHIT',
        last: val('f_profile_last') || 'Gusain',
        dockLetters: [(val('f_profile_first') || 'M').charAt(0), (val('f_profile_last') || 'G').charAt(0)]
      };
      p.socials = store.profile.socials.map(function (s, idx) {
        return {
          id: val('f_soc_' + idx + '_0'),
          label: val('f_soc_' + idx + '_1'),
          url: val('f_soc_' + idx + '_2')
        };
      }).filter(function (s) { return s.id && s.url; });
      save('profile', p).then(function () {
        store.profile = p;
        flash('Saved — profile.json updated on disk.');
        renderProfile();
      }).catch(function (e) { flash(e.message, true); });
    });
    panel.appendChild(saveBtn);
  }

  /* ---------- skills, certifications & achievements editor ---------- */
  function renderSkillsAdmin() {
    var panel = $('#panel-skills');
    if (!panel) return;
    panel.innerHTML = '';
    panel.appendChild(el('p', { class: 'admin-hint' },
      'Manage Chapter 04 — skill domains (orbit), certifications (ledger with optional URL), and achievement pills. Click Save when done.'));

    var sections = [
      { key: 'domains', title: 'Skill Domains (Orbit)', singular: 'domain', prefix: 'dom', labelFn: function (it) { return it.short || it.title || 'New domain'; } },
      { key: 'certifications', title: 'Certifications (Ledger)', singular: 'certification', prefix: 'cert', labelFn: function (it) { return it.title || 'New certification'; } },
      { key: 'achievements', title: 'Additional Achievements (Bottom Pills)', singular: 'achievement', prefix: 'ach', labelFn: function (it) { return (it.value ? it.value + ' — ' : '') + (it.label || 'New achievement'); } }
    ];

    function collectAll() {
      sections.forEach(function (sec) {
        var schList = SKILLS_SCHEMAS[sec.key];
        $all('.entry-card[data-sk="' + sec.key + '"]', panel).forEach(function (card) {
          var idx = parseInt(card.getAttribute('data-idx'), 10);
          var item = store.skills[sec.key][idx];
          if (!item) return;
          schList.forEach(function (sch, si) {
            item[sch.key] = readField(sch, 'f_sk_' + sec.key + '_' + idx + '_' + si);
          });
        });
      });
    }

    sections.forEach(function (sec) {
      panel.appendChild(el('h3', { class: 'admin-sub-title' }, sec.title));
      var schList = SKILLS_SCHEMAS[sec.key];
      var list = store.skills[sec.key] || [];

      list.forEach(function (item, idx) {
        var card = el('div', { class: 'entry-card', 'data-sk': sec.key, 'data-idx': String(idx) });
        var top = el('div', { class: 'entry-top' });
        top.appendChild(el('h3', {}, (idx + 1) + '. ' + sec.labelFn(item)));
        var btns = el('div', { class: 'icon-btns' });
        if (idx > 0) {
          var up = el('button', { class: 'icon-btn', type: 'button' }, '↑ Move up');
          up.addEventListener('click', function () {
            collectAll();
            list.splice(idx - 1, 0, list.splice(idx, 1)[0]);
            renderSkillsAdmin();
          });
          btns.appendChild(up);
        }
        if (idx < list.length - 1) {
          var down = el('button', { class: 'icon-btn', type: 'button' }, '↓ Move down');
          down.addEventListener('click', function () {
            collectAll();
            var tmp = list[idx];
            list[idx] = list[idx + 1];
            list[idx + 1] = tmp;
            renderSkillsAdmin();
          });
          btns.appendChild(down);
        }
        var del = el('button', { class: 'icon-btn danger', type: 'button' }, 'Delete');
        del.addEventListener('click', function () {
          if (window.confirm('Delete this ' + sec.singular + '?')) {
            collectAll();
            list.splice(idx, 1);
            renderSkillsAdmin();
          }
        });
        btns.appendChild(del);
        top.appendChild(btns);
        card.appendChild(top);

        schList.forEach(function (sch, si) {
          var v = item[sch.key];
          if (sch.type === 'csv') v = (Array.isArray(v) ? v : []).join(', ');
          card.appendChild(fieldInput(sch, v, 'f_sk_' + sec.key + '_' + idx + '_' + si));
        });
        panel.appendChild(card);
      });

      var addBtn = el('button', { class: 'btn btn-ghost', type: 'button' }, '+ Add ' + sec.singular);
      addBtn.addEventListener('click', function () {
        collectAll();
        var blank = { id: sec.prefix + '-' + Date.now().toString(36) };
        schList.forEach(function (s) {
          blank[s.key] = s.type === 'check' ? true : (s.type === 'csv' ? [] : '');
        });
        store.skills[sec.key].push(blank);
        renderSkillsAdmin();
      });
      panel.appendChild(addBtn);
    });

    var actions = el('div', { class: 'admin-actions-row' });
    var saveBtn = el('button', { class: 'btn btn-primary', type: 'button' }, 'Save skills & certs');
    saveBtn.addEventListener('click', function () {
      collectAll();
      var payload = {
        domains: store.skills.domains,
        certifications: store.skills.certifications,
        achievements: store.skills.achievements
      };
      save('skills', payload).then(function () {
        store.skills = payload;
        flash('Saved — skills.json updated on disk.');
        renderSkillsAdmin();
      }).catch(function (e) { flash(e.message, true); });
    });
    actions.appendChild(saveBtn);
    panel.appendChild(actions);
  }

  /* ---------- inbox ---------- */
  function renderInbox() {
    var panel = $('#panel-contact');
    panel.innerHTML = '';
    panel.appendChild(el('p', { class: 'admin-hint' },
      'Messages submitted through the contact form. Deleting removes them from contact.json.'));

    var msgs = store.contact || [];
    if (!msgs.length) {
      panel.appendChild(el('p', { class: 'form-note' }, 'No messages yet.'));
      return;
    }
    msgs.forEach(function (m, idx) {
      var card = el('div', { class: 'entry-card msg-card' });
      var head = el('div', { class: 'msg-head' });
      head.appendChild(el('h3', {}, (m.name || 'Anonymous') + ' — ' + (m.email || '')));
      head.appendChild(el('span', { class: 'mono' }, new Date(m.at).toLocaleString()));
      card.appendChild(head);
      card.appendChild(el('p', { class: 'msg-body' }, m.message || ''));
      var del = el('button', { class: 'icon-btn danger', type: 'button' }, 'Delete message');
      del.addEventListener('click', function () {
        store.contact = store.contact.filter(function (x) { return x.id !== m.id; });
        save('contact', store.contact).then(function () { renderInbox(); flash('Message deleted.'); });
      });
      card.appendChild(del);
      panel.appendChild(card);
    });
  }

  /* ---------- tabs + session ---------- */
  function showTab(name) {
    $all('.admin-tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === name); });
    $all('.admin-panel').forEach(function (p) { p.classList.toggle('active', p.id === 'panel-' + name); });
  }

  function boot() {
    $all('.admin-tab').forEach(function (t) {
      t.addEventListener('click', function () { showTab(t.getAttribute('data-tab')); });
    });

    var loginForm = $('#loginForm');
    loginForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var st = $('#loginStatus');
      st.textContent = '';
      api('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: val('admUser'), password: val('admPass') })
      }).then(function (res) {
        if (!res.ok) { st.textContent = 'Invalid credentials.'; return; }
        /* contact data is auth-gated, so refetch everything once signed in */
        loadAll().then(function () {
          renderProfile();
          renderList('education');
          renderList('experience');
          renderList('projects');
          renderSkillsAdmin();
          renderInbox();
          enterAdmin();
        });
      }).catch(function () { st.textContent = 'Server error — is the Node server running?'; });
    });

    $('#logoutBtn').addEventListener('click', function () {
      api('/api/logout', { method: 'POST' }).then(function () { window.location.reload(); });
    });

    renderProfile();
    renderList('education');
    renderList('experience');
    renderList('projects');
    renderSkillsAdmin();
    renderInbox();
  }

  function enterAdmin() {
    $('#loginView').hidden = true;
    $('#adminView').hidden = false;
  }

  document.addEventListener('DOMContentLoaded', function () {
    api('/api/session').then(function (s) {
      return loadAll().then(function () {
        boot();
        if (s && s.authed) enterAdmin();
      });
    }).catch(function () {
      var st = $('#loginStatus');
      if (st) st.textContent = 'Could not reach the server — start it with: npm start';
    });
  });
})();
