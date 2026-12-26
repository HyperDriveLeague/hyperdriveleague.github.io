/* Publicly readable preference; only the existing administrator role can update it. */
(() => {
  const root = document.documentElement;
  const key = 'hyperdrive.site-theme.v1';
  const base = 'https://knyxattsjimsjefydcad.supabase.co';
  const apiKey = 'sb_publishable_hLAzZZF6kki1xZ0Kyx6lfA_97kzSAmf';
  const valid = value => value === 'vice' || value === 'principal';
  const setTheme = value => {
    if (!valid(value)) return;
    root.dataset.hdTheme = value;
    try { localStorage.setItem(key,value); } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = value === 'vice' ? '#190f20' : meta.dataset.hdOriginal || '#08090b';
    document.dispatchEvent(new CustomEvent('hd-theme-change',{detail:value}));
  };
  let initial = 'vice';
  try { const saved = localStorage.getItem(key); if(valid(saved)) initial=saved; } catch {}
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.dataset.hdOriginal = meta.content;
  setTheme(initial);
  const remote = fetch(base+'/rest/v1/site_appearance?select=theme&id=eq.1',{headers:{apikey:apiKey},cache:'no-store'})
    .then(r=>{if(!r.ok)throw Error('theme');return r.json();})
    .then(rows=>{if(valid(rows?.[0]?.theme))setTheme(rows[0].theme);})
    .catch(()=>{});
  const races = [
    ['Australia','2027-01-13','2027-01-14','13–14 ENE'],
    ['Baréin','2027-01-20','2027-01-21','20–21 ENE'],
    ['Jeddah','2027-01-27','2027-01-28','27–28 ENE'],
    ['Miami','2027-02-03','2027-02-04','3–4 FEB'],
    ['Austria','2027-02-10','2027-02-11','10–11 FEB'],
    ['Bélgica','2027-02-17','2027-02-18','17–18 FEB'],
    ['Catar','2027-02-24','2027-02-25','24–25 FEB']
  ];
  const sessions = races.flatMap((r,i)=>[[r,i,'Academy',new Date(r[1]+'T22:00:00+01:00')],[r,i,'HyperDrive',new Date(r[2]+'T22:00:00+01:00')]]);
  function renderRace(){
    const next = sessions.find(s=>s[3].getTime()>Date.now());
    for(const panel of document.querySelectorAll('[data-hd-next]')){
      if(!next){panel.querySelector('[data-hd-race]').textContent='Temporada finalizada';panel.querySelector('[data-hd-info]').textContent='Consulta el calendario completo';panel.querySelector('.hd-race-clock').hidden=true;continue;}
      panel.querySelector('.hd-race-clock').hidden=false;
      panel.querySelector('[data-hd-race]').textContent=next[0][0];
      panel.querySelector('[data-hd-info]').textContent=next[0][3]+' · '+next[2]+' · 22:00';
      const seconds=Math.max(0,Math.floor((next[3].getTime()-Date.now())/1000));
      const vals=[Math.floor(seconds/86400),Math.floor(seconds%86400/3600),Math.floor(seconds%3600/60),seconds%60];
      panel.querySelectorAll('.hd-race-clock strong').forEach((el,i)=>el.textContent=String(vals[i]).padStart(2,'0'));
    }
    const items=document.querySelectorAll('.hd-calendar-strip a');
    items.forEach((a,i)=>a.classList.toggle('is-next',!!next&&i===next[1]));
  }
  document.addEventListener('DOMContentLoaded',()=>{
    for(const strip of document.querySelectorAll('[data-hd-calendar]')){
      races.forEach((r,i)=>{
        const a=document.createElement('a');a.href='/calendario-t9.html';a.innerHTML='<span>R'+(i+1)+'</span><strong>'+r[0]+'</strong><small>'+r[3]+'</small>';strip.append(a);
      });
    }
    renderRace(); if(document.querySelector('[data-hd-next]'))setInterval(renderRace,1000);
    const sidebar=document.querySelector('.hd-role-sidebar');
    if(sidebar){
      const cards=[...document.querySelectorAll('#accessGrid [data-role-card]')];
      const buttons=cards.map(card=>{const b=document.createElement('button');b.type='button';b.textContent=card.querySelector('h3')?.textContent||'Módulo';b.hidden=true;b.addEventListener('click',()=>{if(card.classList.contains('has-access'))card.click();});sidebar.append(b);return b;});
      const sync=()=>cards.forEach((card,i)=>buttons[i].hidden=!card.classList.contains('has-access'));
      const observer=new MutationObserver(sync);cards.forEach(c=>observer.observe(c,{attributes:true,attributeFilter:['class']}));sync();
    }
    const form=document.querySelector('#hdThemeForm');
    if(form){
      const selector=form.querySelector('select'), btn=form.querySelector('button'), status=form.querySelector('[role=status]');
      const refresh=()=>selector.value=root.dataset.hdTheme;
      remote.then(refresh);refresh();
      form.addEventListener('submit',async e=>{
        e.preventDefault();const choice=selector.value;if(!valid(choice))return;
        btn.disabled=true;status.textContent='Guardando…';
        try{
          const client=window.supabase.createClient(window.HYPERDRIVE_CONFIG.supabaseUrl,window.HYPERDRIVE_CONFIG.supabasePublishableKey);
          const {data:{session}}=await client.auth.getSession();if(!session)throw Error('Sesión no disponible');
          const {data,error}=await client.from('site_appearance').update({theme:choice}).eq('id',1).select('theme').single();
          if(error||data?.theme!==choice)throw Error('No se pudo guardar. Comprueba tus permisos.');
          setTheme(data.theme);status.textContent='Tema global actualizado.';
        }catch(e){status.textContent=e.message||'No se pudo guardar.';refresh();}finally{btn.disabled=false;}
      });
    }
  });
  window.addEventListener('storage',e=>{if(e.key===key&&valid(e.newValue))setTheme(e.newValue);});
})();
