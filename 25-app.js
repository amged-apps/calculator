import {
    backspace,
    displayExpr,
    evaluateSafe,
    formatNumber,
    insert,
    negate,
    startsFreshValue,
    toPlain,
} from './engine.js';

const KEYS = [
    { id: 'sin', label: 'sin', kind: 'fn', aria: 'جا' },
    { id: 'cos', label: 'cos', kind: 'fn', aria: 'جتا' },
    { id: 'tan', label: 'tan', kind: 'fn', aria: 'ظا' },
    { id: 'log', label: 'log', kind: 'fn', aria: 'لوغاريتم للأساس 10' },
    { id: 'ln', label: 'ln', kind: 'fn', aria: 'اللوغاريتم الطبيعي' },

    { id: 'pi', label: 'π', kind: 'const', aria: 'باي' },
    { id: 'e', label: 'e', kind: 'const', aria: 'عدد أويلر' },
    { id: 'sqrt', label: '√', kind: 'fn', aria: 'الجذر التربيعي' },
    { id: 'pow', label: 'xʸ', kind: 'fn', aria: 'أس' },
    { id: 'sq', label: 'x²', kind: 'fn', aria: 'تربيع' },

    { id: 'lp', label: '(', kind: 'fn', aria: 'قوس فتح' },
    { id: 'rp', label: ')', kind: 'fn', aria: 'قوس قفل' },
    { id: 'fact', label: 'n!', kind: 'fn', aria: 'مضروب' },
    { id: 'recip', label: '1/x', kind: 'fn', aria: 'مقلوب' },
    { id: 'ans', label: 'Ans', kind: 'const', aria: 'آخر نتيجة' },

    { id: '7', label: '7', kind: 'num', aria: '٧' },
    { id: '8', label: '8', kind: 'num', aria: '٨' },
    { id: '9', label: '9', kind: 'num', aria: '٩' },
    { id: 'div', label: '÷', kind: 'op', aria: 'قسمة' },
    { id: 'del', label: '⌫', kind: 'clear', aria: 'مسح آخر حاجة' },

    { id: '4', label: '4', kind: 'num', aria: '٤' },
    { id: '5', label: '5', kind: 'num', aria: '٥' },
    { id: '6', label: '6', kind: 'num', aria: '٦' },
    { id: 'mul', label: '×', kind: 'op', aria: 'ضرب' },
    { id: 'clear', label: 'C', kind: 'clear', aria: 'مسح الكل' },

    { id: '1', label: '1', kind: 'num', aria: '١' },
    { id: '2', label: '2', kind: 'num', aria: '٢' },
    { id: '3', label: '3', kind: 'num', aria: '٣' },
    { id: 'sub', label: '−', kind: 'op', aria: 'طرح' },
    { id: 'neg', label: '±', kind: 'num', aria: 'إشارة سالب' },

    { id: '0', label: '0', kind: 'num', aria: '٠' },
    { id: 'dot', label: '.', kind: 'num', aria: 'فاصلة عشرية' },
    { id: 'add', label: '+', kind: 'op', aria: 'جمع' },
    { id: 'eq', label: '=', kind: 'eq', aria: 'يساوي', wide: true },
];

const ENGINE_KEY = { add: '+', sub: '-', mul: '*', div: '/', pow: '^', dot: '.', lp: '(', rp: ')' };
const STORAGE = 'amged-calc.v1';

const state = { expr: '', deg: true, memory: 0, history: [], justEvaluated: false, error: null };

const el = {
    expr: document.getElementById('expr'),
    out: document.getElementById('out'),
    keys: document.getElementById('keys'),
    history: document.getElementById('history'),
    historyEmpty: document.getElementById('historyempty'),
    clearHistory: document.getElementById('clearhistory'),
    memflag: document.getElementById('memflag'),
    modes: Array.from(document.querySelectorAll('.mode')),
    mems: Array.from(document.querySelectorAll('.mem')),
};

function load() {
    try {
        const raw = localStorage.getItem(STORAGE);
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (typeof saved.expr === 'string') state.expr = saved.expr;
        if (typeof saved.deg === 'boolean') state.deg = saved.deg;
        if (typeof saved.memory === 'number' && Number.isFinite(saved.memory)) state.memory = saved.memory;
        if (Array.isArray(saved.history)) {
            state.history = saved.history
                .filter((entry) => entry && typeof entry.expr === 'string' && typeof entry.value === 'number' && Number.isFinite(entry.value))
                .slice(0, 12);
        }
    } catch (error) {
        /* storage blocked: the app still works, it just forgets between visits */
    }
}

function save() {
    try {
        localStorage.setItem(
            STORAGE,
            JSON.stringify({ expr: state.expr, deg: state.deg, memory: state.memory, history: state.history }),
        );
    } catch (error) {
        /* ignore: nothing else to do without storage */
    }
}

function preview() {
    return state.expr ? evaluateSafe(state.expr, state.deg) : null;
}

function lastAnswer() {
    return state.history.length ? state.history[0].value : null;
}

