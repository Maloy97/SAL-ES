const $ = (id) => document.getElementById(id);
const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const modalities = ['Pilates', 'Natação', 'Hidroginástica', 'Beach tennis', 'Tênis de mesa', 'Vôlei masculino', 'Vôlei feminino', 'Peteca', 'Futsal masculino', 'Futsal feminino'];
const field = (key, label, type = 'text') => ({ key, label, type });
const choice = (key, label, options) => ({ key, label, options });
const ref = (key, label, source) => ({ key, label, source });
const student = ref('student', 'Aluno', 'students');
const group = ref('group', 'Turma', 'groups');
const date = field('date', 'Data', 'date');
const from = field('from', 'Início', 'time');
const to = field('to', 'Fim', 'time');

const sections = {
  groups: ['Agenda de aulas', 'Cadastre turmas e consulte a ocupação semanal dos espaços.', [
    field('name', 'Turma'), choice('modality', 'Modalidade', modalities),
    field('teacher', 'Professor'), field('space', 'Espaço'), choice('day', 'Dia da semana', days), from, to,
  ]],
  students: ['Alunos', 'Cadastre alunos sócios e não sócios.', [
    field('name', 'Nome'), choice('kind', 'Vínculo', ['Sócio', 'Não sócio']),
  ]],
  enrollments: ['Matrículas', 'Vincule os alunos às suas turmas.', [student, group]],
  attendance: ['Frequência', 'Registre presenças e faltas por turma e data.', [
    group, student, date, choice('result', 'Situação', ['Presente', 'Falta']),
  ]],
  access: ['Portaria', 'Consulte os horários autorizados de alunos não sócios e registre entradas.', [
    student, group, date, field('time', 'Hora de entrada', 'time'),
  ]],
  finance: ['Financeiro', 'Acompanhe os lançamentos das atividades com cobrança.', [
    field('name', 'Descrição'), group, date, field('amount', 'Valor em reais', 'number'),
    choice('result', 'Situação', ['Pendente', 'Pago']),
  ]],
  social: ['Atendimentos sociais', 'Registre os atendimentos vinculados às turmas.', [
    student, group, date, field('name', 'Descrição do atendimento'),
  ]],
  contracts: ['Contratos', 'Acompanhe as vigências dos contratos com professores ou parceiros.', [
    field('name', 'Professor ou parceiro'), choice('modality', 'Modalidade', modalities),
    field('start', 'Início da vigência', 'date'), field('end', 'Fim da vigência', 'date'),
  ]],
};

