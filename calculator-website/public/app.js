// Refactored calculator logic for robustness and phone-like behavior
const display = document.getElementById('display');
const exprLine = document.getElementById('expr');
let current = '0';               // current input as string
let operator = null;             // pending operator ('+', '-', '*', '/')
let operand = null;              // left operand (number)
let overwrite = true;            // whether next number input should overwrite current
let lastExpr = null;             // last expression string shown after equals
let clearExprTimer = null;       // timer to clear lastExpr
let lastOp = null;               // for repeated equals: { op, operand }
const MAX_SIG_DIGITS = 12;

function opSymbol(op) {
  if (op === '*') return '×';
  if (op === '/') return '÷';
  if (op === '-') return '−';
  return op; // +
}

function clampInputString(s) {
  // Limit significant digits (not counting decimal point or minus)
  const isNeg = s.startsWith('-');
  const parts = s.replace('-', '').split('.');
  const intPart = parts[0] || '0';
  const fracPart = parts[1] || '';
  const sig = intPart.replace(/^0+/, '') + fracPart; // rough sig digits
  if (sig.length <= MAX_SIG_DIGITS) return s;
  // trim fraction to fit
  const allowedFrac = Math.max(0, MAX_SIG_DIGITS - Math.max(1, intPart.replace(/^0+/, '').length));
  return (isNeg ? '-' : '') + intPart + (allowedFrac > 0 && fracPart ? '.' + fracPart.slice(0, allowedFrac) : '');
}

function formatNumber(n) {
  if (n === 'Error') return n;
  const num = Number(n);
  if (!isFinite(num)) return 'Error';
  // avoid very long float tails, keep up to MAX_SIG_DIGITS significant digits
  const abs = Math.abs(num);
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-9)) {
    return num.toExponential(6);
  }
  // Round to reasonable precision
  const rounded = Math.round((num + Number.EPSILON) * Math.pow(10, MAX_SIG_DIGITS)) / Math.pow(10, MAX_SIG_DIGITS);
  // Convert to string and trim trailing zeros
  let s = rounded.toString();
  if (s.includes('.')) {
    s = s.replace(/(?:\.\d*?)0+$/,'').replace(/\.$/, '');
  }
  return s;
}

function showExpr(text) {
  exprLine.textContent = text || '';
}

function updateDisplay() {
  display.textContent = formatNumber(current);

  // If an operator + operand exist, show the expression being built
  if (operator && operand !== null) {
    // if overwrite (just selected operator) show left operand + operator, else show full operand op current
    if (overwrite) {
      showExpr(`${formatNumber(operand)} ${opSymbol(operator)}`);
    } else {
      showExpr(`${formatNumber(operand)} ${opSymbol(operator)} ${formatNumber(current)}`);
    }
    lastExpr = null;
    if (clearExprTimer) { clearTimeout(clearExprTimer); clearExprTimer = null; }
    return;
  }

  // If a recent full expression exists (after equals), keep it visible briefly
  if (lastExpr) {
    showExpr(lastExpr);
    return;
  }

  showExpr('');
}

function inputNumber(n) {
  if (current === 'Error') clearAll();
  if (overwrite) {
    // start a new number
    if (n === '.') current = '0.';
    else current = n;
    overwrite = false;
  } else {
    if (n === '.' && current.includes('.')) return;
    // avoid leading zeros like '00' except when decimal
    if (current === '0' && n !== '.') current = n;
    else current = current + n;
  }
  current = clampInputString(current);
  updateDisplay();
}

function clearAll() {
  current = '0'; operator = null; operand = null; overwrite = true; lastExpr = null; lastOp = null; if (clearExprTimer) { clearTimeout(clearExprTimer); clearExprTimer = null; } updateDisplay();
}

function deleteLast() {
  if (current === 'Error') { clearAll(); return; }
  if (overwrite) { clearAll(); return; }
  if (current.length === 1 || (current.length === 2 && current.startsWith('-'))) { current = '0'; overwrite = true; }
  else current = current.slice(0, -1);
  updateDisplay();
}

function negate() {
  if (current === 'Error') return;
  if (current === '0') return;
  current = current.startsWith('-') ? current.slice(1) : '-' + current;
  updateDisplay();
}

function percent() {
  if (current === 'Error') return;
  const v = parseFloat(current);
  if (isNaN(v)) return;
  if (operator && operand !== null) {
    // treat as percentage of the left operand (phone calculator behavior): operand * (v/100)
    current = (operand * (v / 100)).toString();
  } else {
    current = (v / 100).toString();
  }
  current = clampInputString(current);
  updateDisplay();
}

