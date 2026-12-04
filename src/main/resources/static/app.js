const statuses = [
  { value: 'TODO', label: 'To do', icon: '◷' },
  { value: 'IN_PROGRESS', label: 'In progress', icon: '◒' },
  { value: 'DONE', label: 'Done', icon: '✓' }
];
const priorityNames = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
function storageKey() {
  return sampleMode ? 'taskline.tasks.v1' : 'taskline.tasks.v1:' + account.email;
}
const byId = id => document.getElementById(id);
const dialog = byId('editor');
const form = byId('task-form');
const fields = form.elements;
const viewButtons = document.querySelectorAll('[data-view]');
let tasks = [];
let view = 'board';
let editingId = null;
let busy = false;
let draggedId = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sampleTasks() {
  const examples = [
    ['Outline the project report', 'Draft the objectives, approach, and expected outcomes.', 'TODO', 'HIGH', 2],
    ['Prepare the demo checklist', 'List the task flows to walk through during the demo.', 'TODO', 'MEDIUM', 4],
    ['Collect presentation references', 'Gather screenshots and examples for the slides.', 'TODO', 'LOW', 6],
    ['Build the task board', 'Finish the three board columns and task editor.', 'IN_PROGRESS', 'HIGH', 1],
    ['Verify the REST endpoints', 'Check create, update, and delete with sample requests.', 'IN_PROGRESS', 'MEDIUM', 3],
    ['Set up the Maven project', 'Add Spring Boot, Hibernate, and the H2 database.', 'DONE', 'LOW', null],
    ['Sketch the board layout', 'Decide where search, filters, and task counts belong.', 'DONE', 'MEDIUM', null]
  ];
  return examples.map(([title, description, status, priority, days], index) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return { id: index + 1, title, description, status, priority, dueDate: days === null ? null : dateKey(date) };
  });
}

function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
}

