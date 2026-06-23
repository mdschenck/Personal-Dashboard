const TodosModule = (() => {
  const STORAGE_KEY = 'dashboard_todos';
  const CELEBRATE_GIFS = ['/images/celebrate-1.gif', '/images/celebrate-2.gif'];

  let todos = [];

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }

  function load() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      todos = stored ? JSON.parse(stored) : [];
    } catch {
      todos = [];
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(text));
    return div.innerHTML;
  }

  function render() {
    const list = document.getElementById('todo-list');
    const empty = document.getElementById('todo-empty');

    if (todos.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
      return;
    }

    empty.style.display = 'none';
    list.innerHTML = todos.map((todo, index) => `
      <li class="todo-item ${todo.completed ? 'completed' : ''}" data-index="${index}">
        <div class="todo-item-top">
          <input
            type="checkbox"
            ${todo.completed ? 'checked' : ''}
            data-action="toggle"
            data-index="${index}"
          />
          <span class="todo-text">${escapeHtml(todo.text)}</span>
          <button class="todo-delete" data-action="delete" data-index="${index}" title="Delete">✕</button>
        </div>
        <textarea
          class="todo-notes"
          data-action="notes"
          data-index="${index}"
          placeholder="Notes..."
          rows="2"
          maxlength="300"
        ></textarea>
      </li>
    `).join('');

    // Set textarea values after render to avoid HTML-encoding issues
    document.querySelectorAll('.todo-notes').forEach((el, i) => {
      el.value = todos[i].notes || '';
    });
  }

  function addTodo(text) {
    if (!text.trim()) return;
    todos.push({ text: text.trim(), completed: false, notes: '' });
    save();
    render();
  }

  function showCelebration(type) {
    if (type === 'alldone') {
      const el = document.getElementById('todo-celebrate-alldone');
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
      el.addEventListener('animationend', () => el.classList.remove('show'), { once: true });
    } else {
      const el = document.getElementById('todo-celebrate');
      const img = document.getElementById('todo-celebrate-gif');
      const gif = CELEBRATE_GIFS[Math.floor(Math.random() * CELEBRATE_GIFS.length)];
      img.src = '';
      img.src = gif;
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
      el.addEventListener('animationend', () => el.classList.remove('show'), { once: true });
    }
  }

  function toggleTodo(index) {
    todos[index].completed = !todos[index].completed;
    save();
    render();

    if (todos[index].completed) {
      const allDone = todos.length > 0 && todos.every(t => t.completed);
      showCelebration('single');
      if (allDone) {
        setTimeout(() => showCelebration('alldone'), 1900);
      }
    }
  }

  function deleteTodo(index) {
    todos.splice(index, 1);
    save();
    render();
  }

  function handleListClick(e) {
    const action = e.target.dataset.action;
    const index = parseInt(e.target.dataset.index, 10);
    if (action === 'toggle') toggleTodo(index);
    if (action === 'delete') deleteTodo(index);
  }

  function handleNotesChange(e) {
    if (e.target.dataset.action !== 'notes') return;
    const index = parseInt(e.target.dataset.index, 10);
    if (!isNaN(index)) {
      todos[index].notes = e.target.value;
      save();
    }
  }

  function init() {
    load();
    render();

    const btn = document.getElementById('todo-btn');
    const input = document.getElementById('todo-input');
    const list = document.getElementById('todo-list');

    btn.addEventListener('click', () => {
      addTodo(input.value);
      input.value = '';
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        addTodo(input.value);
        input.value = '';
      }
    });

    list.addEventListener('click', handleListClick);
    list.addEventListener('change', handleNotesChange);
  }

  return { init };
})();
