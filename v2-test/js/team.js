(() => {
  const config = window.HYPERDRIVE_CONFIG;
  const client = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const loadingPanel = document.getElementById('loadingPanel');
  const errorPanel = document.getElementById('errorPanel');
  const teamContent = document.getElementById('teamContent');
  const logoutButton = document.getElementById('teamLogoutButton');
  const previewTeamId = new URLSearchParams(window.location.search).get('preview_team');
  const previewMode = !!previewTeamId;
  let currentSponsors = [];

  const money = value => Number(value || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const date = value => value ? new Intl.DateTimeFormat('es-ES').format(new Date(`${value}T12:00:00`)) : '—';

  function showError(message) {
    loadingPanel.classList.add('is-hidden');
    teamContent.classList.add('is-hidden');
    errorPanel.textContent = message;
    errorPanel.classList.remove('is-hidden');
  }

  function configurePreviewUi(teamName) {
    if (!previewMode) return;
    document.querySelectorAll('[data-team-hypermarket]').forEach(link => {
      link.href = 'hypermarket.html?v=1&preview_team=' + encodeURIComponent(previewTeamId);
    });
    const eyebrow = document.querySelector('.module-header .eyebrow');
    if (eyebrow) eyebrow.textContent = 'ADMINISTRACIÓN · VISTA TEAM PRINCIPAL';
    const back = document.querySelector('.module-header .topbar-actions a');
    if (back) {
      back.href = 'admin.html';
      back.textContent = '← Administración';
    }
    document.getElementById('teamPageTitle').textContent = `${teamName} · Vista admin`;

    if (!document.getElementById('adminPreviewBanner')) {
      const banner = document.createElement('section');
      banner.id = 'adminPreviewBanner';
      banner.style.cssText = 'margin:0 0 16px;padding:14px 16px;border:1px solid rgba(255,213,0,.28);border-radius:12px;background:rgba(255,213,0,.055);display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap';
      const copy = document.createElement('div');
      const label = document.createElement('strong');
      label.textContent = 'VISTA ADMINISTRADOR';
      label.style.cssText = 'display:block;color:var(--yellow);font-size:10px;letter-spacing:.08em';
      const text = document.createElement('span');
      text.textContent = `Estás viendo el mismo panel de Team Principal de ${teamName}. Esta vista es de comprobación.`;
      text.style.cssText = 'display:block;margin-top:4px;color:#969aa1;font-size:10px;line-height:1.5';
      copy.append(label, text);
      const returnLink = document.createElement('a');
      returnLink.href = 'admin.html';
      returnLink.className = 'secondary-button link-button';
      returnLink.textContent = 'VOLVER A ADMINISTRACIÓN';
      banner.append(copy, returnLink);
      teamContent.insertAdjacentElement('afterbegin', banner);
    }
  }

  function renderManagement(finance, roster, sponsors, account) {
    const cap = Number(finance.planning_salary_cap_m || finance.salary_cap_m || account.salary_cap_m || 500);
    const contracts = Number(finance.planning_active_contract_value_m ?? finance.active_contract_value_m ?? 0);
    const available = cap - contracts;
    const usage = cap > 0 ? (contracts / cap) * 100 : 0;
    const pending = sponsors.filter(item => !item.is_completed);
    const pendingReward = pending.reduce((sum, item) => sum + Number(item.effective_reward_m || 0), 0);

    document.getElementById('capAvailable').textContent = `${money(available)} M`;
    document.getElementById('capUsage').textContent = `${usage.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
    document.getElementById('activeSponsors').textContent = pending.length;
    document.getElementById('activeSponsorsMoney').textContent = `${money(pendingReward)} M potenciales`;
    document.getElementById('rosterCount').textContent = roster.length;

    const alerts = document.getElementById('managementAlerts');
    const messages = [];

    if (available < 0) {
      messages.push({ ok: false, html: `<strong>Salary cap superado.</strong> La plantilla está ${money(Math.abs(available))} M por encima del límite.` });
    } else if (available <= 25) {
      messages.push({ ok: false, html: `<strong>Margen salarial reducido.</strong> Quedan ${money(available)} M disponibles antes de alcanzar el límite.` });
    } else {
      messages.push({ ok: true, html: `<strong>Salary cap dentro del límite.</strong> Hay ${money(available)} M disponibles.` });
    }

    if (pending.length) {
      messages.push({ ok: false, html: `<strong>${pending.length} sponsors pendientes.</strong> Pueden aportar hasta ${money(pendingReward)} M si se cumplen sus objetivos.` });
    } else {
      messages.push({ ok: true, html: '<strong>Todos los sponsors registrados están completados.</strong>' });
    }

    const charges = Number(finance.fair_play_charge_m || 0) + Number(finance.luxury_tax_m || 0);
    messages.push(charges > 0
      ? { ok: false, html: `<strong>Cargos económicos activos.</strong> Fair Play + Luxury Tax suman ${money(charges)} M.` }
      : { ok: true, html: '<strong>Sin cargos adicionales.</strong> No hay Fair Play ni Luxury Tax aplicados actualmente.' }
    );

    alerts.innerHTML = messages.map(item => `<div class="management-alert${item.ok ? ' ok' : ''}"><span class="management-alert-dot"></span><div>${item.html}</div></div>`).join('');
  }

  function renderRoster(items, division, targetId, ownerDrivers = new Set()) {
    const target = document.getElementById(targetId);
    const rows = items.filter(item => item.division === division);
    target.innerHTML = rows.length ? '' : '<div class="empty-line">No hay pilotos activos.</div>';
    rows.forEach(item => {
      const driver = item.drivers || {};
      const el = document.createElement('div');
      el.className = 'roster-driver';
      el.innerHTML = `<div class="roster-driver-main"><span class="roster-number">${driver.race_number ?? '--'}</span><div><strong>${driver.nickname || 'Piloto'}</strong><small>${ownerDrivers.has(driver.id) ? 'TEAM PRINCIPAL · SIN CONTRATO NI CLÁUSULA' : item.roster_status || 'oficial'}</small></div></div><span class="info-tag">R${item.start_round || 1} → ${item.end_round ? `R${item.end_round}` : 'ACTUAL'}</span>`;
      target.appendChild(el);
    });
  }

  function renderContracts(items, terms = [], year = config.currentSeason) {
    const body = document.getElementById('contractsBody');
    body.innerHTML = '';
    if (!items.length) {
      body.innerHTML = '<tr><td colspan="5">No hay contratos activos.</td></tr>';
      return;
    }
    const termById = new Map(terms.map(t => [t.contract_id, t]));
    items.forEach(item => {
      const driver = item.drivers || {};
      const t = termById.get(item.id);
      if (t && (Number(t.end_half) < 2 * year || Number(t.start_half) > 2 * year + 1)) return;
      if (!t && year > config.currentSeason) return;
      const capValue = t ? (t.periods || []).reduce((sum,p) => [2 * year, 2 * year + 1].includes(Number(p.half)) ? sum + Number(p.amount || 0) : sum, 0) : Number(item.driver_value_m || 0);
      const remaining = t ? 'Hasta T' + Math.floor(t.end_half / 2) + (t.end_half % 2 === 0 ? ' · mitad' : ' · final') :
        (item.contract_end_label || (item.half_seasons_remaining == null ? 'Por definir' : item.half_seasons_remaining + ' medias temporadas'));
      const currentBase = t ? (t.periods || []).reduce((sum,p) => Number(p.half) >= 2 * year ? sum + Number(p.amount || 0) : sum, 0) : Number(item.driver_value_m || 0);
      const clause = t ? currentBase * 1.5 : item.buyout_clause_m;
      const paid = t ? t.paid_total_m : item.driver_value_m;
      const row = document.createElement('tr');
      row.innerHTML = `<td><strong>#${driver.race_number ?? '--'} ${driver.nickname || 'Piloto'}</strong></td><td>${money(paid)} M</td><td>${money(capValue)} M</td><td>${clause == null ? '—' : `${money(clause)} M`}</td><td>${remaining}</td>`;
      body.appendChild(row);
    });
    if (!body.children.length) body.innerHTML = '<tr><td colspan="5">No hay contratos vigentes en esta temporada.</td></tr>';
  }

  function setSponsorReviewMessage(text = '', type = '') {
    const el = document.getElementById('sponsorReviewMessage');
    if (!el) return;
    el.textContent = text;
    el.className = `sponsor-review-message${type ? ` ${type}` : ''}`;
  }

  async function requestObjectiveReview(item, button) {
    const ok = window.confirm(
      `¿Enviar este objetivo a revisión?\n\n#${item.sponsor_number} · ${item.name}\n${item.objective}\n\nEl Staff comprobará si está cumplido. El dinero solo se ingresará si Staff lo aprueba.`
    );
    if (!ok) return;

    button.disabled = true;
    button.textContent = 'ENVIANDO…';
    const { error } = await client.rpc('team_request_objective_review', {
      p_team_sponsor_id: item.id
    });

    if (error) {
      button.disabled = false;
      button.textContent = 'ENVIAR A REVISIÓN';
      setSponsorReviewMessage(error.message || 'No se pudo enviar el objetivo a revisión.', 'error');
      return;
    }

    item.review_status = 'pending';
    item.review_requested_at = new Date().toISOString();
    setSponsorReviewMessage('Objetivo enviado a Staff. Queda marcado como EN REVISIÓN hasta que sea aceptado o denegado.', 'success');
    renderSponsors(currentSponsors, 'hyperdrive', 'hyperdriveSponsors');
    renderSponsors(currentSponsors, 'academy', 'academySponsors');
  }

  function renderSponsors(items, division, targetId) {
    const target = document.getElementById(targetId);
    const rows = items.filter(item => item.division === division);
    target.innerHTML = rows.length ? '' : '<div class="empty-line">No hay sponsors activos.</div>';

    rows.forEach(item => {
      const underReview = !item.is_completed && item.review_status === 'pending';
      const el = document.createElement('div');
      el.className = `sponsor-item${item.is_completed ? ' completed' : ''}${underReview ? ' under-review' : ''}`;

      const stateClass = item.is_completed ? 'sponsor-complete' : underReview ? 'sponsor-reviewing' : '';
      const stateText = item.is_completed ? 'CUMPLIDO' : underReview ? 'EN REVISIÓN' : 'SIN CUMPLIR';

      el.innerHTML = `<div class="sponsor-item-top"><h3>#${item.sponsor_number} · ${item.name}</h3><span class="sponsor-reward">${money(item.effective_reward_m)} M</span></div><p>${item.objective}</p><div class="sponsor-meta"><span>Dificultad ${item.difficulty}/10</span><span class="${stateClass}">${stateText}</span></div>`;

      if (underReview) {
        const hint = document.createElement('p');
        hint.className = 'sponsor-review-hint';
        hint.textContent = 'Staff está comprobando este objetivo. Si lo deniega, volverá a quedar disponible para enviarlo de nuevo.';
        el.appendChild(hint);
      } else if (!item.is_completed && !previewMode) {
        const actions = document.createElement('div');
        actions.className = 'sponsor-actions';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sponsor-review-button';
        button.textContent = 'ENVIAR A REVISIÓN';
        button.addEventListener('click', () => requestObjectiveReview(item, button));
        actions.appendChild(button);
        el.appendChild(actions);
      }

      target.appendChild(el);
    });
  }

  function renderTransactions(items) {
    const body = document.getElementById('transactionsBody');
    body.innerHTML = '';
    if (!items.length) {
      body.innerHTML = '<tr><td colspan="4">No hay movimientos registrados.</td></tr>';
      return;
    }
    items.forEach(item => {
      const income = item.direction === 'income';
      const sign = income ? '+' : '−';
      const row = document.createElement('tr');
      for (const value of [date(item.transaction_date), item.description || 'Movimiento', item.category || '—']) {
        row.insertCell().textContent = value;
      }
      const amount = row.insertCell();
      amount.className = income ? 'money-positive' : 'money-negative';
      amount.textContent = sign + money(item.amount_m) + ' M';
      body.appendChild(row);
    });
  }

  const recentCount = 12;

  function bankTransactions(accountId) {
    return client.from('economic_transactions')
      .select('id, transaction_date, description, category, direction, amount_m, round_number, created_at')
      .eq('account_id', accountId)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
  }

  function showBankHistory(accountId, preview) {
    renderTransactions(preview.slice(0, recentCount));
    if (preview.length <= recentCount) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary-button';
    button.textContent = 'Ver todos los movimientos';
    button.setAttribute('aria-controls', 'transactionsBody');
    const table = document.getElementById('transactionsBody').closest('.table-wrap');
    table.after(button);

    button.addEventListener('click', async () => {
      button.disabled = true;
      button.textContent = 'Cargando movimientos…';
      try {
        const rows = [];
        const pageSize = 200;
        for (;;) {
          const { data, error } = await bankTransactions(accountId).range(rows.length, rows.length + pageSize - 1);
          if (error) throw error;
          if (!data.length) break;
          rows.push(...data);
        }
        renderTransactions(rows);
        button.remove();
      } catch (error) {
        console.error('Error al cargar el historial de la escudería:', error);
        button.textContent = 'Reintentar cargar todos los movimientos';
        button.disabled = false;
      }
    });
  }

  async function load() {
    const { data: { session } } = await client.auth.getSession();
    if (!session) {
      window.location.replace('index.html');
      return;
    }

    let teamId = null;
    let principal = null;

    if (previewMode) {
      const roleResponse = await client.from('user_roles')
        .select('id')
        .eq('user_id', session.user.id)
        .eq('role', 'admin')
        .limit(1);
      if (roleResponse.error || !(roleResponse.data || []).length) {
        return showError('Esta vista de comprobación está disponible únicamente para administradores.');
      }
      teamId = previewTeamId;
    } else {
      const principalResponse = await client
        .from('team_principals')
        .select('team_id, season_number, is_active, teams:team_id(id, name, slug)')
        .eq('user_id', session.user.id)
        .eq('season_number', config.rosterSeason ?? config.currentSeason)
        .eq('is_active', true)
        .maybeSingle();

      if (principalResponse.error) return showError('No se pudo comprobar tu acceso de Team Principal.');
      principal = principalResponse.data;
      if (!principal) return showError('Tu cuenta no tiene una escudería activa asignada como Team Principal en esta temporada.');
      teamId = principal.team_id;
    }

    const accountResponse = await client
      .from('team_accounts')
      .select('id, team_id, season_number, opening_balance_m, salary_cap_m, is_active, teams:team_id(name, slug)')
      .eq('team_id', teamId)
      .eq('season_number', config.currentSeason)
      .eq('is_active', true)
      .maybeSingle();

    if (accountResponse.error || !accountResponse.data) return showError('No se pudo cargar la cuenta económica de esta escudería.');
    const account = accountResponse.data;

    const allAccounts = await client.from('team_accounts').select('id').eq('team_id', teamId);
    if (allAccounts.error) return showError('No se pudieron cargar las cuentas de la escudería.');
    const accountIds = (allAccounts.data || []).map(item => item.id);
    const [financeResponse, rosterResponse, contractsResponse, termsResponse, sponsorsResponse, transactionsResponse] = await Promise.all([
      client.from('team_financial_summary').select('*').eq('team_account_id', account.id).maybeSingle(),
      client.from('season_roster').select('division, roster_status, start_round, end_round, drivers:driver_id(id, nickname, race_number)').eq('team_id', teamId).eq('season_number', config.rosterSeason ?? config.currentSeason).eq('is_active', true),
      client.from('driver_contracts').select('id, driver_value_m, buyout_clause_m, half_seasons_remaining, contract_start_label, contract_end_label, status, is_team_principal_contract, drivers:driver_id(id, nickname, race_number)').in('team_account_id', accountIds).eq('status', 'active'),
      client.from('contract_terms').select('contract_id, start_half, end_half, periods, paid_total_m'),
      client.from('team_sponsor_rewards').select('id, division, sponsor_number, name, objective, difficulty, effective_reward_m, is_completed, completed_at, is_active, review_status, review_requested_at').eq('team_account_id', account.id).eq('is_active', true).order('division').order('sponsor_number'),
      bankTransactions(account.id).limit(recentCount + 1)
    ]);

    const responses = [financeResponse, rosterResponse, contractsResponse, termsResponse, sponsorsResponse, transactionsResponse];
    const failed = responses.find(response => response.error);
    if (failed) {
      console.error('Team Principal module error:', failed.error);
      return showError('La sesión está activa, pero no se pudieron cargar todos los datos de la escudería.');
    }

    const finance = financeResponse.data || {};
    const roster = rosterResponse.data || [];
    const sponsors = sponsorsResponse.data || [];
    currentSponsors = sponsors;
    const teamName = account.teams?.name || principal?.teams?.name || 'Escudería';
    document.getElementById('teamPageTitle').textContent = teamName;
    document.getElementById('teamName').textContent = teamName;
    document.getElementById('teamStatus').textContent = account.is_active ? 'ACTIVA' : 'INACTIVA';
    configurePreviewUi(teamName);

    document.getElementById('currentBalance').textContent = money(finance.net_balance_m ?? finance.current_balance_m);
    document.getElementById('totalIncome').textContent = money(finance.total_income_m);
    document.getElementById('totalExpense').textContent = money(finance.total_expense_m);
    document.getElementById('seasonProfit').textContent = money(finance.season_profit_m);
    document.getElementById('contractValue').textContent = `${money(finance.planning_active_contract_value_m ?? finance.active_contract_value_m)} M`;
    document.getElementById('salaryCap').textContent = `${money(finance.planning_salary_cap_m || finance.salary_cap_m || account.salary_cap_m)} M`;
    document.getElementById('pendingSponsors').textContent = money(finance.pending_sponsor_reward_m);
    document.getElementById('fairPlayCharge').textContent = `${money(finance.fair_play_charge_m)} M`;
    document.getElementById('luxuryTax').textContent = `${money(finance.luxury_tax_m)} M`;

    const cap = Number(finance.planning_salary_cap_m || finance.salary_cap_m || account.salary_cap_m || 500);
    const contracts = Number(finance.planning_active_contract_value_m ?? finance.active_contract_value_m ?? 0);
    const percent = Math.max(0, Math.min(100, (contracts / cap) * 100));
    document.getElementById('capMeterFill').style.width = `${percent}%`;
    const available = cap - contracts;
    document.getElementById('capStatus').textContent = available >= 0 ? `${money(available)} M disponibles antes de alcanzar el límite.` : `${money(Math.abs(available))} M por encima del límite.`;

    const capSeason = Number(finance.planning_season_number ?? config.currentSeason);
    if (document.getElementById('capSeasonLabel')) document.getElementById('capSeasonLabel').textContent = `SALARY CAP T${capSeason}`;
    if (document.getElementById('capUsageLabel')) document.getElementById('capUsageLabel').textContent = `CAP UTILIZADO T${capSeason}`;
    if (document.getElementById('capMarginLabel')) document.getElementById('capMarginLabel').textContent = `MARGEN SALARY CAP T${capSeason}`;
    if (document.getElementById('contractSeasonLabel')) document.getElementById('contractSeasonLabel').textContent = `Contratos vigentes · T${capSeason}`;
    if (document.getElementById('contractCapLabel')) document.getElementById('contractCapLabel').textContent = `Cap T${capSeason}`;
    renderManagement(finance, roster, sponsors, account);
    const ownerDrivers = new Set((contractsResponse.data || []).filter(c=>c.is_team_principal_contract).map(c=>c.drivers?.id).filter(Boolean));
    const ownerAssignment = await client.from('team_principals').select('user_id').eq('team_id', teamId).eq('season_number', config.rosterSeason ?? config.currentSeason).eq('is_active',true).maybeSingle();
    if (ownerAssignment.data?.user_id) {
      const ownerProfile = await client.from('profiles').select('driver_id').eq('id',ownerAssignment.data.user_id).maybeSingle();
      if (ownerProfile.data?.driver_id) ownerDrivers.add(ownerProfile.data.driver_id);
    }
    renderRoster(roster, 'hyperdrive', 'hyperdriveRoster', ownerDrivers);
    renderRoster(roster, 'academy', 'academyRoster', ownerDrivers);
    renderContracts((contractsResponse.data || []).filter(c=>!c.is_team_principal_contract), termsResponse.data || [], capSeason);
    renderSponsors(sponsors, 'hyperdrive', 'hyperdriveSponsors');
    renderSponsors(sponsors, 'academy', 'academySponsors');
    showBankHistory(account.id, transactionsResponse.data || []);

    loadingPanel.classList.add('is-hidden');
    errorPanel.classList.add('is-hidden');
    teamContent.classList.remove('is-hidden');
  }

  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    await client.auth.signOut();
    window.location.replace('index.html');
  });

  load();
})();