async function request(method, id, body) {
  const path = id === null ? '/api/tasks' : '/api/tasks/' + id;
  const options = { method };
  if (body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch(path, options);
  if (!response.ok) throw new Error('The server could not complete the request (' + response.status + ').');
  if (response.status !== 204) return response.json();
}

async function loadTasks() {
  if (!DEMO) return request('GET', null);
  const stored = localStorage.getItem(storageKey());
  if (stored !== null) return JSON.parse(stored);
  const examples = sampleMode ? sampleTasks() : [];
  localStorage.setItem(storageKey(), JSON.stringify(examples));
  return examples;
}

async function saveTask(id, input) {
  let saved;
  if (DEMO) {
    saved = { ...input, id: id ?? crypto.randomUUID() };
  } else {
    saved = await request(id === null ? 'POST' : 'PUT', id, input);
  }
  const next = id === null ? [saved, ...tasks] : tasks.map(task => task.id === id ? saved : task);
  if (DEMO) localStorage.setItem(storageKey(), JSON.stringify(next));
  tasks = next;
}

async function deleteTask(id) {
  const next = tasks.filter(task => task.id !== id);
  if (DEMO) localStorage.setItem(storageKey(), JSON.stringify(next));
  else await request('DELETE', id);
  tasks = next;
}

function showMessage(node, message = '') {
  node.textContent = message;
  node.hidden = !message;
}

function renderStats() {
  const groups = [{ value: 'ALL', label: 'Total tasks', icon: '▤' }, ...statuses];
  const stats = groups.map(group => {
    const total = group.value === 'ALL' ? tasks.length : tasks.filter(task => task.status === group.value).length;
    const stat = element('div', 'stat ' + group.value.toLowerCase());
    const icon = element('span', 'stat-icon', group.icon);
    icon.setAttribute('aria-hidden', 'true');
    const info = element('div', '');
    info.append(element('span', 'label', group.label), element('strong', '', total));
    stat.append(icon, info);
    return stat;
  });
  byId('stats').replaceChildren(...stats);
}

function taskCard(task) {
  const card = element('button', 'card');
  card.type = 'button';
  card.append(element('span', 'badge ' + task.priority.toLowerCase(), priorityNames[task.priority]));
  if (view !== 'board') {
    const status = statuses.find(item => item.value === task.status);
    card.append(element('span', 'badge status-badge ' + task.status.toLowerCase(), status.label));
  }
  card.append(element('span', 'card-title', task.title));
  if (task.nextStep) card.append(element('span', 'card-next', 'Next step · ' + task.nextStep));
  if (task.description) card.append(element('span', 'card-description', task.description));
  if (task.dueDate) {
    const overdue = task.status !== 'DONE' && task.dueDate < dateKey(new Date());
    const date = new Date(task.dueDate + 'T00:00:00').toLocaleDateString(undefined, {
      day: 'numeric', month: 'short', year: 'numeric'
    });
    card.append(element('span', 'card-date' + (overdue ? ' overdue' : ''), (overdue ? 'Overdue · ' : 'Due ') + date));
  }
  card.addEventListener('click', () => openEditor(task));
  if (view === 'board') {
    card.draggable = true;
    card.addEventListener('dragstart', event => {
      draggedId = task.id;
      event.dataTransfer.setData('text/plain', String(task.id));
      event.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      draggedId = null;
      document.querySelectorAll('.drag-over').forEach(column => column.classList.remove('drag-over'));
    });
  }
  return card;
}

function columnFor(status, visibleTasks, filtering) {
  const column = element('section', 'column ' + status.value.toLowerCase());
  const heading = element('div', 'column-heading');
  const dot = element('span', 'dot');
  dot.setAttribute('aria-hidden', 'true');
  const add = element('button', 'icon-button', '+');
  add.setAttribute('aria-label', 'Add task to ' + status.label);
  add.addEventListener('click', () => openEditor(null, status.value));
  heading.append(dot, element('h2', '', status.label), element('span', 'count', visibleTasks.length), add);
  const cards = element('div', 'cards');
  cards.append(...visibleTasks.map(taskCard));
  if (!visibleTasks.length) cards.append(element('p', 'empty', filtering ? 'No matching tasks' : 'No tasks yet'));
  const addInline = element('button', 'add-inline', '+ Add task');
  addInline.addEventListener('click', () => openEditor(null, status.value));
  column.append(heading, cards, addInline);
  column.addEventListener('dragover', event => {
    if (draggedId === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    column.classList.add('drag-over');
  });
  column.addEventListener('dragleave', event => {
    if (!column.contains(event.relatedTarget)) column.classList.remove('drag-over');
  });
  column.addEventListener('drop', event => {
    event.preventDefault();
    column.classList.remove('drag-over');
    const task = tasks.find(item => item.id === draggedId);
    if (task && task.status !== status.value) {
      applyChange(() => saveTask(task.id, { ...task, status: status.value }), false);
    }
  });
  return column;
}

function render() {
  const todayView = view === 'today';
  byId('profile-page').hidden = view !== 'profile';
  byId('task-page').hidden = view === 'profile';
  byId('today-panel').hidden = byId('due-heading').hidden = !todayView;
  byId('stats').hidden = byId('toolbar').hidden = todayView;
  const title = { today: 'Today', profile: 'Profile', board: 'My tasks', list: 'All tasks' }[view];
  byId('section-name').textContent = byId('view-title').textContent = title;
  byId('view-description').textContent = todayView
    ? 'Pick the next step and give it your attention.'
    : 'Plan your work and track what gets done.';
  renderStats();
  const query = byId('search').value.trim().toLowerCase();
  const priority = byId('priority-filter').value;
  const visible = tasks.filter(task => {
    const matchesText = (task.title + ' ' + task.description).toLowerCase().includes(query);
    return matchesText && (!priority || task.priority === priority);
  });
  const area = byId('tasks');
  area.className = view;
  if (todayView) {
    renderToday(area);
  } else if (view === 'board') {
    area.replaceChildren(...statuses.map(status => columnFor(
      status, visible.filter(task => task.status === status.value), Boolean(query || priority)
    )));
  } else {
    area.replaceChildren(...visible.map(taskCard));
    if (!visible.length) area.append(element('p', 'empty', query || priority ? 'No matching tasks' : 'No tasks yet'));
  }
  viewButtons.forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active);
  });
}

function openEditor(task, status = 'TODO') {
  if (busy) return;
  editingId = task?.id ?? null;
  byId('dialog-title').textContent = task ? 'Edit task' : 'New task';
  byId('delete-task').hidden = !task;
  fields.title.value = task?.title ?? '';
  fields.description.value = task?.description ?? '';
  fields.nextStep.value = task?.nextStep ?? '';
  fields.status.value = task?.status ?? status;
  fields.priority.value = task?.priority ?? 'MEDIUM';
  fields.dueDate.value = task?.dueDate ?? '';
  showMessage(byId('form-error'));
  dialog.showModal();
  fields.title.focus();
}