function render() {
    const result = preview();
    const exprNode = el.expr;
    if (state.expr) {
        exprNode.textContent = displayExpr(state.expr);
    } else {
        const hint = document.createElement('span');
        hint.className = 'hint';
        hint.textContent = 'اكتب العملية من المفاتيح';
        exprNode.replaceChildren(hint);
    }
    exprNode.scrollLeft = exprNode.scrollWidth;

    let text;
    let cls = 'out';
    if (state.error) {
        text = state.error;
        cls = 'out is-error';
    } else if (!state.expr) {
        text = '0';
        cls = 'out is-idle';
    } else if (result && result.ok) {
        text = formatNumber(result.value);
    } else {
        text = '…';
        cls = 'out is-idle';
    }
    el.out.textContent = text;
    el.out.className = cls;
    el.out.scrollLeft = el.out.scrollWidth;

    el.memflag.className = state.memory === 0 ? 'memflag' : 'memflag is-on';

    el.modes.forEach((button) => {
        const on = (button.dataset.deg === '1') === state.deg;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    renderHistory();
}

function renderHistory() {
    const rows = state.history.map((entry) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'hrow';
        const expr = document.createElement('span');
        expr.className = 'hx';
        expr.dir = 'ltr';
        expr.textContent = entry.expr;
        const result = document.createElement('span');
        result.className = 'hr';
        result.dir = 'ltr';
        result.textContent = entry.result;
        button.append(expr, result);
        button.addEventListener('click', () => {
            state.expr = toPlain(entry.value);
            state.justEvaluated = false;
            state.error = null;
            save();
            render();
        });
        return button;
    });
    el.history.replaceChildren(...rows);
    const empty = state.history.length === 0;
    el.historyEmpty.hidden = !empty;
    el.clearHistory.hidden = empty;
}

function press(id) {
    state.error = null;

    if (id === 'clear') {
        state.expr = '';
        state.justEvaluated = false;
        save();
        render();
        return;
    }

    if (id === 'eq') {
        if (!state.expr) return;
        const result = evaluateSafe(state.expr, state.deg);
        if (!result.ok) {
            state.error = result.error;
            state.justEvaluated = false;
            render();
            return;
        }
        state.history = [
            { expr: displayExpr(state.expr), result: formatNumber(result.value), value: result.value },
            ...state.history,
        ].slice(0, 12);
        state.justEvaluated = true;
        save();
        render();
        return;
    }

    const engineKey = ENGINE_KEY[id] || id;
    let base = state.expr;
    if (state.justEvaluated) {
        const answer = lastAnswer();
        base = answer === null ? '' : toPlain(answer);
        if (startsFreshValue(engineKey)) base = '';
    }

    let next;
    if (id === 'del') next = backspace(base);
    else if (id === 'neg') next = negate(base);
    else next = insert(base, engineKey, { ans: lastAnswer(), mem: state.memory });

    state.expr = next;
    state.justEvaluated = false;
    save();
    render();
}

function changeMemory(mode) {
    state.error = null;
    if (mode === 'clear') {
        state.memory = 0;
        save();
        render();
        return;
    }
    if (mode === 'recall') {
        const base = state.justEvaluated ? '' : state.expr;
        state.expr = insert(base, 'mr', { ans: lastAnswer(), mem: state.memory });
        state.justEvaluated = false;
        save();
        render();
        return;
    }
    const result = preview();
    const value = result && result.ok ? result.value : lastAnswer();
    if (value === null) return;
    state.memory = mode === 'add' ? state.memory + value : state.memory - value;
    save();
    render();
}

function buildKeys() {
    const fragment = document.createDocumentFragment();
    KEYS.forEach((key) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'key key--' + key.kind + (key.wide ? ' key--wide' : '');
        button.textContent = key.label;
        button.setAttribute('aria-label', key.aria);
        button.addEventListener('click', () => press(key.id));
        fragment.append(button);
    });
    el.keys.append(fragment);
}

el.modes.forEach((button) => {
    button.addEventListener('click', () => {
        state.deg = button.dataset.deg === '1';
        state.error = null;
        save();
        render();
    });
});

el.mems.forEach((button) => {
    button.addEventListener('click', () => changeMemory(button.dataset.mem));
});

el.clearHistory.addEventListener('click', () => {
    state.history = [];
    save();
    render();
});

window.addEventListener('keydown', (event) => {
    const k = event.key;
    let id = null;
    if (/^[0-9]$/.test(k)) id = k;
    else if (k === '.') id = 'dot';
    else if (k === '+') id = 'add';
    else if (k === '-') id = 'sub';
    else if (k === '*') id = 'mul';
    else if (k === '/') id = 'div';
    else if (k === '^') id = 'pow';
    else if (k === '(') id = 'lp';
    else if (k === ')') id = 'rp';
    else if (k === '!') id = 'fact';
    else if (k === 'Enter' || k === '=') id = 'eq';
    else if (k === 'Backspace') id = 'del';
    else if (k === 'Escape') id = 'clear';
    if (!id) return;
    event.preventDefault();
    press(id);
});

buildKeys();
load();
render();

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
            /* offline caching unavailable; the calculator still works online */
        });
    });
}
