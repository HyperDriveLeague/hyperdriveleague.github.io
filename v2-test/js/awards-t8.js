(()=>{'use strict';const cfg=window.HYPERDRIVE_CONFIG,db=window.supabase.createClient(cfg.supabaseUrl,cfg.supabasePublishableKey);const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let teams=[],user,categories=[],nominees=[],drivers=[],roster=[],ballots=[],index=0,answers={},introSeen=false;const home=$('home'),manage=$('manage'),stats=$('stats');const safeImg=u=>/^https:\/\//i.test(u||'')?u:'';function message(s){$('error').textContent=s||''}function tabs(t){document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));['home','manage','stats'].forEach(k=>$(k).classList.toggle('hidden',k!==t));if(t==='stats')loadStats();if(t==='manage')renderManage();if(t==='home')renderHome()}document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tabs(b.dataset.tab));function driver(id){return drivers.find(x=>x.id===id)||{nickname:'Piloto',avatar_url:''}}function team(id){let r=roster.find(x=>x.driver_id===id);return r?.teams?.name||'Sin escudería'}function portrait(d){return safeImg(d.avatar_url)?'<img src="'+esc(safeImg(d.avatar_url))+'" alt="" onerror="this.style.visibility=\'hidden\'">':'<div style="height:190px;display:grid;place-items:center;background:#303039;border-radius:8px;font-size:60px">♟</div>'}async function refresh(){const [c,n,d,r,b,t]=await Promise.all([db.from('awards_categories').select('*').eq('season_number',8).order('id'),db.from('awards_nominees').select('*'),db.from('drivers').select('id,nickname,avatar_url').order('nickname'),db.from('season_roster').select('driver_id,teams:team_id(name)').eq('season_number',8).eq('is_active',true),db.from('awards_ballots').select('user_id,votes,created_at').eq('season_number',8),db.from('teams').select('id,name').eq('is_active',true).order('name')]);teams=t.data;for(const x of [c,n,d,r,b,t])if(x.error)throw x.error;categories=c.data;nominees=n.data;drivers=d.data;roster=r.data;ballots=b.data}function already(){return ballots.some(b=>b.user_id===user.id)}function renderHome(){if(already()){home.innerHTML='<div class="hero"><h1>YA HAS VOTADO</h1><p class="muted">Tu votación está registrada.</p><a class="btn primary" href="index.html">Volver al área personal</a></div>';return}if(!introSeen){home.innerHTML='<div class="hero"><div class="intro" id="intro"><div style="font-size:55px">🏆</div><h1>HYPERDRIVE AWARDS</h1><h2>TEMPORADA 8</h2></div><button id="start" class="btn primary hidden">VOTAR</button></div>';setTimeout(()=>{$('intro')?.classList.add('out');setTimeout(()=>{$('intro')?.remove();$('start')?.classList.remove('hidden')},800)},2100);$('start').onclick=()=>{introSeen=true;renderHome()};return}renderVote()}function candidate(n){
    if(n.option_key) return {id:n.option_key,nickname:n.option_label,detail:n.option_detail||'',avatar_url:n.option_image||''};
    const d=driver(n.driver_id);
    return {...d,id:n.driver_id,detail:[team(n.driver_id), n.option_detail].filter(Boolean).join(" · ")};
}
function visual(d){
    if(d.avatar_url || !String(d.id).includes(':')) return portrait(d);
    return '<div class="award-symbol" aria-hidden="true">'+({race:'🏁',pair:'VS',caster:'🎙',clip:'▶'}[d.id.split(':')[0]]||'★')+'</div>';
}
function renderVote(){let c=categories[index],ns=nominees.filter(n=>n.category_id===c.id);home.innerHTML='<div class="panel"><div class="row"><span class="gold">PREMIO '+(index+1)+' / '+categories.length+'</span><span class="muted">'+c.prize_m+' M para la escudería</span></div><div class="progress"><span style="width:'+((index+1)/categories.length*100)+'%"></span></div><h2>'+esc(c.name)+'</h2><p class="muted">Selecciona un nominado.</p><div class="candidates">'+(ns.length?ns.map(n=>{let d=candidate(n);return '<button class="candidate '+(answers[c.id]===d.id?'selected':'')+'" data-pick="'+esc(d.id)+'">'+visual(d)+'<strong>'+esc(d.nickname)+'</strong><small>'+esc(team(d.id))+'</small></button>'}).join(''):'<p class="muted">El administrador todavía no ha configurado nominados para este premio.</p>')+'</div><div class="actions"><button class="btn" id="prev" '+(!index?'disabled':'')+'>← Anterior</button><button class="btn primary" id="next" '+(!answers[c.id]?'disabled':'')+'>'+(index===categories.length-1?'Enviar votación':'Siguiente →')+'</button></div></div>';home.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{answers[c.id]=b.dataset.pick;renderVote()});$('prev').onclick=()=>{index--;renderVote()};$('next').onclick=async()=>{if(!answers[c.id])return;if(index<categories.length-1){index++;renderVote();return}if(Object.keys(answers).length!==categories.length)return message('Debes votar en todas las categorías.');if(!confirm('¿Enviar tu votación definitiva? No podrás modificarla.'))return;let votes=categories.map(c=>(answers[c.id].includes(':')?{category_id:c.id,option_key:answers[c.id]}:{category_id:c.id,driver_id:answers[c.id]}));let res=await db.from('awards_ballots').insert({user_id:user.id,season_number:8,votes});if(res.error){message('No se pudo enviar la votación: '+res.error.message);return}await refresh();home.innerHTML='<div class="hero"><h1>GRACIAS POR VOTAR</h1><p class="muted">Tu votación se ha registrado correctamente.</p><a class="btn primary" href="index.html">Volver al área personal</a></div>'}}const tracks=['Shanghái','Bakú','Imola','Silverstone','Madrid','Hungaroring','Singapur','Montreal','Suzuka','Interlagos','Las Vegas','Yas Marina'];
function raceOptions(){
    return ['Academy','HyperDrive'].flatMap(division=>tracks.map((track,i)=>{
        const name=division==='Academy' && i===7?'Silverstone invertido':track;
        return {key:'race:'+division.toLowerCase()+':'+(i+1),label:name,detail:division+' · Ronda '+(i+1)};
    }));
}
function kind(c){
    return ({'Escudería del Año':'team','Carrera del Año':'race','Pareja del Año':'pair','Caster del Año':'caster','Clip del Año':'clip'})[c.name]||'driver';
}
function selectField(id,label,options){
    return '<select aria-label="'+esc(label)+'" id="'+id+'"><option value="">'+esc(label)+'</option>'+options.map(o=>'<option value="'+esc(o.key)+'">'+esc(o.label)+(o.detail?' · '+esc(o.detail):'')+'</option>').join('')+'</select>';
}
function optionsFor(type){
    if(type==='team') return teams.map(t=>({key:'team:'+t.id,label:t.name,detail:'Escudería',image:'https://hyperdriveleague.github.io/images/teams/'+t.name.toLowerCase().replace(/[^a-z0-9]/g,'')+'-logo.svg'}));
    if(type==='race') return raceOptions();
    return drivers.map(d=>({key:d.id,label:d.nickname,detail:team(d.id)}));
}
function momentField(id,value=''){
    return '<label class="moment-field">Momento o jugada (opcional)<textarea class="award-input" rows="2" maxlength="400" id="'+esc(id)+'" placeholder="Ej.: adelantamiento en la última vuelta de Suzuka">'+esc(value)+'</textarea></label>';
}
function fields(c,ns){
    const type=kind(c),id='add-'+c.id;
    if(type==='clip'||type==='caster'){
        const label=type==='clip'?'Título del clip':'Nombre del caster';
        return '<input class="award-input" id="'+id+'" maxlength="160" placeholder="'+label+'" aria-label="'+label+'">';
    }
    const options=optionsFor(type);
    if(type==='pair')return selectField(id,'Piloto A',options)+' <b>vs</b> '+selectField('other-'+c.id,'Piloto B',options);
    const allowed=options.filter(o=>!ns.some(n=>candidate(n).id===o.key));
    return selectField(id,({team:'Elegir escudería',race:'Elegir circuito y división',driver:'Elegir piloto'})[type],allowed)+(type==='driver'?momentField('moment-'+c.id):'');
}
function nomination(c){
    const type=kind(c),value=$('add-'+c.id).value.trim();
    if(!value)throw Error('Completa la candidatura antes de añadirla.');
    if(type==='driver')return {category_id:c.id,driver_id:value,option_detail:$('moment-'+c.id).value.trim()||null};
    let option;
    if(type==='pair'){
        const other=$('other-'+c.id).value;
        if(!other||other===value)throw Error('Selecciona dos pilotos distintos.');
        option={key:'pair:'+ [value,other].sort().join(':'),label:driver(value).nickname+' vs '+driver(other).nickname,detail:team(value)+' / '+team(other)};
    }else if(type==='clip'||type==='caster'){
        option={key:type+':'+value.normalize('NFKC').toLowerCase().replace(/\s+/g,' '),label:value};
    }else{
        option=optionsFor(type).find(o=>o.key===value);
    }
    return {category_id:c.id,option_key:option.key,option_label:option.label,option_detail:option.detail||null,option_image:option.image||null};
}
function renderManage(){
    manage.innerHTML='<h2>Configurar nominados</h2>'+categories.map(c=>{
        const ns=nominees.filter(n=>n.category_id===c.id);
        const rows=ns.map(n=>{
            const d=candidate(n);
            return '<div class="nominee">'+(safeImg(d.avatar_url)?'<img alt="" src="'+esc(d.avatar_url)+'">':'')+'<span>'+esc(d.nickname)+(d.detail?' · '+esc(d.detail):'')+'</span>'+(n.driver_id?'<details><summary>Editar momento</summary>'+momentField('edit-moment-'+n.nominee_id,n.option_detail||'')+'<button class="btn" data-save="'+esc(n.nominee_id)+'">Guardar momento</button></details>':'')+'<button class="btn" data-remove="'+esc(n.nominee_id)+'">Quitar</button></div>';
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
                    result=await table.update({option_detail:$('edit-moment-'+id).value.trim()||null}).eq('nominee_id',id);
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
async function loadStats(){let r=await db.from('awards_ballots').select('user_id,votes,created_at').eq('season_number',8);if(r.error)return message(r.error.message);ballots=r.data;stats.innerHTML='<h2>Seguimiento de votaciones</h2><div class="stat"><strong>'+ballots.length+'</strong> usuarios han votado</div><div class="stat"><strong>'+categories.length+'</strong> categorías</div>'+categories.map(c=>{let counts={};ballots.forEach(b=>(b.votes||[]).filter(v=>v.category_id===c.id).forEach(v=>counts[v.option_key||v.driver_id]=(counts[v.option_key||v.driver_id]||0)+1));let total=Object.values(counts).reduce((a,b)=>a+b,0);return '<div class="panel"><h3 class="gold">'+esc(c.name)+'</h3><p class="muted">'+total+' votos</p>'+nominees.filter(n=>n.category_id===c.id).sort((a,b)=>(counts[candidate(b).id]||0)-(counts[candidate(a).id]||0)).map(n=>{let v=counts[candidate(n).id]||0,p=total?Math.round(v/total*100):0;return '<div class="row"><span>'+esc(candidate(n).nickname)+' · '+esc(candidate(n).detail)+'</span><strong>'+v+' ('+p+'%)</strong></div><div class="bar"><span style="width:'+p+'%"></span></div>'}).join('')+'</div>'}).join('')}async function init(){try{let s=await db.auth.getUser();if(s.error||!s.data.user){location.replace('index.html');return}user=s.data.user;let roles=await db.from('user_roles').select('role').eq('user_id',user.id).eq('role','admin');if(roles.error||!roles.data?.length){message('Acceso restringido: solo administradores.');return}await refresh();$('main').classList.remove('hidden');renderHome()}catch(e){message('Error al cargar los Awards: '+e.message)}}init()})();