async function applyChange(change, fromEditor) {
  if (busy) return;
  const message = byId(fromEditor ? 'form-error' : 'notice');
  busy = true;
  const buttons = form.querySelectorAll('button');
  buttons.forEach(button => { button.disabled = true; });
  showMessage(message);
  try {
    await change();
    showMessage(byId('notice'));
    if (fromEditor) dialog.close();
    render();
  } catch (error) {
    showMessage(message, error.message || 'Could not save your changes.');
  } finally {
    busy = false;
    buttons.forEach(button => { button.disabled = false; });
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const input = {
    title: fields.title.value.trim(),
    description: fields.description.value.trim(),
    nextStep: fields.nextStep.value.trim(),
    status: fields.status.value,
    priority: fields.priority.value,
    dueDate: fields.dueDate.value || null
  };
  if (!input.title) {
    showMessage(byId('form-error'), 'Enter a task title.');
    fields.title.focus();
    return;
  }
  applyChange(() => saveTask(editingId, input), true);
});
byId('delete-task').addEventListener('click', () => {
  if (window.confirm('Delete this task?')) applyChange(() => deleteTask(editingId), true);
});
byId('close-editor').addEventListener('click', () => dialog.close());
byId('cancel').addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
byId('new-task').addEventListener('click', () => openEditor(null));
byId('search').addEventListener('input', render);
byId('priority-filter').addEventListener('change', render);
viewButtons.forEach(button => button.addEventListener('click', () => {
  view = button.dataset.view;
  render();
}));

let timerEnd = null;
let timerPaused = false;
let remaining = 25 * 60;
let focusTaskId = null;

function renderToday(area) {
  const today = dateKey(new Date());
  const priorityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  const pending = tasks.filter(task => task.status !== 'DONE').sort((first, second) => {
    const urgency = task => task.dueDate && task.dueDate <= today ? 0 : 1;
    return urgency(first) - urgency(second) ||
      priorityRank[first.priority] - priorityRank[second.priority] ||
      (first.dueDate ?? '9999').localeCompare(second.dueDate ?? '9999');
  });
  const recommendation = byId('recommendation');
  recommendation.replaceChildren();
  const next = pending[0];
  if (next) {
    const edit = element('button', 'secondary', 'Open task');
    edit.addEventListener('click', () => openEditor(next));
    const focus = element('button', 'primary', 'Focus on this task');
    focus.addEventListener('click', () => {
      if (focusTaskId === next.id && (timerEnd || timerPaused)) {
        byId('timer-toggle').focus();
        return;
      }
      if ((timerEnd || timerPaused) && !window.confirm('Replace your current focus session?')) return;
      resetTimer();
      focusTaskId = next.id;
      startTimer();
    });
    const actions = element('div', 'profile-actions');
    actions.append(focus, edit);
    recommendation.append(
      element('span', 'badge ' + next.priority.toLowerCase(), priorityNames[next.priority] + ' priority'),
      element('h3', '', next.title),
      element('p', '', next.nextStep || 'Open this task to write your next small step.'),
      actions
    );
  } else {
    recommendation.append(element('p', '', 'You’re all caught up. Add a task when you have something to work on.'));
  }
  area.className = 'list';
  const due = pending.filter(task => task.dueDate && task.dueDate <= today);
  area.replaceChildren(...due.map(taskCard));
  if (!due.length) area.append(element('p', 'empty', 'Nothing due today or overdue.'));
  byId('focus-task').textContent = tasks.find(task => task.id === focusTaskId)?.title ?? 'Start a timed session whenever you’re ready.';
}

function updateTimer() {
  if (timerEnd !== null) {
    remaining = Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000));
    if (remaining === 0) {
      timerEnd = null;
      showMessage(byId('timer-feedback'), 'Focus session complete.');
    }
  }
  byId('timer-value').textContent = [Math.floor(remaining / 60), remaining % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
  byId('timer-toggle').textContent = timerEnd ? 'Pause' : timerPaused ? 'Resume' : 'Start';
}

function resetTimer() {
  timerEnd = null;
  timerPaused = false;
  focusTaskId = null;
  remaining = (account?.focusMinutes ?? 25) * 60;
  byId('focus-task').textContent = 'Start a timed session whenever you’re ready.';
  showMessage(byId('timer-feedback'));
  updateTimer();
}

function startTimer() {
  if (remaining === 0) remaining = account.focusMinutes * 60;
  timerPaused = false;
  timerEnd = Date.now() + remaining * 1000;
  byId('focus-task').textContent = tasks.find(task => task.id === focusTaskId)?.title ?? 'General focus session';
  showMessage(byId('timer-feedback'));
  updateTimer();
}

byId('timer-toggle').addEventListener('click', () => {
  if (timerEnd) {
    updateTimer();
    timerPaused = remaining > 0;
    timerEnd = null;
    updateTimer();
  } else {
    startTimer();
  }
});
byId('timer-reset').addEventListener('click', resetTimer);
setInterval(() => { if (timerEnd) updateTimer(); }, 250);
