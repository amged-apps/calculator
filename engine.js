// Calculation engine. No eval: a small recursive-descent parser over the typed expression.

export class CalcError extends Error {
    constructor(message) {
        super(message);
        this.name = 'CalcError';
    }
}

const FUNCTIONS = ['sin', 'cos', 'tan', 'log', 'ln', 'sqrt'];

export function tokenize(src) {
    const out = [];
    let i = 0;
    while (i < src.length) {
        const c = src[i];
        if (c === ' ') {
            i += 1;
            continue;
        }
        if ((c >= '0' && c <= '9') || c === '.') {
            let j = i;
            let dot = false;
            while (j < src.length) {
                const d = src[j];
                if (d >= '0' && d <= '9') {
                    j += 1;
                    continue;
                }
                if (d === '.' && !dot) {
                    dot = true;
                    j += 1;
                    continue;
                }
                break;
            }
            const text = src.slice(i, j);
            const value = Number(text);
            if (!Number.isFinite(value)) throw new CalcError('رقم غير صالح');
            out.push({ t: 'num', v: value });
            i = j;
            continue;
        }
        if (c === '+' || c === '-' || c === '*' || c === '/' || c === '^') {
            out.push({ t: 'op', v: c });
            i += 1;
            continue;
        }
        if (c === '(') {
            out.push({ t: 'lp' });
            i += 1;
            continue;
        }
        if (c === ')') {
            out.push({ t: 'rp' });
            i += 1;
            continue;
        }
        if (c === '!') {
            out.push({ t: 'fact' });
            i += 1;
            continue;
        }
        if (c >= 'a' && c <= 'z') {
            let j = i;
            while (j < src.length && src[j] >= 'a' && src[j] <= 'z') j += 1;
            const word = src.slice(i, j);
            if (word === 'pi') out.push({ t: 'const', v: Math.PI });
            else if (word === 'e') out.push({ t: 'const', v: Math.E });
            else if (FUNCTIONS.indexOf(word) >= 0) out.push({ t: 'fn', v: word });
            else throw new CalcError('صيغة غير مفهومة');
            i = j;
            continue;
        }
        throw new CalcError('صيغة غير مفهومة');
    }
    return out;
}

function factorial(n) {
    if (n < 0 || !Number.isInteger(n)) throw new CalcError('المضروب لأعداد صحيحة موجبة');
    if (n > 170) throw new CalcError('النتيجة كبيرة جدًا');
    let total = 1;
    for (let k = 2; k <= n; k += 1) total *= k;
    return total;
}

function snap(value) {
    return Math.abs(value) < 1e-12 ? 0 : value;
}

function applyFunction(name, arg, deg) {
    if (name === 'sqrt') {
        if (arg < 0) throw new CalcError('جذر عدد سالب');
        return Math.sqrt(arg);
    }
    if (name === 'log') {
        if (arg <= 0) throw new CalcError('لوغاريتم لازم أكبر من صفر');
        return Math.log10(arg);
    }
    if (name === 'ln') {
        if (arg <= 0) throw new CalcError('لوغاريتم لازم أكبر من صفر');
        return Math.log(arg);
    }
    const angle = deg ? (arg * Math.PI) / 180 : arg;
    if (name === 'sin') return snap(Math.sin(angle));
    if (name === 'cos') return snap(Math.cos(angle));
    if (name === 'tan') {
        if (deg && Math.abs((((arg % 180) + 180) % 180) - 90) < 1e-12) throw new CalcError('tan غير معرّف عند 90°');
        return snap(Math.tan(angle));
    }
    throw new CalcError('صيغة غير مفهومة');
}

