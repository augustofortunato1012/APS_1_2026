const ordersEndpoint = '/api/service-orders';
const orderStatuses = {
  open: 'Aberta', in_progress: 'Em andamento', completed: 'Concluída', cancelled: 'Cancelada',
};
const orderCurrency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const vehicleLabel = vehicle => vehicle
  ? `${vehicle.brand} ${vehicle.model} · ${vehicle.license_plate}`
  : 'Veículo indisponível';

async function renderOrders() {
  const content = document.getElementById('content');
  content.innerHTML = `
    <section class="page-header"><h2>Atendimentos da oficina</h2>
      <button class="button primary" type="button" disabled>Nova ordem</button></section>
    <section class="panel table-panel" aria-label="Ordens cadastradas">
      <p class="empty-state" role="status">Carregando ordens…</p>
    </section>`;
  const section = content.querySelector('.table-panel');
  try {
    const [orders, availableVehicles] = await Promise.all([
      apiRequest(ordersEndpoint), apiRequest('/api/vehicles'),
    ]);
    if (!section.isConnected) return;
    const byId = new Map(availableVehicles.map(vehicle => [vehicle.id, vehicle]));
    const newButton = content.querySelector('.page-header button');
    newButton.disabled = !availableVehicles.length;
    newButton.addEventListener('click', () => openOrderDialog('create', availableVehicles));
    section.innerHTML = `<div class="table-wrap"><table><thead><tr>
      <th>Descrição</th><th>Veículo</th><th>Valor</th><th>Status</th><th>Ações</th>
      </tr></thead><tbody>${orders.map(order => `<tr>
        <td>${escapeHtml(order.description)}</td>
        <td>${escapeHtml(vehicleLabel(byId.get(order.vehicle_id)))}</td>
        <td>${orderCurrency.format(order.amount_cents / 100)}</td>
        <td>${escapeHtml(orderStatuses[order.status] ?? order.status)}</td>
        <td><div class="table-actions">
          <button class="button secondary" data-order-action="view" data-order-id="${escapeHtml(order.id)}">Ver</button>
          <button class="button secondary" data-order-action="edit" data-order-id="${escapeHtml(order.id)}">Editar</button>
          <button class="button secondary" data-order-action="delete" data-order-id="${escapeHtml(order.id)}">Excluir</button>
        </div></td></tr>`).join('') || `<tr><td colspan="5">${availableVehicles.length
          ? 'Nenhuma ordem cadastrada.' : 'Cadastre um veículo antes de abrir uma ordem.'}</td></tr>`}
      </tbody></table></div>`;
    section.addEventListener('click', async event => {
      const button = event.target.closest('[data-order-action]');
      if (!button || button.disabled) return;
      button.disabled = true;
      try {
        const order = await apiRequest(`${ordersEndpoint}/${encodeURIComponent(button.dataset.orderId)}`);
        if (section.isConnected) openOrderDialog(button.dataset.orderAction, availableVehicles, order);
      } catch (error) {
        showToast(error.message, 'error');
      } finally {
        button.disabled = false;
      }
    });
  } catch (error) {
    if (!section.isConnected) return;
    section.innerHTML = `<div class="empty-state"><p>${escapeHtml(error.message)}</p>
      <button class="button secondary" type="button">Tentar novamente</button></div>`;
    section.querySelector('button').addEventListener('click', renderOrders);
  }
}

function openOrderDialog(mode, availableVehicles, order) {
  const dialog = document.createElement('dialog');
  const reading = mode === 'view';
  const deleting = mode === 'delete';
  const locked = order?.status === 'completed' || order?.status === 'cancelled';
  const title = { create: 'Nova ordem', edit: 'Editar ordem', view: 'Detalhes da ordem', delete: 'Excluir ordem?' }[mode];
  dialog.setAttribute('aria-labelledby', 'order-dialog-title');
  dialog.innerHTML = `<div class="modal-header"><h2 id="order-dialog-title">${title}</h2></div>
    <form class="modal-form">
      ${deleting ? `<p>Excluir a ordem “${escapeHtml(order.description)}”?</p>` : `
        <div class="form-grid">
          <label class="form-field full-width">Veículo<select name="vehicle" required ${reading ? 'disabled' : ''}>
            <option value="">Selecione um veículo</option>
            ${availableVehicles.map(vehicle => `<option value="${escapeHtml(vehicle.id)}" ${vehicle.id === order?.vehicle_id ? 'selected' : ''}>${escapeHtml(vehicleLabel(vehicle))}</option>`).join('')}
          </select></label>
          <label class="form-field full-width">Descrição<input name="description" required maxlength="500" value="${escapeHtml(order?.description ?? '')}" ${reading ? 'readonly' : ''}></label>
          <label class="form-field">Valor em reais<input name="amount" type="number" min="0" max="21474836.47" step="0.01" required value="${((order?.amount_cents ?? 0) / 100).toFixed(2)}" ${reading ? 'readonly' : ''}></label>
          <label class="form-field">Status<select name="status" ${reading || locked ? 'disabled' : ''}>
            ${Object.entries(orderStatuses).map(([key, label]) => `<option value="${key}" ${key === (order?.status ?? 'open') ? 'selected' : ''}>${label}</option>`).join('')}
          </select></label>
        </div>`}
      <p class="form-error" role="alert" hidden></p>
      <div class="modal-actions">
        <button class="button secondary" type="button" data-close>${reading ? 'Fechar' : 'Cancelar'}</button>
        ${reading ? '' : `<button class="button ${deleting ? 'danger' : 'primary'}" type="submit">${deleting ? 'Confirmar exclusão' : 'Salvar ordem'}</button>`}
      </div>
    </form>`;
  document.body.append(dialog);
  const closeButton = dialog.querySelector('[data-close]');
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
  dialog.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    if (reading) return;
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    const errorBox = form.querySelector('.form-error');
    submit.disabled = true;
    closeButton.disabled = true;
    errorBox.hidden = true;
    const data = new FormData(form);
    const body = deleting ? undefined : JSON.stringify({
      vehicle_id: data.get('vehicle'),
      description: data.get('description'),
      amount_cents: Math.round(Number(data.get('amount')) * 100),
      status: locked ? order.status : data.get('status'),
    });
    try {
      const path = order ? `${ordersEndpoint}/${encodeURIComponent(order.id)}` : ordersEndpoint;
      await apiRequest(path, { method: deleting ? 'DELETE' : order ? 'PUT' : 'POST', body });
      dialog.close();
      showToast(deleting ? 'Ordem excluída.' : 'Ordem salva.');
      if (getRouteData().route === 'orders') renderOrders();
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
      submit.disabled = false;
      closeButton.disabled = false;
    }
  });
}
