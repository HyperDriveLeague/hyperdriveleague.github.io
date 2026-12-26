(() => {
    'use strict';

    const divisions = { hyperdrive: 'HyperDrive · Primera', academy: 'Academy · Segunda' };
    const season = { rounds: 12, noQualifying: [9] };
    // Official awards are credited once, in the division in which the driver earned them.
    // Team award entries list the credited drivers, including for the shared superconstructors title.
    const awards = [
        { division: 'hyperdrive', category: 'world', driver: 'Kiko', seasons: [1] },
        { division: 'hyperdrive', category: 'world', driver: 'Pedro', seasons: [2, 3, 4] },
        { division: 'hyperdrive', category: 'world', driver: 'Iker', seasons: [5, 6, 8] },
        { division: 'hyperdrive', category: 'world', driver: 'SergiMarquez', seasons: [7] },
        { division: 'hyperdrive', category: 'constructors', driver: 'Raul', seasons: [5] },
        { division: 'hyperdrive', category: 'constructors', driver: 'Vermax', seasons: [5] },
        { division: 'hyperdrive', category: 'constructors', driver: 'Iker', seasons: [6] },
        { division: 'hyperdrive', category: 'constructors', driver: 'Cachii', seasons: [6] },
        { division: 'hyperdrive', category: 'constructors', driver: 'DiabloRojo', seasons: [7] },
        { division: 'hyperdrive', category: 'constructors', driver: 'Ironser', seasons: [7] },
        { division: 'academy', category: 'world', driver: 'Juan Antonio', seasons: [1, 2] },
        { division: 'academy', category: 'world', driver: 'Ironser', seasons: [3] },
        { division: 'academy', category: 'world', driver: 'Eriknight', seasons: [4] },
        { division: 'academy', category: 'world', driver: 'Kongol', seasons: [5] }
    ];
    const normalize = name => String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]/g, '');
    const counters = () => ({ wins: 0, podiums: 0, fastest: 0, poles: 0, points: 0, laps: 0, dnf: 0 });

    function getDriver(records, name) {
        const key = normalize(name);
        if (!records.has(key)) {
            records.set(key, { name, race: counters(), sprint: counters(), world: [], constructors: [], superconstructors: [] });
        }
        return records.get(key);
    }

    function addSession(records, division, round, type, data) {
        const qualifying = type === 'qualy' || type === 'sprintQualy';
        const format = type === 'sprint' || type === 'sprintQualy' ? 'sprint' : 'race';
        const normalized = window.HyperDriveRoundSix.normalizeFile(data, division, round, qualifying ? 'qualy' : format);
        const session = normalized.session;
        for (const driver of session.drivers) {
            let name = driver.driverName?.trim();
            if (!name) continue;
            if (division === 'hyperdrive' && round === 3 && type === 'qualy' && name === 'Kol') name = 'Raul';
            const stats = getDriver(records, name)[format];
            const position = Number(driver.classificationPosition ?? driver.position);
            stats.points += Number(driver.driverPoints) || 0;
            if (qualifying) {
                if (position === 1) stats.poles++;
                continue;
            }
            if (position > 0 && position <= 3) {
                stats.podiums++;
                if (position === 1) stats.wins++;
            }
            if (normalize(name) === normalize(session.fastestLap?.driverName)) stats.fastest++;
            stats.laps += Number(driver.lapsCompleted) || 0;
            if (String(driver.status).toUpperCase() === 'DNF') stats.dnf++;
        }
    }

    async function loadDivision(division) {
        const records = new Map();
        let races = 0;
        let sprints = 0;
        async function loadSession(round, type, suffix) {
            const url = 'data/' + division + '_' + suffix + '.json';
            const response = await fetch(url, { cache: 'no-cache' });
            if (response.status === 404) return;
            if (!response.ok) throw new Error(url + ' (' + response.status + ')');
            const data = await response.json();
            if (!Array.isArray(data.session?.drivers)) throw new Error(url);
            if (!data.session.drivers.length || data.session.sessionInfo?.completedStatus !== 'Completed') return;
            addSession(records, division, round, type, data);
            if (type === 'race') races++;
            if (type === 'sprint') sprints++;
        }
        // Load sessions round by round to avoid downloading all the telemetry at once.
        for (let round = 1; round <= season.rounds; round++) {
            const files = [['race', 'r' + round], ['sprint', 'r' + round + '_sprint']];
            if (!season.noQualifying.includes(round)) {
                files.push(['qualy', 'qr' + round], ['sprintQualy', 'qr' + round + '_sprint']);
            }
            await Promise.all(files.map(([type, suffix]) => loadSession(round, type, suffix)));
        }
        const participants = new Set(records.keys());
        for (const award of awards.filter(entry => entry.division === division)) {
            getDriver(records, award.driver)[award.category].push(...award.seasons);
        }
        return { drivers: [...records.values()], participants, races, sprints };
    }

    const sessionColumns = [
        ['Victorias', 'wins'], ['Podios', 'podiums'], ['Vueltas rápidas', 'fastest'], ['Poles', 'poles'],
        ['Puntos', 'points'], ['Vueltas completadas', 'laps'], ['DNF', 'dnf']
    ];
    const titleColumns = [['Mundiales de pilotos', 'world'], ['Constructores', 'constructors'], ['Superconstructores', 'superconstructors']];
    const points = driver => driver.race.points + driver.sprint.points;
    const summaryColumns = [
        ['Puntos', points], ['Victorias GP', d => d.race.wins], ['Podios GP', d => d.race.podiums],
        ['Victorias sprint', d => d.sprint.wins], ['Podios sprint', d => d.sprint.podiums],
        ['Vueltas rápidas', d => d.race.fastest + d.sprint.fastest], ['Poles', d => d.race.poles + d.sprint.poles],
        ['Vueltas completadas', d => d.race.laps + d.sprint.laps], ['DNF', d => d.race.dnf + d.sprint.dnf],
        ...titleColumns.map(([label, key]) => [label, d => d[key].length || '—'])
    ];

    const table = document.querySelector('#records-table');
    const status = document.querySelector('#records-status');
    const view = document.querySelector('#records-view');
    const search = document.querySelector('#records-search');
    const note = document.querySelector('#records-note');
    const loaded = new Map();
    let division = 'hyperdrive';
    let current = null;

    function cell(row, tag, value, scope) {
        const element = document.createElement(tag);
        element.textContent = value;
        if (scope) element.scope = scope;
        row.append(element);
    }

    function render() {
        if (!current) return;
        const mode = view.value;
        let columns = summaryColumns;
        if (mode === 'titles') columns = titleColumns.map(([label, key]) => [label, d => d[key].length ? d[key].length + ' · ' + d[key].map(n => 'T' + n).join(', ') : '—']);
        if (mode === 'race' || mode === 'sprint') columns = sessionColumns.map(([label, key]) => [label, d => d[mode][key]]);
        const query = normalize(search.value);
        const score = d => mode === 'titles' ? d.world.length + d.constructors.length + d.superconstructors.length :
            mode === 'summary' ? points(d) : d[mode].points;
        const drivers = current.drivers.filter(d => (mode === 'titles' || current.participants.has(normalize(d.name))) && normalize(d.name).includes(query))
            .sort((a, b) => score(b) - score(a) || points(b) - points(a) || a.name.localeCompare(b.name, 'es'));
        status.textContent = current.races + ' carreras · ' + current.sprints + ' sprints · ' + drivers.length + ' pilotos';
        table.caption.textContent = divisions[division] + ' · ' + (mode === 'titles' ? 'Campeonatos históricos' : view.selectedOptions[0].textContent);
        table.tHead.replaceChildren();
        const header = table.tHead.insertRow();
        cell(header, 'th', 'Piloto', 'col');
        for (const [label] of columns) cell(header, 'th', label, 'col');
        const body = table.tBodies[0];
        body.replaceChildren();
        for (const driver of drivers) {
            const row = body.insertRow();
            cell(row, 'th', driver.name, 'row');
            for (const [, value] of columns) cell(row, 'td', value(driver));
        }
        if (!drivers.length) status.textContent += ' · Sin coincidencias';
        note.textContent = mode === 'titles' ?
            'Títulos confirmados de todas las temporadas documentadas de esta división. El guion indica que no hay un título registrado en esa categoría.' :
            'Las estadísticas de carrera corresponden a la T8. Los títulos son históricos confirmados. Los podios incluyen victorias. Los puntos son los obtenidos en las sesiones, incluida la clasificación correspondiente, también para reservas. Las vueltas y los abandonos corresponden a carreras y sprints.';
        table.hidden = false;
    }

    async function selectDivision(next) {
        division = next;
        current = null;
        table.hidden = true;
        note.textContent = '';
        status.textContent = 'Cargando resultados de ' + divisions[next] + '…';
        document.querySelectorAll('[data-division]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.division === next));
        });
        if (!loaded.has(next)) loaded.set(next, loadDivision(next).catch(error => { loaded.delete(next); throw error; }));
        try {
            const result = await loaded.get(next);
            if (division !== next) return;
            current = result;
            render();
        } catch (error) {
            if (division === next) status.textContent = 'No se pudieron cargar todos los resultados. Pulsa la división para reintentar.';
            console.error(error);
        }
    }

    document.querySelectorAll('[data-division]').forEach(button => {
        button.addEventListener('click', () => selectDivision(button.dataset.division));
    });
    view.addEventListener('change', render);
    search.addEventListener('input', render);

    // T5: independent official archive. The existing T8 statistics and all
    // other historic driver-title entries remain unchanged.
    async function loadSeasonFiveChampions() {
        const anchor = document.querySelector('.records');
        if (!anchor || document.getElementById('historical-t5-champions')) return;
        const section = document.createElement('section');
        section.className = 'records';
        section.id = 'historical-t5-champions';
        section.setAttribute('aria-labelledby', 'historical-t5-title');
        const header = document.createElement('header');
        header.className = 'records-heading';
        const title = document.createElement('h2');
        title.id = 'historical-t5-title';
        title.textContent = 'Campeones oficiales · Temporada 5';
        header.append(title);
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        status.textContent = 'Cargando palmarés histórico…';
        section.append(header, status);
        anchor.insertAdjacentElement('afterend', section);
        try {
            const url = new URL('https://knyxattsjimsjefydcad.supabase.co/rest/v1/historical_champions');
            url.search = new URLSearchParams({ season_number: 'eq.5', select: 'competition,entrant_name,team_name,points' }).toString();
            const response = await fetch(url, { headers: { apikey: 'sb_publishable_hLAzZZF6kki1xZ0Kyx6lfA_97kzSAmf' }, cache: 'no-cache' });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const champions = await response.json();
            const labels = [['drivers', 'Pilotos · Primera'], ['constructors', 'Constructores · Primera'], ['superconstructors', 'Superconstructores']];
            if (!Array.isArray(champions) || champions.length !== labels.length || labels.some(([id]) => champions.filter(c => c.competition === id).length !== 1)) throw new Error('Clasificación histórica incompleta');
            const scroll = document.createElement('div');
            scroll.className = 'records-scroll';
            const table = document.createElement('table');
            const head = table.createTHead().insertRow();
            ['Campeonato', 'Campeón', 'Puntos oficiales'].forEach(label => cell(head, 'th', label, 'col'));
            const body = table.createTBody();
            for (const [id, label] of labels) {
                const c = champions.find(row => row.competition === id);
                const row = body.insertRow();
                cell(row, 'th', label, 'row');
                cell(row, 'td', id === 'drivers' ? c.entrant_name + ' · ' + c.team_name : c.team_name);
                cell(row, 'td', c.points);
            }
            scroll.append(table);
            section.append(scroll);
            status.textContent = 'Clasificaciones finales publicadas durante la T5 (2025).';
        } catch (error) {
            status.textContent = 'No se ha podido cargar el palmarés de la T5. Recarga la página para reintentar.';
            console.error('Palmarés T5:', error);
        }
    }

    // T6: official archive. Keep published points separate from the T8 stats.
    async function loadSeasonSixChampions() {
        const anchor = document.getElementById('historical-t5-champions') || document.querySelector('.records');
        if (!anchor || document.getElementById('historical-t6-champions')) return;
        const section = document.createElement('section');
        section.className = 'records';
        section.id = 'historical-t6-champions';
        section.setAttribute('aria-labelledby', 'historical-t6-title');
        const header = document.createElement('header');
        header.className = 'records-heading';
        const title = document.createElement('h2');
        title.id = 'historical-t6-title';
        title.textContent = 'Campeones oficiales · Temporada 6';
        header.append(title);
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        status.textContent = 'Cargando palmarés histórico…';
        section.append(header, status);
        anchor.insertAdjacentElement('afterend', section);
        try {
            const url = new URL('https://knyxattsjimsjefydcad.supabase.co/rest/v1/historical_champions');
            url.search = new URLSearchParams({ season_number: 'eq.6', select: 'competition,entrant_name,team_name,points' }).toString();
            const response = await fetch(url, { headers: { apikey: 'sb_publishable_hLAzZZF6kki1xZ0Kyx6lfA_97kzSAmf' }, cache: 'no-cache' });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const champions = await response.json();
            const labels = [['drivers', 'Pilotos · Primera'], ['constructors', 'Constructores · Primera'], ['superconstructors', 'Superconstructores']];
            if (!Array.isArray(champions) || champions.length !== labels.length || labels.some(([id]) => champions.filter(c => c.competition === id).length !== 1)) throw new Error('Clasificación histórica incompleta');
            const scroll = document.createElement('div');
            scroll.className = 'records-scroll';
            const table = document.createElement('table');
            const head = table.createTHead().insertRow();
            ['Campeonato', 'Campeón', 'Puntos oficiales'].forEach(label => cell(head, 'th', label, 'col'));
            const body = table.createTBody();
            for (const [id, label] of labels) {
                const c = champions.find(row => row.competition === id);
                const row = body.insertRow();
                cell(row, 'th', label, 'row');
                cell(row, 'td', id === 'drivers' ? c.entrant_name + ' · ' + c.team_name : c.team_name);
                cell(row, 'td', c.points);
            }
            scroll.append(table);
            section.append(scroll);
            status.textContent = 'Clasificaciones finales publicadas durante la T6 (2026). Academy correspondiente: T4.';
        } catch (error) {
            status.textContent = 'No se ha podido cargar el palmarés de la T6. Recarga la página para reintentar.';
            console.error('Palmarés T6:', error);
        }
    }

    // T7: official archive. Keep published points separate from the T8 stats.
    async function loadSeasonSevenChampions() {
        const anchor = document.getElementById('historical-t6-champions') || document.querySelector('.records');
        if (!anchor || document.getElementById('historical-t7-champions')) return;
        const section = document.createElement('section');
        section.className = 'records';
        section.id = 'historical-t7-champions';
        section.setAttribute('aria-labelledby', 'historical-t7-title');
        const header = document.createElement('header');
        header.className = 'records-heading';
        const title = document.createElement('h2');
        title.id = 'historical-t7-title';
        title.textContent = 'Campeones oficiales · Temporada 7';
        header.append(title);
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        status.textContent = 'Cargando palmarés histórico…';
        section.append(header, status);
        anchor.insertAdjacentElement('afterend', section);
        try {
            const url = new URL('https://knyxattsjimsjefydcad.supabase.co/rest/v1/historical_champions');
            url.search = new URLSearchParams({ season_number: 'eq.7', select: 'competition,entrant_name,team_name,points' }).toString();
            const response = await fetch(url, { headers: { apikey: 'sb_publishable_hLAzZZF6kki1xZ0Kyx6lfA_97kzSAmf' }, cache: 'no-cache' });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const champions = await response.json();
            const labels = [['drivers', 'Pilotos · Primera'], ['constructors', 'Constructores · Primera'], ['superconstructors', 'Superconstructores']];
            if (!Array.isArray(champions) || champions.length !== labels.length || labels.some(([id]) => champions.filter(c => c.competition === id).length !== 1)) throw new Error('Clasificación histórica incompleta');
            const scroll = document.createElement('div');
            scroll.className = 'records-scroll';
            const table = document.createElement('table');
            const head = table.createTHead().insertRow();
            ['Campeonato', 'Campeón', 'Puntos oficiales'].forEach(label => cell(head, 'th', label, 'col'));
            const body = table.createTBody();
            for (const [id, label] of labels) {
                const c = champions.find(row => row.competition === id);
                const row = body.insertRow();
                cell(row, 'th', label, 'row');
                cell(row, 'td', id === 'drivers' ? c.entrant_name + ' · ' + c.team_name : c.team_name);
                cell(row, 'td', c.points);
            }
            scroll.append(table);
            section.append(scroll);
            status.textContent = 'Clasificaciones finales publicadas durante la T7 (2026). Academy correspondiente: T5.';
        } catch (error) {
            status.textContent = 'No se ha podido cargar el palmarés de la T7. Recarga la página para reintentar.';
            console.error('Palmarés T7:', error);
        }
    }


    // Historical archive. Official totals are never recalculated from partial results.
    function loadHistoricalArchive() {
        const anchor = document.getElementById('historical-t7-champions') || document.querySelector('.records');
        if (!anchor || document.getElementById('historical-archive')) return;
        const section = document.createElement('section');
        section.className = 'records';
        section.id = 'historical-archive';
        const header = document.createElement('header');
        header.className = 'records-heading';
        const title = document.createElement('h2');
        title.textContent = 'Archivo histórico · Primera y Academy';
        const picker = document.createElement('select');
        picker.setAttribute('aria-label', 'Temporada del archivo histórico');
        for (let n = 1; n <= 7; n++) {
            picker.add(new Option('HyperDrive · T' + n, 'h' + n));
            if (n >= 3) picker.add(new Option('Academy · T' + (n-2) + ' (equivalente T' + n + ')', 'a' + (n-2)));
        }
        const status = document.createElement('p');
        status.setAttribute('role','status');
        const output = document.createElement('div');
        header.append(title,picker); section.append(header,status,output);
        anchor.insertAdjacentElement('afterend',section);
        function showTable(title, columns, rows) {
            const heading = document.createElement('h3'); heading.textContent = title;
            const scroll = document.createElement('div'); scroll.className = 'records-scroll';
            const table = document.createElement('table');
            const head = table.createTHead().insertRow();
            columns.forEach(x => cell(head,'th',x,'col'));
            const body = table.createTBody();
            rows.forEach(values => { const row = body.insertRow(); values.forEach((v,i) => cell(row,i===0?'th':'td',v ?? '—',i===0?'row':undefined)); });
            scroll.append(table); output.append(heading,scroll);
        }
        async function read(table, filter, select, sort) {
            const result = [];
            for (let offset=0;;offset+=500) {
                const url = new URL('https://knyxattsjimsjefydcad.supabase.co/rest/v1/' + table);
                url.search = new URLSearchParams({...filter,select,order:sort,limit:'500',offset:String(offset)}).toString();
                const response = await fetch(url,{headers:{apikey:'sb_publishable_hLAzZZF6kki1xZ0Kyx6lfA_97kzSAmf'},cache:'no-cache'});
                if (!response.ok) throw new Error('HTTP '+response.status);
                const page = await response.json(); result.push(...page);
                if (page.length < 500) return result;
            }
        }
        let request = 0;
        async function refresh() {
            const token = ++request;
            const a = picker.value[0] === 'a', n = Number(picker.value.slice(1));
            const filter = a ? {academy_season:'eq.'+n} : {season_number:'eq.'+n};
            output.replaceChildren(); status.textContent = 'Cargando archivo…';
            try {
                const [standings,sessions,results] = await Promise.all([
                    read(a?'academy_historical_standings':'historical_final_standings',filter,'competition,position,entrant_name,team_name,points,details','competition,position'),
                    read(a?'academy_historical_sessions':'historical_race_sessions',filter,a?'round_number,session_type,grand_prix,winner_name,pole_name,fastest_lap_name,source_file':'round_number,session_type,grand_prix,winner_name,fastest_lap_driver_name,source_file,details','round_number,session_type'),
                    read(a?'academy_historical_results':'historical_race_results',filter,'round_number,session_type,driver_name,published_position,status,source_row','round_number,session_type,source_row')
                ]);
                if (token !== request) return;
                const types = [['drivers','Pilotos'],['constructors','Constructores'],['superconstructors','Superconstructores']];
                for (const [type,label] of types) {
                    const list = standings.filter(s=>s.competition===type);
                    if(list.length) showTable(label+' · clasificación oficial',['Pos.','Nombre','Equipo','Puntos'],list.map(s=>[s.position,s.entrant_name,s.team_name,s.points]));
                }
                const matrix = standings.filter(s => s.competition === 'drivers' && (s.details?.round_points || s.details?.published_round_points));
                if (matrix.length) {
                    const values = s => (s.details?.round_points || s.details?.published_round_points || []).map(x => typeof x === 'object' && x !== null ? x.points_token ?? x.points : x);
                    const width = Math.max(...matrix.map(s=>values(s).length));
                    showTable('Puntos por ronda · publicación original',['Piloto',...Array.from({length:width},(_,i)=>'R'+(i+1)),'Total oficial'],matrix.map(s=>[s.entrant_name,...Array.from({length:width},(_,i)=>values(s)[i]??'—'),s.points]));
                }
                const counts=new Map();
                results.forEach(r=>{const k=r.round_number+'|'+r.session_type; counts.set(k,(counts.get(k)||0)+1)});
                if(sessions.length) showTable('Sesiones documentadas',['Ronda','GP','Sesión','Ganador publicado','Pole','Vuelta rápida','Filas'],sessions.map(s=>[s.round_number,s.grand_prix,s.session_type,s.winner_name,a?s.pole_name:s.details?.pole?.name_original,a?s.fastest_lap_name:s.fastest_lap_driver_name,counts.get(s.round_number+'|'+s.session_type)||'—']));
                const stats=new Map();
                const seenPositions = new Set();
                for (const r of results) {
                    if(r.session_type!=='race'||!r.driver_name||!r.published_position||['DNF','DSQ','DNS','OUT'].includes(String(r.status).toUpperCase())||/^(ai-driver|piloto de ia|sin identificar)$/i.test(r.driver_name)) continue;
                    const pkey=r.round_number+'|'+r.session_type+'|'+r.published_position;
                    if(seenPositions.has(pkey)) continue;
                    seenPositions.add(pkey);
                    const x=stats.get(r.driver_name)||{races:0,wins:0,podiums:0};
                    x.races++; if(r.published_position===1)x.wins++; if(r.published_position<=3)x.podiums++;
                    stats.set(r.driver_name,x);
                }
                if(stats.size) showTable('Estadísticas de carreras documentadas (por nombre publicado)',['Piloto','Clasificaciones','Victorias','Podios'],[...stats].sort((a,b)=>b[1].wins-a[1].wins||b[1].podiums-a[1].podiums||a[0].localeCompare(b[0],'es')).map(([name,s])=>[name,s.races,s.wins,s.podiums]));
                status.textContent = standings.length+' posiciones oficiales · '+sessions.length+' sesiones registradas · '+results.length+' filas de resultados. Datos históricos parciales cuando falta documentación; los nombres originales no se fusionan automáticamente. Los puntos oficiales prevalecen sobre cualquier suma parcial. T8 independiente.';
            } catch(error) {
                if(token===request) status.textContent='No se pudo cargar el archivo histórico. Cambia la temporada para reintentar.';
                console.error('Archivo histórico',error);
            }
        }
        picker.addEventListener('change',refresh);
        refresh();
    }

    loadSeasonFiveChampions();
    loadSeasonSixChampions();
    loadSeasonSevenChampions();
    loadHistoricalArchive();
    selectDivision(division);
})();