export function evaluate(src, deg) {
    const tokens = tokenize(src);
    if (!tokens.length) throw new CalcError('الصيغة ناقصة');
    let pos = 0;

    const peek = () => tokens[pos];
    const isOp = (k, ops) => Boolean(k && k.t === 'op' && ops.indexOf(k.v) >= 0);
    const startsFactor = (k) => Boolean(k && (k.t === 'num' || k.t === 'lp' || k.t === 'fn' || k.t === 'const'));

    function parseExpr() {
        let value = parseTerm();
        for (;;) {
            const k = peek();
            if (isOp(k, '+-')) {
                pos += 1;
                const right = parseTerm();
                value = k.v === '+' ? value + right : value - right;
            } else break;
        }
        return value;
    }

    function parseTerm() {
        let value = parseUnary();
        for (;;) {
            const k = peek();
            if (isOp(k, '*/')) {
                pos += 1;
                const right = parseUnary();
                if (k.v === '/' && right === 0) throw new CalcError('قسمة على صفر');
                value = k.v === '*' ? value * right : value / right;
            } else if (startsFactor(k)) {
                // Implicit multiplication: 2pi, 3(4+1), 2sin(30).
                value *= parseUnary();
            } else break;
        }
        return value;
    }

    function parseUnary() {
        const k = peek();
        if (isOp(k, '+-')) {
            pos += 1;
            const value = parseUnary();
            return k.v === '-' ? -value : value;
        }
        return parsePower();
    }

    function parsePower() {
        const base = parsePostfix();
        const k = peek();
        if (isOp(k, '^')) {
            pos += 1;
            const exponent = parseUnary();
            const value = Math.pow(base, exponent);
            if (Number.isNaN(value)) throw new CalcError('الأس غير معرّف');
            return value;
        }
        return base;
    }

    function parsePostfix() {
        let value = parsePrimary();
        for (;;) {
            const k = peek();
            if (k && k.t === 'fact') {
                pos += 1;
                value = factorial(value);
            } else break;
        }
        return value;
    }

    function parsePrimary() {
        const k = peek();
        if (!k) throw new CalcError('الصيغة ناقصة');
        if (k.t === 'num') {
            pos += 1;
            return k.v;
        }
        if (k.t === 'const') {
            pos += 1;
            return k.v;
        }
        if (k.t === 'lp') {
            pos += 1;
            const value = parseExpr();
            const close = peek();
            if (!close || close.t !== 'rp') throw new CalcError('قوس ناقص');
            pos += 1;
            return value;
        }
        if (k.t === 'fn') {
            pos += 1;
            const open = peek();
            if (!open || open.t !== 'lp') throw new CalcError('قوس ناقص');
            pos += 1;
            const arg = parseExpr();
            const close = peek();
            if (!close || close.t !== 'rp') throw new CalcError('قوس ناقص');
            pos += 1;
            return applyFunction(k.v, arg, deg);
        }
        throw new CalcError('الصيغة ناقصة');
    }

    const value = parseExpr();
    if (pos !== tokens.length) throw new CalcError('صيغة غير مفهومة');
    return value;
}

export function evaluateSafe(src, deg) {
    try {
        const value = evaluate(src, deg);
        if (!Number.isFinite(value)) return { ok: false, error: 'النتيجة كبيرة جدًا' };
        return { ok: true, value };
    } catch (error) {
        return { ok: false, error: error instanceof CalcError ? error.message : 'صيغة غير مفهومة' };
    }
}

// Display form: the number the reader sees, grouped and rounded to 12 significant digits.
export function formatNumber(n) {
    if (!Number.isFinite(n)) return 'خطأ';
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e12 || abs < 1e-9) {
        return n
            .toExponential(8)
            .replace(/\.?0+e/, 'e')
            .replace('e+', 'e+');
    }
    let text = String(Number(n.toPrecision(12)));
    const negative = text.charAt(0) === '-';
    if (negative) text = text.slice(1);
    const parts = text.split('.');
    const whole = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (negative ? '−' : '') + whole + (parts.length > 1 ? '.' + parts[1] : '');
}

// Insertion form: a plain decimal the parser reads back without an exponent.
export function toPlain(n) {
    if (!Number.isFinite(n)) return '0';
    if (n === 0) return '0';
    const text = String(n);
    if (text.indexOf('e') === -1 && text.indexOf('E') === -1) return text;
    const negative = n < 0;
    const abs = Math.abs(n);
    if (abs >= 1e21) {
        const parts = abs.toExponential(15).split('e');
        const exponent = Number(parts[1]);
        let digits = parts[0].replace('.', '').replace(/0+$/, '');
        if (!digits) digits = '0';
        if (exponent >= digits.length - 1) {
            digits += new Array(exponent - (digits.length - 1) + 1).join('0');
        } else {
            digits = digits.slice(0, exponent + 1) + '.' + digits.slice(exponent + 1);
        }
        return (negative ? '-' : '') + digits;
    }
    const rounded = Number(abs.toPrecision(15));
    let fixed = rounded.toFixed(20).replace(/0+$/, '').replace(/\.$/, '');
    if (Number(fixed) === 0) fixed = rounded.toFixed(40).replace(/0+$/, '').replace(/\.$/, '');
    if (Number(fixed) === 0) return '0';
    return (negative ? '-' : '') + fixed;
}