const storageKey = 'clube-araxa-esportes-v1';
let data = Object.fromEntries(Object.keys(sections).map((key) => [key, []]));
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) data = { ...data, ...saved };
} catch {
  $('status').textContent = 'Não foi possível carregar os registros deste navegador.';
}
let page = 'groups';
let editingId;

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, action) {
  const node = element('button', text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function caption(def, value) {
  if (def.source) return data[def.source].find((row) => row.id === value)?.name ?? '—';
  if (def.type === 'date') return value.split('-').reverse().join('/');
  if (def.type === 'number') return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return value;
}

function filter() {
  const search = element('input');
  search.type = 'search';
  search.placeholder = page === 'access' ? 'Buscar aluno não sócio' : 'Buscar registros';
  search.setAttribute('aria-label', search.placeholder);
  search.addEventListener('input', renderRecords);
  const filters = [search];
  if (page === 'groups') {
    const spaces = [...new Set(data.groups.map((row) => row.space))].sort();
    const select = element('select');
    select.setAttribute('aria-label', 'Espaço esportivo');
    select.append(new Option('Todos os espaços', ''), ...spaces.map((space) => new Option(space, space)));
    select.addEventListener('change', renderRecords);
    filters.push(select);
  }
  $('filters').replaceChildren(...filters);
}

function renderRecords() {
  const defs = sections[page][2];
  const query = $('filters').querySelector('input').value.trim().toLocaleLowerCase('pt-BR');
  const space = $('filters').querySelector('select')?.value;
  const rows = data[page].filter((row) =>
    (!space || row.space === space) &&
    defs.some((def) => caption(def, row[def.key]).toLocaleLowerCase('pt-BR').includes(query)));
  if (page === 'groups') rows.sort((a, b) => days.indexOf(a.day) - days.indexOf(b.day) || a.from.localeCompare(b.from));
  const records = $('records');
  records.replaceChildren();
  if (page === 'access') {
    const schedule = data.enrollments.flatMap((row) => {
      const pupil = data.students.find((item) => item.id === row.student);
      const lesson = data.groups.find((item) => item.id === row.group);
      if (pupil?.kind !== 'Não sócio' || !lesson || !pupil.name.toLocaleLowerCase('pt-BR').includes(query)) return [];
      return [element('li', `${pupil.name} · ${lesson.name} · ${lesson.day}, ${lesson.from}–${lesson.to}`)];
    });
    if (schedule.length) {
      const list = element('ul');
      list.append(...schedule);
      records.append(list);
    } else {
      records.append(element('p', 'Nenhum horário autorizado encontrado.'));
    }
  }
  if (!rows.length) {
    const empty = element('p', 'Nenhum registro encontrado.');
    empty.className = 'empty';
    records.append(empty);
    return;
  }
  const table = element('table');
  const head = table.createTHead().insertRow();
  for (const label of [...defs.map((def) => def.label), 'Ações']) {
    const cell = element('th', label);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const def of defs) line.insertCell().textContent = caption(def, row[def.key]);
    line.insertCell().append(button('Editar', () => openEditor(row)));
  }
  records.append(table);
}

function showPage(key) {
  page = key;
  const [title, description] = sections[page];
  $('title').textContent = title;
  $('description').textContent = description;
  $('status').textContent = '';
  $('nav').replaceChildren(...Object.entries(sections).map(([key, [label]]) => {
    const link = button(label, () => showPage(key));
    if (key === page) link.setAttribute('aria-current', 'page');
    return link;
  }));
  filter();
  renderRecords();
}

function openEditor(row) {
  editingId = row?.id;
  $('form-title').textContent = row ? 'Editar registro' : 'Adicionar registro';
  $('error').textContent = '';
  $('fields').replaceChildren();
  for (const def of sections[page][2]) {
    const label = element('label', def.label);
    const input = element(def.options || def.source ? 'select' : 'input');
    input.name = def.key;
    input.required = true;
    if (def.options || def.source) {
      input.add(new Option('Selecione', ''));
      const options = def.source ? data[def.source] : def.options.map((value) => ({ id: value, name: value }));
      for (const option of options) input.add(new Option(option.name, option.id));
    } else {
      input.type = def.type;
      if (def.type === 'number') {
        input.min = '0';
        input.step = '0.01';
      }
    }
    if (row) input.value = row[def.key];
    label.append(input);
    $('fields').append(label);
  }
  $('editor').showModal();
}

const normalized = (text) => text.toLocaleLowerCase('pt-BR');
const enrolled = (row) => data.enrollments.some((item) => item.student === row.student && item.group === row.group);
const scheduled = (row, lesson) => days[new Date(row.date + 'T12:00:00').getDay()] === lesson.day;

function validate(row) {
  if (Object.values(row).some((value) => value === '')) return 'Preencha todos os campos.';
  const duplicate = (...keys) => data[page].some((item) => item.id !== row.id && keys.every((key) => item[key] === row[key]));
  if (page === 'groups') {
    if (row.from >= row.to) return 'O fim da aula precisa ser após o início.';
    const clash = data.groups.some((item) => item.id !== row.id && item.day === row.day &&
      normalized(item.space) === normalized(row.space) && row.from < item.to && item.from < row.to);
    if (clash) return 'Esse espaço já está ocupado em parte desse horário.';
  }
  if (page === 'enrollments' && duplicate('student', 'group')) return 'Esse aluno já está matriculado na turma.';
  if (page === 'attendance' || page === 'access') {
    if (!enrolled(row)) return 'Matricule o aluno nessa turma antes de registrar.';
    const lesson = data.groups.find((item) => item.id === row.group);
    if (!scheduled(row, lesson)) return 'Nessa data, a turma não tem aula prevista.';
    if (page === 'attendance' && duplicate('student', 'group', 'date')) return 'Já existe uma chamada para esse aluno nesta data.';
    if (page === 'access') {
      const pupil = data.students.find((item) => item.id === row.student);
      if (pupil.kind !== 'Não sócio') return 'Este controle registra apenas a entrada de não sócios.';
      if (row.time < lesson.from || row.time > lesson.to) return 'Horário fora da aula cadastrada para o aluno.';
    }
  }
  if (page === 'contracts' && row.start > row.end) return 'A vigência termina antes da data de início.';
  return '';
}

$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]));
  const row = { ...fields, id: editingId ?? crypto.randomUUID() };
  const problem = validate(row);
  if (problem) {
    $('error').textContent = problem;
    return;
  }

  const rows = editingId ? data[page].map((item) => item.id === editingId ? row : item) : [...data[page], row];
  const next = { ...data, [page]: rows };
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    $('error').textContent = 'Não foi possível salvar no navegador.';
    return;
  }
  data = next;
  $('editor').close();
  showPage(page);
  $('status').textContent = 'Registro salvo.';
});
$('add').addEventListener('click', () => openEditor());
for (const id of ['cancel', 'close']) $(id).addEventListener('click', () => $('editor').close());
showPage(page);
