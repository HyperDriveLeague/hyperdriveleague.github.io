(()=>{'use strict';const cfg=window.HYPERDRIVE_CONFIG,db=window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey);const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let teams=[],user,categories=[],nominees=[],drivers=[],roster=[],ballots=[],index=0,answers={},introSeen=false,isAdmin=false,isPilot=false,voterDriverId=null,voterTeamIds=new Set(),excludedDriverIds=new Set(),previewDriverId=null,previewIndex=0,previewAnswers={};const VOTING_DEADLINE=new Date('2026-12-17T18:00:00+01:00');const home=$('home'),manage=$('manage'),stats=$('stats'),preview=$('preview');const safeImg=u=>/^https:\/\//i.test(u||'')?u:'';function message(s){$('error').textContent=s||''}function tabs(t){if(!isAdmin&&t!=='home')t='home';if(!isPilot&&t==='home')t='manage';if(t==='preview'&&!isAdmin)t='home';document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));['home','manage','stats','preview'].forEach(k=>$(k).classList.toggle('hidden',k!==t));if(t==='stats'&&isAdmin)loadStats();if(t==='manage'&&isAdmin)renderManage();if(t==='preview'&&isAdmin)renderPreview();if(t==='home'&&isPilot)renderHome()}document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tabs(b.dataset.tab));function driver(id){return drivers.find(x=>x.id===id)||{nickname:'Piloto',avatar_url:''}}function team(id){let r=roster.find(x=>x.driver_id===id);return r?.teams?.name||'Sin escudería'}function portrait(d){const fallback='https://hyperdriveleague.github.io/images/drivers/'+String(d.nickname||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')+'.png',image=safeImg(d.avatar_url)||fallback;return '<img src="'+esc(image)+'" alt="" onerror="this.style.visibility=&quot;hidden&quot;">'}function videoCategory(c){const n=String(c?.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return n.includes('adelantamiento del ano')||n.includes('clip del ano')||n.includes('cachitada de la temporada')}function videoField(id,value=''){return '<label class="moment-field">Enlace del vídeo<input class="award-input" type="url" id="'+esc(id)+'" value="'+esc(value)+'" placeholder="URL de YouTube o enlace directo MP4"></label>'}function twitchEmbedUrl(u,autoplay,muted){
  const host=u.hostname.toLowerCase(),parts=u.pathname.split('/').filter(Boolean);
  let clip='';
  if(host==='clips.twitch.tv')clip=u.searchParams.get('clip')||(parts[0]==='embed'?'':parts.at(-1))||'';
  else if(['twitch.tv','www.twitch.tv','m.twitch.tv'].includes(host)){const i=parts.indexOf('clip');if(i>=0)clip=parts[i+1]||''}
  if(clip)return 'https://clips.twitch.tv/embed?clip='+encodeURIComponent(clip)+'&parent=hyperdriveleague.github.io&autoplay='+autoplay+'&muted='+muted;
  let video='';
  if(host==='player.twitch.tv')video=u.searchParams.get('video')||'';
  else if(['twitch.tv','www.twitch.tv','m.twitch.tv'].includes(host)){const i=parts.indexOf('videos');if(i>=0)video=parts[i+1]||''}
  if(video){const src='https://player.twitch.tv/?video=v'+encodeURIComponent(video.replace(/^v/i,''))+'&parent=hyperdriveleague.github.io&autoplay='+autoplay+'&muted='+muted;const time=u.searchParams.get('t');return src+(time?'&time='+encodeURIComponent(time):'')}
  return '';
}
function videoPlayer(url){try{const u=new URL(url);if(u.protocol!=='https:')return '';const twitch=/^(clips\.twitch\.tv|(?:www\.|m\.)?twitch\.tv|player\.twitch\.tv)$/i.test(u.hostname);let src=twitch?twitchEmbedUrl(u,false,false):'';let id='';if(!src&&/(^|\.)youtu\.be$/i.test(u.hostname))id=u.pathname.slice(1);else if(!src&&/(^|\.)youtube\.com$/i.test(u.hostname))id=u.searchParams.get('v')||u.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1]||'';if(src)return '<div style="width:min(100%,720px);aspect-ratio:16/9;min-height:300px;margin:18px auto;overflow:auto"><iframe style="width:100%;height:100%;min-width:400px;min-height:300px;border:0;border-radius:12px;background:#000" src="'+esc(src)+'" title="Vídeo nominado de Twitch" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>';if(id)return '<div style="width:min(100%,720px);aspect-ratio:16/9;margin:18px auto"><iframe style="width:100%;height:100%;border:0;border-radius:12px" src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'?autoplay=0&mute=0&playsinline=1" title="Vídeo nominado" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>';if(/\.(mp4|webm|ogg)(?:$|\?)/i.test(u.href))return '<video controls playsinline preload="metadata" style="display:block;width:min(100%,720px);max-height:55vh;margin:18px auto;border-radius:12px;background:#000"><source src="'+esc(u.href)+'"></video>';return '<p class="muted">Vídeo: <a href="'+esc(u.href)+'" target="_blank" rel="noopener">Abrir enlace</a></p>'}catch{return ''}}async function refresh(){const [c,n,d,r,b,t]=await Promise.all([db.from('awards_categories').select('*').eq('season_number',8).order('prize_m',{ascending:true}).order('id',{ascending:true}),db.from('awards_nominees').select('*'),db.from('drivers').select('id,nickname,avatar_url').order('nickname'),db.from('season_roster').select('driver_id,team_id,teams:team_id(name)').eq('season_number',8).eq('is_active',true),db.from('awards_ballots').select('ballot_id,user_id,votes,created_at,status,rejected_at,rejected_by').eq('season_number',8),db.from('teams').select('id,name').eq('is_active',true).order('name')]);teams=t.data;for(const x of [c,n,d,r,b,t])if(x.error)throw x.error;categories=c.data.filter(x=>x.name!=='Defensa del Año');nominees=n.data;drivers=d.data;roster=r.data;ballots=b.data}function already(){return ballots.some(b=>b.user_id===user.id&&b.status==='submitted')}function canVoteFor(n){if(n.driver_id)return !excludedDriverIds.has(n.driver_id);const key=n.option_key||'';if(key.startsWith('team:'))return !voterTeamIds.has(key.slice(5));if(key.startsWith('pair:'))return !key.slice(5).split(':').some(id=>excludedDriverIds.has(id));return true}function renderHome(){if(!isPilot){home.innerHTML='<div class="hero"><h2>VOTACIÓN RESERVADA A PILOTOS</h2><p class="muted">Accede desde el área privada con una cuenta de piloto.</p></div>';return}if(already()){home.innerHTML='<div class="hero"><h1>YA HAS VOTADO</h1><p class="muted">Gracias por votar. Tu votación ya está registrada.</p><a class="btn primary" href="index.html">Volver al área personal</a></div>';return}if(Date.now()>=VOTING_DEADLINE.getTime()){home.innerHTML='<div class="hero"><h1>VOTACIONES CERRADAS</h1><p class="muted">Las votaciones cerraron el 17 de diciembre a las 18:00 (hora peninsular española).</p><p class="muted">La gala de premios comienza el 17 de diciembre a las 22:00.</p><a class="btn primary" href="index.html">Volver al área personal</a></div>';return}if(!introSeen){home.innerHTML='<div class="hero"><div class="intro" id="intro"><div style="font-size:55px">🏆</div><h1>HYPERDRIVE AWARDS</h1><h2>TEMPORADA 8</h2></div><button id="start" class="btn primary hidden">VOTAR</button></div>';setTimeout(()=>{$('intro')?.classList.add('out');setTimeout(()=>{$('intro')?.remove();$('start')?.classList.remove('hidden')},800)},2100);$('start').onclick=()=>{introSeen=true;renderHome()};return}renderVote()}function candidate(n){
    if(n.option_key) return {id:n.option_key,nickname:n.option_label,detail:n.option_detail||'',avatar_url:n.option_image||'',video_url:n.video_url||''};
    const d=driver(n.driver_id),category=categories.find(x=>x.id===n.category_id);
    return {...d,id:n.driver_id,detail:[category?.name==='Caster del Año'?'':team(n.driver_id), n.option_detail].filter(Boolean).join(" · "),video_url:n.video_url||''};
}
function visual(d){
    if(d.avatar_url || !String(d.id).includes(':')) return portrait(d);
    return '<div class="award-symbol" aria-hidden="true">'+({race:'🏁',pair:'VS',caster:'🎙',clip:'▶'}[d.id.split(':')[0]]||'★')+'</div>';
}
function renderVote(){let c=categories[index],ns=nominees.filter(n=>n.category_id===c.id);home.innerHTML='<div class="panel"><div class="row"><span class="gold">PREMIO '+(index+1)+' / '+categories.length+'</span><span class="muted">'+c.prize_m+' M para la escudería</span></div><div class="progress"><span style="width:'+((index+1)/categories.length*100)+'%"></span></div><h2>'+esc(c.name)+'</h2><p class="muted">Selecciona un nominado. Cierre: 17 de diciembre a las 18:00 (hora peninsular española).</p><div class="candidates">'+(ns.length?ns.map(n=>{let d=candidate(n);const eligible=canVoteFor(n);return '<button class="candidate '+(eligible?'':'unavailable ')+(answers[c.id]===d.id?'selected':'')+'"'+(eligible?'':' disabled aria-disabled="true" style="opacity:.48;cursor:not-allowed" title="No puedes votar por tu equipo ni por sus pilotos"')+' data-pick="'+esc(d.id)+'">'+visual(d)+'<strong>'+esc(d.nickname)+'</strong><small>'+esc(kind(c)==='team'||c.name==='Caster del Año'?'':team(d.id))+'</small></button>'}).join(''):'<p class="muted">El administrador todavía no ha configurado nominados para este premio.</p>')+'</div><div class="actions"><button class="btn" id="prev" '+(!index?'disabled':'')+'>← Anterior</button><button class="btn primary" id="next" '+(!answers[c.id]?'disabled':'')+'>'+(index===categories.length-1?'Enviar votación':'Siguiente →')+'</button></div></div>';const selectedVideoNominee=ns.find(n=>candidate(n).id===answers[c.id]);if(videoCategory(c)&&selectedVideoNominee?.video_url){const preview=document.createElement('div');preview.className='panel';preview.innerHTML='<h3 class="gold">Vídeo de la nominación</h3>'+videoPlayer(selectedVideoNominee.video_url);home.querySelector('.candidates')?.after(preview)}home.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{answers[c.id]=b.dataset.pick;renderVote()});$('prev').onclick=()=>{index--;renderVote()};$('next').onclick=async()=>{if(!answers[c.id])return;if(index<categories.length-1){index++;renderVote();return}if(Date.now()>=VOTING_DEADLINE.getTime())return renderHome();if(Object.keys(answers).length!==categories.length)return message('Debes votar en todas las categorías.');if(!confirm('¿Enviar tu votación definitiva? No podrás modificarla.'))return;let votes=categories.map(c=>(answers[c.id].includes(':')?{category_id:c.id,option_key:answers[c.id]}:{category_id:c.id,driver_id:answers[c.id]}));let res=await db.from('awards_ballots').insert({user_id:user.id,season_number:8,votes});if(res.error){if(res.error.code==='23505'){await refresh();renderHome();return}message('No se pudo enviar la votación: '+res.error.message);return}await refresh();renderHome()}}const tracks=['Shanghái','Bakú','Imola','Silverstone','Madrid','Hungaroring','Singapur','Montreal','Suzuka','Interlagos','Las Vegas','Yas Marina'];
function raceOptions(){
    return ['Academy','HyperDrive'].flatMap(division=>tracks.map((track,i)=>{
        const name=division==='Academy' && i===7?'Silverstone invertido':track;
        return {key:'race:'+division.toLowerCase()+':'+(i+1),label:name,detail:division+' · Ronda '+(i+1)};
    }));
}
function kind(c){
    return ({'Escudería del Año':'team','Equipo Charca':'team','Carrera del Año':'race','Pareja del Año':'pair','Caster del Año':'caster','Clip del Año':'clip'})[c.name]||'driver';
}
function selectField(id,label,options){
    return '<select aria-label="'+esc(label)+'" id="'+id+'"><option value="">'+esc(label)+'</option>'+options.map(o=>'<option value="'+esc(o.key)+'">'+esc(o.label)+(o.detail?' · '+esc(o.detail):'')+'</option>').join('')+'</select>';
}
function optionsFor(type){
    if(type==='caster') return drivers.map(d=>({key:d.id,label:d.nickname}));
    if(type==='team') return teams.map(t=>({key:'team:'+t.id,label:t.name,detail:'Escudería',image:'https://hyperdriveleague.github.io/images/teams/'+t.name.toLowerCase().replace(/[^a-z0-9]/g,'')+'-logo.svg'}));
    if(type==='race') return raceOptions();
    return drivers.map(d=>({key:d.id,label:d.nickname,detail:team(d.id)}));
}
function momentField(id,value=''){
    return '<label class="moment-field">Momento o jugada (opcional)<textarea class="award-input" rows="2" maxlength="400" id="'+esc(id)+'" placeholder="Ej.: adelantamiento en la última vuelta de Suzuka">'+esc(value)+'</textarea></label>';
}
function fields(c,ns){
    const type=kind(c),id='add-'+c.id;
    if(type==='clip')return '<label class="moment-field">Título del clip<input class="award-input" id="'+id+'" maxlength="160" placeholder="Título del clip" aria-label="Título del clip"></label>'+videoField('video-'+c.id);
    if(type==='caster')return selectField(id,'Elegir caster',optionsFor(type));
    const options=optionsFor(type);
    if(type==='pair')return selectField(id,'Piloto A',options)+' <b>vs</b> '+selectField('other-'+c.id,'Piloto B',options);
    const allowed=options.filter(o=>!ns.some(n=>candidate(n).id===o.key));
    return selectField(id,({team:'Elegir escudería',race:'Elegir circuito y división',driver:'Elegir piloto'})[type],allowed)+(type==='driver'?momentField('moment-'+c.id):'')+(videoCategory(c)?videoField('video-'+c.id):'');
}
function nomination(c){
    const type=kind(c),value=$('add-'+c.id).value.trim();
    if(!value)throw Error('Completa la candidatura antes de añadirla.');
    if(type==='driver'||type==='caster')return {category_id:c.id,driver_id:value,option_detail:type==='driver'?($('moment-'+c.id).value.trim()||null):null,video_url:videoCategory(c)?($('video-'+c.id).value.trim()||null):null};
    let option;
    if(type==='pair'){
        const other=$('other-'+c.id).value;
        if(!other||other===value)throw Error('Selecciona dos pilotos distintos.');
        option={key:'pair:'+ [value,other].sort().join(':'),label:driver(value).nickname+' vs '+driver(other).nickname,detail:team(value)+' / '+team(other)};
    }else if(type==='clip'||type==='caster'){
        option={key:type+':'+value.normalize('NFKC').toLowerCase().replace(/\s+/g,' '),label:value,video_url:$('video-'+c.id)?.value.trim()||null};
    }else{
        option=optionsFor(type).find(o=>o.key===value);
    }
    return {category_id:c.id,option_key:option.key,option_label:option.label,option_detail:option.detail||null,option_image:option.image||null,video_url:option.video_url||null};
}
function renderManage(){
    manage.innerHTML='<h2>Configurar nominados</h2>'+categories.map(c=>{
        const ns=nominees.filter(n=>n.category_id===c.id);
        const rows=ns.map(n=>{
            const d=candidate(n);
            return '<div class="nominee">'+(c.name==='Caster del Año'?portrait(d):(safeImg(d.avatar_url)?'<img alt="" src="'+esc(d.avatar_url)+'">':''))+'<span>'+esc(d.nickname)+(d.detail?' · '+esc(d.detail):'')+'</span>'+(n.driver_id||videoCategory(c)?'<details><summary>Editar nominación</summary>'+(n.driver_id?momentField('edit-moment-'+n.nominee_id,n.option_detail||''):'')+(videoCategory(c)?videoField('edit-video-'+n.nominee_id,n.video_url||''):'')+'<button class="btn" data-save="'+esc(n.nominee_id)+'">Guardar</button></details>':'')+'<button class="btn" data-remove="'+esc(n.nominee_id)+'">Quitar</button></div>';
        }).join('');
        return '<section class="panel"><h3 class="gold">'+esc(c.name)+' · '+esc(c.prize_m)+' M</h3>'+rows+'<div class="row">'+fields(c,ns)+'<button class="btn" data-add="'+c.id+'">Añadir nominación</button></div></section>';
    }).join('');
    for(const button of manage.querySelectorAll('[data-add],[data-remove],[data-save]')){
        button.onclick=async()=>{
            message('');button.disabled=true;
            try{
                const table=db.from('awards_nominees');
                let result;
                if(button.dataset.save){
                    const id=button.dataset.save;
                    const nominee=nominees.find(n=>n.nominee_id===id),category=categories.find(c=>c.id===nominee?.category_id);result=await table.update({...(nominee?.driver_id?{option_detail:$('edit-moment-'+id).value.trim()||null}:{}),...(videoCategory(category)?{video_url:$('edit-video-'+id).value.trim()||null}:{})}).eq('nominee_id',id);
                }else if(button.dataset.add){
                    result=await table.insert(nomination(categories.find(c=>String(c.id)===button.dataset.add)));
                }else{
                    result=await table.delete().eq('nominee_id',button.dataset.remove);
                }
                if(result.error)throw Error(result.error.code==='23505'?'Esta candidatura ya está nominada.':result.error.message);
                await refresh();renderManage();
            }catch(e){message(e.message);button.disabled=false;}
        };
    }
}
async function loadStats(){
  const result=await db.from('awards_ballots').select('ballot_id,user_id,votes,created_at,status,rejected_at,rejected_by').eq('season_number',8);
  if(result.error)return message(result.error.message);
  ballots=result.data||[];
  const validBallots=ballots.filter(b=>b.status==='submitted');
  const ids=[...new Set(ballots.map(b=>b.user_id))];
  const profileResult=ids.length?await db.from('profiles').select('id,display_name,driver_id').in('id',ids):{data:[],error:null};
  if(profileResult.error)return message(profileResult.error.message);
  const profiles=new Map((profileResult.data||[]).map(p=>[p.id,p]));
  const ballotCards=[...ballots].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).map(b=>{
    const profile=profiles.get(b.user_id),pilotName=profile?.driver_id?driver(profile.driver_id).nickname:(profile?.display_name||'Usuario'),accountName=profile?.display_name||'';
    const submittedAt=new Date(b.created_at).toLocaleString('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'});
    const voteRows=categories.map(c=>{
      const vote=(b.votes||[]).find(v=>v.category_id===c.id);
      const choiceKey=vote?.option_key||vote?.driver_id;
      const n=nominees.find(x=>x.category_id===c.id&&(x.option_key||x.driver_id)===choiceKey);
      const d=n?candidate(n):null;
      return '<div class="ballot-vote"><strong>'+esc(c.name)+'</strong><span>'+esc(d?.nickname||(choiceKey||'Sin respuesta'))+(d?.detail?' · '+esc(d.detail):'')+'</span></div>';
    }).join('');
    const rejectedAt=b.rejected_at?new Date(b.rejected_at).toLocaleString('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'}):'';
    const status=b.status==='rejected'?'<span class="ballot-status rejected">Rechazada'+(rejectedAt?' · '+esc(rejectedAt):'')+'</span>':'<span class="ballot-status submitted">Válida</span>';
    const rejectButton=b.status==='submitted'?'<button class="btn" data-reject="'+esc(b.ballot_id)+'">Rechazar papeleta</button>':'';
    return '<article class="ballot-card"><div class="row"><strong>'+esc(pilotName)+'</strong>'+(accountName&&accountName!==pilotName?'<span class="muted"> · '+esc(accountName)+'</span>':'')+status+'<span class="muted">Enviada: '+esc(submittedAt)+'</span>'+rejectButton+'</div><details><summary>Ver papeleta completa · '+(b.votes||[]).length+' respuestas</summary><div class="ballot-votes">'+voteRows+'</div></details></article>';
  }).join('');
  stats.innerHTML='<h2>Seguimiento de votaciones</h2><div class="stat"><strong>'+validBallots.length+'</strong> papeletas válidas</div><div class="stat"><strong>'+categories.length+'</strong> categorías</div>'+categories.map(c=>{let counts={};validBallots.forEach(b=>(b.votes||[]).filter(v=>v.category_id===c.id).forEach(v=>counts[v.option_key||v.driver_id]=(counts[v.option_key||v.driver_id]||0)+1));let total=Object.values(counts).reduce((a,b)=>a+b,0);return '<div class="panel"><h3 class="gold">'+esc(c.name)+'</h3><p class="muted">'+total+' votos</p>'+nominees.filter(n=>n.category_id===c.id).sort((a,b)=>(counts[candidate(b).id]||0)-(counts[candidate(a).id]||0)).map(n=>{let v=counts[candidate(n).id]||0,p=total?Math.round(v/total*100):0;return '<div class="row"><span>'+esc(candidate(n).nickname)+' · '+esc(candidate(n).detail)+'</span><strong>'+v+' ('+p+'%)</strong></div><div class="bar"><span style="width:'+p+'%"></span></div>'}).join('')+'</div>'}).join('')+'<section class="panel"><h2>Papeletas individuales</h2><p class="muted">Solo administración puede consultar estas respuestas. Rechazar una papeleta la excluye del recuento y permite que el piloto vuelva a votar.</p>'+(ballotCards||'<p class="muted">Todavía no hay papeletas.</p>')+'</section>';
  stats.querySelectorAll('[data-reject]').forEach(button=>button.onclick=async()=>{
    const ballot=ballots.find(b=>b.ballot_id===button.dataset.reject);
    if(!ballot||ballot.status!=='submitted'||!confirm('La papeleta dejará de contar y el piloto podrá votar de nuevo. ¿Quieres rechazarla?'))return;
    button.disabled=true;
    const update=await db.from('awards_ballots').update({status:'rejected',rejected_at:new Date().toISOString(),rejected_by:user.id}).eq('ballot_id',ballot.ballot_id).eq('status','submitted').select('ballot_id');
    if(update.error){message('No se pudo rechazar la papeleta: '+update.error.message);button.disabled=false;return}
    await loadStats();
  });
}
function canPreviewVoteFor(n,pilotId){
  const teamIds=new Set(roster.filter(r=>r.driver_id===pilotId&&r.team_id).map(r=>r.team_id));
  const excluded=new Set([pilotId,...roster.filter(r=>r.team_id&&teamIds.has(r.team_id)).map(r=>r.driver_id)]);
  if(n.driver_id)return !excluded.has(n.driver_id);
  const key=n.option_key||'';
  if(key.startsWith('team:'))return !teamIds.has(key.slice(5));
  if(key.startsWith('pair:'))return !key.slice(5).split(':').some(id=>excluded.has(id));
  return true;
}
function renderPreview(){
  if(!isAdmin)return;
  const pilotRows=[...new Map(roster.map(r=>[r.driver_id,r])).values()];
  if(!previewDriverId)previewDriverId=pilotRows[0]?.driver_id||drivers[0]?.id||null;
  const c=categories[previewIndex],pilot=driver(previewDriverId);
  if(!c){preview.innerHTML='<div class="panel">No hay categorías configuradas.</div>';return}
  const ns=nominees.filter(n=>n.category_id===c.id);
  preview.innerHTML='<div class="panel"><h2>Vista de la papeleta del piloto</h2><p class="preview-note">Simulación privada: puedes recorrer categorías y elegir candidatos. No se consulta ni se modifica ninguna papeleta y no se muestra el recuento de votos.</p><div class="row preview-controls"><label>Simular como piloto <select id="preview-pilot">'+pilotRows.map(r=>'<option value="'+esc(r.driver_id)+'" '+(r.driver_id===previewDriverId?'selected':'')+'>'+esc(driver(r.driver_id).nickname)+' · '+esc(r.teams?.name||'Sin equipo')+'</option>').join('')+'</select></label><span class="muted">Votación hasta el 17 de diciembre a las 18:00 · Gala a las 22:00</span></div><div class="row"><span class="gold">PREMIO '+(previewIndex+1)+' / '+categories.length+'</span><span class="muted">'+esc(pilot.nickname)+' · '+esc(team(previewDriverId))+'</span></div><div class="progress"><span style="display:block;width:'+((previewIndex+1)/categories.length*100)+'%;height:100%;background:#e6c16c"></span></div><h2>'+esc(c.name)+'</h2><p class="muted">Selecciona un nominado. Los candidatos no permitidos siguen visibles, pero están deshabilitados.</p><div class="candidates">'+(ns.length?ns.map(n=>{const d=candidate(n),eligible=canPreviewVoteFor(n,previewDriverId);return '<button class="candidate '+(!eligible?'unavailable ':'')+(previewAnswers[c.id]===d.id?'selected':'')+'"'+(eligible?'':' disabled aria-disabled="true" style="opacity:.48;cursor:not-allowed" title="No puedes votar por tu equipo ni por sus pilotos"')+' data-preview-pick="'+esc(d.id)+'">'+visual(d)+'<strong>'+esc(d.nickname)+'</strong><small>'+esc(kind(c)==='team'||c.name==='Caster del Año'?'':team(d.id))+'</small></button>'}).join(''):'<p class="muted">Todavía no hay nominados para esta categoría.</p>')+'</div><div class="actions"><button class="btn" id="preview-prev" '+(!previewIndex?'disabled':'')+'>← Anterior</button><button class="btn primary" id="preview-next" '+(!previewAnswers[c.id]?'disabled':'')+'>'+(previewIndex===categories.length-1?'Enviar votación · vista previa':'Siguiente →')+'</button></div><p id="preview-message" class="muted"></p></div>';
  const selected=ns.find(n=>candidate(n).id===previewAnswers[c.id]);
  if(videoCategory(c)&&selected?.video_url){const box=document.createElement('div');box.className='panel';box.innerHTML='<h3 class="gold">Vídeo de la nominación</h3>'+videoPlayer(selected.video_url);preview.querySelector('.candidates')?.after(box)}
  preview.querySelector('#preview-pilot').onchange=e=>{previewDriverId=e.target.value;previewIndex=0;previewAnswers={};renderPreview()};
  preview.querySelectorAll('[data-preview-pick]').forEach(b=>b.onclick=()=>{previewAnswers[c.id]=b.dataset.previewPick;renderPreview()});
  preview.querySelector('#preview-prev').onclick=()=>{previewIndex--;renderPreview()};
  preview.querySelector('#preview-next').onclick=()=>{if(!previewAnswers[c.id])return;if(previewIndex<categories.length-1){previewIndex++;renderPreview()}else preview.querySelector('#preview-message').textContent='Simulación completada. No se ha enviado ni guardado ninguna papeleta.'};
}
async function init(){try{let session=await db.auth.getUser();if(session.error||!session.data.user){location.replace('index.html?redirect=awards-t8.html');return}user=session.data.user;const [roleResult,profileResult]=await Promise.all([db.from('user_roles').select('role').eq('user_id',user.id),db.from('profiles').select('driver_id').eq('id',user.id).maybeSingle()]);if(roleResult.error)throw roleResult.error;if(profileResult.error)throw profileResult.error;const roles=roleResult.data||[];isAdmin=roles.some(r=>r.role==='admin');isPilot=roles.some(r=>r.role==='pilot');voterDriverId=profileResult.data?.driver_id||null;if(isPilot&&!voterDriverId){message('Tu cuenta de piloto no tiene un piloto asociado. Contacta con administración.');isPilot=false}if(!isAdmin&&!isPilot){message('Acceso restringido: la votación es solo para pilotos desde su área privada.');return}await refresh();if(isPilot){voterTeamIds=new Set(roster.filter(r=>r.driver_id===voterDriverId&&r.team_id).map(r=>r.team_id));excludedDriverIds=new Set([voterDriverId,...roster.filter(r=>r.team_id&&voterTeamIds.has(r.team_id)).map(r=>r.driver_id)])}if(!isAdmin)document.querySelectorAll('[data-tab="manage"],[data-tab="stats"],[data-tab="preview"]').forEach(b=>b.classList.add('hidden'));if(!isPilot)document.querySelector('[data-tab="home"]').classList.add('hidden');$('main').classList.remove('hidden');if(isAdmin&&!isPilot){tabs('manage');return}tabs('home')}catch(e){message('Error al cargar los Awards: '+e.message)}}init()})();