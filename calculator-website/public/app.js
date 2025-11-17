// Simple calculator logic with safe evaluation
const display = document.getElementById('display');
const exprLine = document.getElementById('expr');
let current = '0';
let operator = null;
let operand = null;
let overwrite = true;
let lastExpr = null; // keep last full expression after equals
let clearExprTimer = null;

function opSymbol(op) {
  if (op === '*') return '×';
  if (op === '/') return '÷';
  if (op === '-') return '−';
  return op; // +
}

function formatNumber(n) {
  if (n === 'Error') return n;
  const num = Number(n);
  if (!isFinite(num)) return 'Error';
  // shorten large numbers, keep precision
  if (Math.abs(num) >= 1e12) return num.toExponential(6);
  // Remove trailing zeros from decimal representation
  let s = num.toString();
  if (s.includes('.')) {
    // limit to 12 significant digits total
    s = (Math.round((num + Number.EPSILON) * 1e12) / 1e12).toString();
  }
  return s;
}

function updateDisplay() {
  display.textContent = formatNumber(current);

  // If an operator is active, show operand op current (the number you're using the operation with)
  if (operator && operand !== null) {
    exprLine.textContent = `${formatNumber(operand)} ${opSymbol(operator)} ${formatNumber(current)}`;
    lastExpr = null; // clear any last expression while building
    if (clearExprTimer) { clearTimeout(clearExprTimer); clearExprTimer = null; }
    return;
  }

  // If a recent full expression exists (after equals), keep it visible briefly
  if (lastExpr) {
    exprLine.textContent = lastExpr;
    return;
  }

  exprLine.textContent = '';
}

function inputNumber(n) {
  if (current === 'Error') clearAll();
  if (overwrite) {
    current = n === '.' ? '0.' : n;
    overwrite = false;
  } else {
    if (n === '.' && current.includes('.')) return;
    current = current === '0' && n !== '.' ? n : current + n;
  }
  updateDisplay();
}

function clearAll() {
  current = '0'; operator = null; operand = null; overwrite = true; lastExpr = null; if (clearExprTimer) { clearTimeout(clearExprTimer); clearExprTimer = null; } updateDisplay();
}

function deleteLast() {
  if (overwrite) { clearAll(); return; }
  if (current.length === 1 || (current.length === 2 && current.startsWith('-'))) { current = '0'; overwrite = true; }
  else current = current.slice(0, -1);
  updateDisplay();
}

function negate() {
  if (current === '0' || current === 'Error') return;
  if (current.startsWith('-')) current = current.slice(1);
  else current = '-' + current;
  updateDisplay();
}

function percent() {
  if (current === 'Error') return;
  const v = parseFloat(current);
  if (isNaN(v)) return;
  current = (v / 100).toString();
  updateDisplay();
}

function applyOp(op) {
  if (current === 'Error') return;
  if (operator && !overwrite) {
    // chain compute first
    compute();
  }
  operand = parseFloat(current);
  if (isNaN(operand)) { operand = null; operator = null; return; }
  operator = op;
  overwrite = true;
  updateDisplay();
}

function compute() {
  if (operator == null || operand == null) return;
  const a = operand;
  const b = parseFloat(current);
  if (isNaN(b)) return;
  let res = 0;
  switch (operator) {
    case '+': res = a + b; break;
    case '-': res = a - b; break;
    case '*': res = a * b; break;
    case '/': res = b === 0 ? 'Error' : a / b; break;
  }

  // Prepare expression to show (e.g. "12 + 7 =")
  const exprText = `${formatNumber(a)} ${opSymbol(operator)} ${formatNumber(b)} =`;

  if (res === 'Error') {
    current = 'Error';
    lastExpr = exprText;
    display.textContent = current;
    exprLine.textContent = lastExpr;
    operator = null; operand = null; overwrite = true;
    if (clearExprTimer) clearTimeout(clearExprTimer);
    clearExprTimer = setTimeout(() => { lastExpr = null; exprLine.textContent = ''; clearExprTimer = null; }, 3000);
    return;
  }

  current = (Math.round((res + Number.EPSILON) * 1e12) / 1e12).toString();

  // show the completed expression briefly
  lastExpr = exprText;
  display.textContent = formatNumber(current);
  exprLine.textContent = lastExpr;

  operator = null; operand = null; overwrite = true;

  if (clearExprTimer) clearTimeout(clearExprTimer);
  clearExprTimer = setTimeout(() => { lastExpr = null; exprLine.textContent = ''; clearExprTimer = null; }, 3000);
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
