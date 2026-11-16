/* CMR CSE AI & ML — static inspection build
   No login, no database, no backend dependency.
   Public pages use the approved CMR faculty data in data.js.
*/
(function(){
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>\"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[m]));
  const initials = name => String(name || '')
    .replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i,'')
    .split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();

  function safeUrl(url){
    try{
      const u = new URL(url, location.href);
      return ['http:','https:','file:'].includes(u.protocol) ? u.href : '#';
    }catch{return '#';}
  }

  function imageOrInitials(src, name, cls='initials'){
    const fallback = `<div class="${cls}" hidden>${esc(initials(name))}</div>`;
    if(!src) return `<div class="${cls}">${esc(initials(name))}</div>`;
    return `<img src="${esc(src)}" alt="${esc(name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.hidden=false"><div class="${cls}" hidden>${esc(initials(name))}</div>`;
  }

  const faculty = Array.isArray(window.FACULTY) ? window.FACULTY : [];
  const leadership = Array.isArray(window.LEADERSHIP) ? window.LEADERSHIP : [];

  function setupNav(){
    $$('.menu-btn').forEach(btn=>btn.addEventListener('click',()=>btn.closest('.site-header')?.classList.toggle('open')));
    $$('.mobile-nav a').forEach(a=>a.addEventListener('click',()=>a.closest('.site-header')?.classList.remove('open')));
  }
  setupNav();

  function facultyById(id){ return faculty.find(f=>String(f.id)===String(id)); }
  function leaderById(id){ return leadership.find(l=>String(l.id)===String(id)); }

  function renderFacultyCard(f, indexOverride){
    const idx = indexOverride ?? (faculty.findIndex(x=>x.id===f.id)+1);
    return `<a class="faculty-card" href="profile.html?id=${encodeURIComponent(f.id)}" aria-label="Open profile of ${esc(f.name)}">
      <div class="faculty-photo">
        <span class="card-badge">${esc(f.designation || 'Faculty')}</span>
        <span class="card-index">${String(idx).padStart(2,'0')}</span>
        ${imageOrInitials(f.image, f.name)}
      </div>
      <div class="faculty-body">
        <span class="faculty-tag">${esc(f.subject || 'CSE AI & ML')}</span>
        <h3>${esc(f.name)}</h3>
        <div class="faculty-designation">${esc(f.designation || 'Faculty')}</div>
        <div class="faculty-subject">${esc(f.qualification || 'Department Faculty')}</div>
        <div class="faculty-link"><span>View faculty profile</span><span class="card-arrow">↗</span></div>
      </div>
    </a>`;
  }

  function renderLeadershipCard(p){
    return `<a class="leader-card" href="profile.html?id=${encodeURIComponent(p.id)}" aria-label="Open ${esc(p.name)} profile">
      <div class="leader-photo">${imageOrInitials(p.image,p.name)}</div>
      <div class="leader-body">
        <span class="leader-role">${esc(p.role)}</span>
        <h3>${esc(p.name)}</h3>
        <div class="leader-meta">${esc(p.qualification)}</div>
        <p class="leader-bio">${esc(p.bio)}</p>
        <span class="leader-cta"><span>Open profile</span><span>↗</span></span>
      </div>
    </a>`;
  }

  function renderHome(){
    if(!$('#leadershipGrid')) return;
    const count = faculty.length;
    if($('#facultyCount')) $('#facultyCount').textContent = count;
    if($('#facultyCountHero')) $('#facultyCountHero').textContent = count;
    $('#leadershipGrid').innerHTML = leadership.map(renderLeadershipCard).join('');
    if($('#facultyPreviewGrid')) $('#facultyPreviewGrid').innerHTML = faculty.slice(0,8).map(renderFacultyCard).join('');
  }

  function renderFacultyDirectory(){
    if(!$('#facultyGrid')) return;
    const designationFilter = $('#designationFilter');
    const subjectFilter = $('#subjectFilter');
    const designations = [...new Set(faculty.map(f=>f.designation).filter(Boolean))];
    const subjects = [...new Set(faculty.map(f=>f.subject).filter(Boolean))];
    designations.forEach(d=>{
      const o=document.createElement('option');o.value=d;o.textContent=d;designationFilter?.appendChild(o);
    });
    subjects.forEach(s=>{
      const o=document.createElement('option');o.value=s;o.textContent=s;subjectFilter?.appendChild(o);
    });

    const filter = ()=>{
      const q = ($('#facultySearch')?.value || '').trim().toLowerCase();
      const d = designationFilter?.value || 'all';
      const s = subjectFilter?.value || 'all';
      const filtered = faculty.filter(f=>{
        const hay=[f.name,f.designation,f.subject,f.specialization,f.qualification,f.jntuId].join(' ').toLowerCase();
        return (!q || hay.includes(q)) && (d==='all'||f.designation===d) && (s==='all'||f.subject===s);
      });
      $('#facultyGrid').innerHTML = filtered.map(f=>renderFacultyCard(f, faculty.findIndex(x=>x.id===f.id)+1)).join('');
      if($('#emptyFaculty')) $('#emptyFaculty').hidden = filtered.length !== 0;
      if($('#allFacultyCount')) $('#allFacultyCount').textContent = filtered.length;
    };
    $('#facultySearch')?.addEventListener('input',filter);
    designationFilter?.addEventListener('change',filter);
    subjectFilter?.addEventListener('change',filter);
    filter();
  }

  function resourceCard(r){
    const type = String(r.type || 'resource').toLowerCase();
    const isVideo = type==='video';
    const url = safeUrl(r.url || r.resource_url || '#');
    return `<article class="resource-card">
      <span class="resource-type">${isVideo?'VIDEO':esc(type.toUpperCase())}</span>
      <h3>${esc(r.title || 'Learning resource')}</h3>
      <p>${esc(r.unit || 'Department resource')}${r.status==='demo'?' • Preview':''}</p>
      <a href="${url}" target="_blank" rel="noopener noreferrer">${isVideo?'Watch / Open':'View / Open'} →</a>
    </article>`;
  }

  function emptyResource(type, title){
    const icon = type==='video' ? '▶' : '▤';
    return `<div class="empty-state profile-empty">
      <div class="empty-icon">${icon}</div>
      <h3>${esc(title)}</h3>
      <p>Academic resources published by the department will appear here.</p>
    </div>`;
  }

  function renderProfile(){
    if(!$('#profileHero')) return;
    const id = new URLSearchParams(location.search).get('id');
    const leader = leaderById(id);
    const profile = leader || facultyById(id);

    if(!profile){
      $('#profileHero').innerHTML=`<div class="profile-not-found"><span class="kicker">PROFILE NOT FOUND</span><h1>We couldn't find that profile.</h1><p>Return to the faculty directory and choose a profile.</p><a class="btn btn-primary" href="faculty.html">Back to Faculty →</a></div>`;
      $('#profileContent').innerHTML='';
      $$('.profile-tabs').forEach(el=>el.hidden=true);
      return;
    }

    const isLeader = Boolean(leader);
    const localResources = (!isLeader && Array.isArray(profile.resources)) ? profile.resources.filter(r=>r.status!=='demo') : [];
    const videos = localResources.filter(r=>r.type==='video');
    const notes = localResources.filter(r=>['note','ppt','assignment'].includes(r.type));

    $('#videoCountBadge').textContent = videos.length;
    $('#noteCountBadge').textContent = notes.length;
    $('#profileHero').innerHTML=`
      <div class="profile-image">${imageOrInitials(profile.image||'',profile.name)}</div>
      <div>
        <span class="kicker">${esc(isLeader?profile.role:profile.designation)}</span>
        <h1>${esc(profile.name)}</h1>
        <div class="profile-meta">
          ${profile.qualification?`<span class="meta-pill">${esc(profile.qualification)}</span>`:''}
          ${(!isLeader&&profile.jntuId&&profile.jntuId!=='—')?`<span class="meta-pill">JNTU-ID ${esc(profile.jntuId)}</span>`:''}
          ${(!isLeader&&profile.subject)?`<span class="meta-pill">${esc(profile.subject)}</span>`:''}
        </div>
        <p class="profile-summary">${esc(profile.bio)}</p>
      </div>`;

    const about = ()=>`<div class="profile-pane"><h2>About ${isLeader?'leadership':'faculty'}</h2><p>${esc(profile.bio)}</p>${isLeader?'<p>This leadership profile is informational only. Academic learning materials are not attached to Principal, Dean or HOD profiles.</p>':'<p>This faculty profile is the learning shelf for class recordings, e-notes and other academic material.</p>'}</div>`;
    const pane = (type,list,title)=>`<div class="profile-pane"><h2>${esc(title)}</h2><p>${list.length?'Resources available for this faculty member.':'This section is ready for department learning resources.'}</p><div class="resource-list">${list.length?list.map(resourceCard).join(''):emptyResource(type,list.length?'':'No resources published yet')}</div></div>`;

    $('#profileContent').innerHTML = about();
    $$('.profile-tabs .tab').forEach(tab=>tab.addEventListener('click',()=>{
      $$('.profile-tabs .tab').forEach(t=>t.classList.remove('active'));tab.classList.add('active');
      const key=tab.dataset.tab;
      $('#profileContent').innerHTML = key==='about' ? about() : key==='recordings' ? pane('video', isLeader?[]:videos,'Class Recordings') : pane('note',isLeader?[]:notes,'E-Notes & Study Material');
    }));
  }

  renderHome();
  renderFacultyDirectory();
  renderProfile();
})();