function applyOp(op) {
  if (current === 'Error') return;
  // If user presses an operator twice, change the operator
  if (operator && overwrite) {
    operator = op; updateDisplay(); return;
  }
  // If there's a pending operator and a new number entered, compute first (left-to-right)
  if (operator && !overwrite) {
    compute();
  }
  operand = parseFloat(current);
  if (isNaN(operand)) { operand = null; operator = null; return; }
  operator = op;
  overwrite = true;
  updateDisplay();
}

function compute() {
  // If we have a pending operator, compute operand (left) op current (right)
  if (operator != null && operand != null) {
    const a = operand;
    const b = parseFloat(current);
    if (isNaN(b)) return;
    let res;
    switch (operator) {
      case '+': res = a + b; break;
      case '-': res = a - b; break;
      case '*': res = a * b; break;
      case '/': res = b === 0 ? 'Error' : a / b; break;
      default: return;
    }

    const exprText = `${formatNumber(a)} ${opSymbol(operator)} ${formatNumber(b)} =`;

    if (res === 'Error' || !isFinite(res)) {
      current = 'Error';
      lastExpr = exprText;
      display.textContent = current;
      showExpr(lastExpr);
      operator = null; operand = null; overwrite = true;
      lastOp = null;
      if (clearExprTimer) clearTimeout(clearExprTimer);
      clearExprTimer = setTimeout(() => { lastExpr = null; showExpr(''); clearExprTimer = null; }, 3000);
      return;
    }

    // store lastOp for repeated equals (a op b -> pressing '=' again repeats with b)
    lastOp = { op: operator, operand: b };

    // set current to result
    current = (Math.round((res + Number.EPSILON) * 1e12) / 1e12).toString();

    // show expression briefly
    lastExpr = exprText;
    display.textContent = formatNumber(current);

    operator = null; operand = null; overwrite = true;

    if (clearExprTimer) clearTimeout(clearExprTimer);
    clearExprTimer = setTimeout(() => { lastExpr = null; showExpr(''); clearExprTimer = null; }, 3000);
    return;
  }

  // If there's no pending operator but lastOp exists, apply repeated-equals behavior: current op lastOp.operand
  if (lastOp && lastOp.op && typeof lastOp.operand === 'number') {
    const a = parseFloat(current);
    const b = lastOp.operand;
    let res;
    switch (lastOp.op) {
      case '+': res = a + b; break;
      case '-': res = a - b; break;
      case '*': res = a * b; break;
      case '/': res = b === 0 ? 'Error' : a / b; break;
      default: return;
    }

    const exprText = `${formatNumber(a)} ${opSymbol(lastOp.op)} ${formatNumber(b)} =`;

    if (res === 'Error' || !isFinite(res)) {
      current = 'Error';
      lastExpr = exprText;
      display.textContent = current;
      showExpr(lastExpr);
      overwrite = true;
      if (clearExprTimer) clearTimeout(clearExprTimer);
      clearExprTimer = setTimeout(() => { lastExpr = null; showExpr(''); clearExprTimer = null; }, 3000);
      return;
    }

    current = (Math.round((res + Number.EPSILON) * 1e12) / 1e12).toString();
    lastExpr = exprText;
    display.textContent = formatNumber(current);
    overwrite = true;

    if (clearExprTimer) clearTimeout(clearExprTimer);
    clearExprTimer = setTimeout(() => { lastExpr = null; showExpr(''); clearExprTimer = null; }, 3000);
    return;
  }
}

// button handling
document.querySelectorAll('.btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const n = btn.getAttribute('data-number');
    const action = btn.getAttribute('data-action');
    if (n !== null) { inputNumber(n); return; }
    if (action === 'clear') { clearAll(); return; }
    if (action === 'delete') { deleteLast(); return; }
    if (action === 'neg') { negate(); return; }
    if (action === 'percent') { percent(); return; }
    if (action === 'op') { applyOp(btn.getAttribute('data-value')); return; }
    if (action === 'equals') { compute(); return; }
  });
});

// keyboard support
window.addEventListener('keydown', e => {
  if ((e.key >= '0' && e.key <= '9') || e.key === '.') { inputNumber(e.key); e.preventDefault(); }
  if (e.key === 'Enter' || e.key === '=') { compute(); e.preventDefault(); }
  if (e.key === 'Backspace') { deleteLast(); e.preventDefault(); }
  if (e.key === 'Escape') { clearAll(); e.preventDefault(); }
  if (e.key === '%') { percent(); e.preventDefault(); }
  if (e.key === 'p') { percent(); e.preventDefault(); }
  if (['+','-','*','/'].includes(e.key)) { applyOp(e.key); e.preventDefault(); }
});

clearAll();