// Pretty expression for the display line.
export function displayExpr(src) {
    return src
        .replace(/sqrt\(/g, '√(')
        .replace(/pi/g, 'π')
        .replace(/\*/g, '×')
        .replace(/\//g, '÷')
        .replace(/-/g, '−');
}

const OPERATORS = '+-*/^';
const VALUE_KEYS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '(', 'sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'pi', 'e', 'ans', 'mr'];

export function startsFreshValue(key) {
    return VALUE_KEYS.indexOf(key) >= 0;
}

function endsWithOperator(src) {
    return src.length > 0 && OPERATORS.indexOf(src.charAt(src.length - 1)) >= 0;
}

function endsWithValue(src) {
    const last = src.charAt(src.length - 1);
    if (last === ')' || last === '!' || last === 'e') return true;
    if (last >= '0' && last <= '9') return true;
    return src.endsWith('pi');
}

export function insert(base, key, context) {
    const src = base;
    const last = src.charAt(src.length - 1);

    if (/^[0-9]$/.test(key)) return src + key;

    if (key === '.') {
        const tail = /(\d*\.?\d*)$/.exec(src);
        const segment = tail ? tail[0] : '';
        if (segment.indexOf('.') >= 0) return src;
        if (last >= '0' && last <= '9') return src + '.';
        return src + '0.';
    }

    if (OPERATORS.indexOf(key) >= 0) {
        if (!src) return key === '-' ? '-' : src;
        if (last === '(') return key === '-' ? src + '-' : src;
        if (endsWithOperator(src)) {
            if (key === '-' && (last === '*' || last === '/' || last === '^')) return src + '-';
            return src.slice(0, -1) + key;
        }
        return src + key;
    }

    if (key === '(') return src + '(';
    if (key === ')') {
        const open = (src.match(/\(/g) || []).length;
        const close = (src.match(/\)/g) || []).length;
        if (open <= close) return src;
        if (!endsWithValue(src)) return src;
        return src + ')';
    }
    if (key === 'pi') return src + 'pi';
    if (key === 'e') return src + 'e';
    if (key === 'sin' || key === 'cos' || key === 'tan' || key === 'log' || key === 'ln' || key === 'sqrt') return src + key + '(';
    if (key === 'fact') return endsWithValue(src) ? src + '!' : src;
    if (key === 'sq') return endsWithValue(src) ? src + '^2' : src;
    if (key === 'recip') {
        if (!src || endsWithOperator(src) || last === '(') return src + '1/';
        return '1/(' + src + ')';
    }
    if (key === 'ans') return src + toPlain(context.ans === null ? 0 : context.ans);
    if (key === 'mr') return src + toPlain(context.mem);
    return src;
}

export function backspace(src) {
    const tokens = ['sqrt(', 'sin(', 'cos(', 'tan(', 'log(', 'ln(', 'pi'];
    for (let i = 0; i < tokens.length; i += 1) {
        const token = tokens[i];
        if (src.endsWith(token)) return src.slice(0, src.length - token.length);
    }
    return src.slice(0, -1);
}

export function negate(src) {
    if (!src) return '-';
    const tail = /(\d+\.?\d*)$/.exec(src);
    if (tail) {
        const start = tail.index;
        const before = src.slice(0, start);
        const digit = tail[0];
        const prior = before.charAt(before.length - 1);
        if (prior === '-') {
            const prior2 = before.charAt(before.length - 2);
            if (before.length === 1 || OPERATORS.indexOf(prior2) >= 0 || prior2 === '(') {
                return before.slice(0, -1) + digit;
            }
        }
        return before + '-' + digit;
    }
    return '-(' + src + ')';
}
