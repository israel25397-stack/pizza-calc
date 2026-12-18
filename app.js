const NEAPOLITAN_STANDARD = {
  ballsCount: 4,
  ballWeight: 250,
  secondFlourEnabled: false,
  mainFlourName: 'Harina 00',
  secondFlourName: 'Harina Integral',
  secondFlourPct: 15,
  hydration: 62,
  salt: 2.8,
  oil: 0,
  sugar: 0,
  yeastType: 'fresh',
  yeast: 0.2
};

// Conversión relativa respecto a levadura fresca (1.0)
const YEAST_FACTOR = {
  fresh: 1,
  dry_instant: 1 / 3,
  dry_active: 0.4
};

const YEAST_LABELS = {
  fresh: 'Levadura fresca',
  dry_instant: 'Levadura seca instantánea',
  dry_active: 'Levadura seca activa'
};

const el = (id) => document.getElementById(id);

const inputs = {
  ballsCount: el('balls-count'),
  ballWeight: el('ball-weight'),
  secondFlourToggle: el('second-flour-toggle'),
  mainFlourName: el('main-flour-name'),
  secondFlourName: el('second-flour-name'),
  secondFlourPct: el('second-flour-pct'),
  secondFlourPctRange: el('second-flour-pct-range'),
  hydration: el('hydration'),
  hydrationRange: el('hydration-range'),
  salt: el('salt'),
  saltRange: el('salt-range'),
  oil: el('oil'),
  oilRange: el('oil-range'),
  sugar: el('sugar'),
  sugarRange: el('sugar-range'),
  yeastType: el('yeast-type'),
  yeast: el('yeast'),
  yeastRange: el('yeast-range')
};

let currentYeastType = inputs.yeastType.value;
let deferredPrompt = null;

function num(input, fallback = 0) {
  const val = parseFloat(input.value);
  return Number.isFinite(val) && val >= 0 ? val : fallback;
}

function formatGrams(grams) {
  if (grams < 10) {
    return `${grams.toFixed(2).replace(/\.?0+$/, '')} g`;
  }
  return `${Math.round(grams)} g`;
}

function formatPct(pct) {
  return `${Number(pct.toFixed(2))}%`;
}

function calculate() {
  const ballsCount = Math.max(1, Math.round(num(inputs.ballsCount, 1)));
  const ballWeight = Math.max(1, num(inputs.ballWeight, 250));
  const totalDough = ballsCount * ballWeight;

  const hydration = num(inputs.hydration, 0);
  const salt = num(inputs.salt, 0);
  const oil = num(inputs.oil, 0);
  const sugar = num(inputs.sugar, 0);
  const yeast = num(inputs.yeast, 0);

  const totalPct = 100 + hydration + salt + oil + sugar + yeast;
  const totalFlour = totalDough * (100 / totalPct);

  const secondEnabled = inputs.secondFlourToggle.checked;
  const secondPct = secondEnabled ? Math.min(100, Math.max(0, num(inputs.secondFlourPct, 0))) : 0;
  const mainPct = 100 - secondPct;

  el('main-flour-pct-label').textContent = Number(mainPct.toFixed(1));
  el('second-flour-panel').classList.toggle('hidden', !secondEnabled);

  const secondFlourGrams = totalFlour * (secondPct / 100);
  const mainFlourGrams = totalFlour - secondFlourGrams;

  const waterGrams = totalFlour * (hydration / 100);
  const saltGrams = totalFlour * (salt / 100);
  const oilGrams = totalFlour * (oil / 100);
  const sugarGrams = totalFlour * (sugar / 100);
  const yeastGrams = totalFlour * (yeast / 100);

  el('res-total-weight').textContent = Math.round(totalDough);

  const items = [];
  const mainName = inputs.mainFlourName.value.trim() || 'Harina principal';
  const secondName = inputs.secondFlourName.value.trim() || 'Segunda harina';

  items.push({
    name: mainName,
    pct: secondEnabled ? `${Number(mainPct.toFixed(1))}% harina` : '100%',
    amount: formatGrams(mainFlourGrams)
  });

  if (secondEnabled && secondPct > 0) {
    items.push({
      name: secondName,
      pct: `${Number(secondPct.toFixed(1))}% harina`,
      amount: formatGrams(secondFlourGrams)
    });
  }

  items.push({
    name: 'Agua',
    pct: formatPct(hydration),
    amount: formatGrams(waterGrams)
  });

  items.push({
    name: 'Sal',
    pct: formatPct(salt),
    amount: formatGrams(saltGrams)
  });

  items.push({
    name: YEAST_LABELS[inputs.yeastType.value],
    pct: formatPct(yeast),
    amount: formatGrams(yeastGrams)
  });

  if (oil > 0) {
    items.push({
      name: 'Aceite de oliva',
      pct: formatPct(oil),
      amount: formatGrams(oilGrams)
    });
  }

  if (sugar > 0) {
    items.push({
      name: 'Azúcar / Malta',
      pct: formatPct(sugar),
      amount: formatGrams(sugarGrams)
    });
  }

  renderIngredients(items);
  saveState();
  return { ballsCount, ballWeight, totalDough, items };
}

function renderIngredients(items) {
  const list = el('ingredients-list');
  list.innerHTML = '';

  for (const item of items) {
    const li = document.createElement('li');
    li.className = 'ingredient-item';

    const left = document.createElement('div');
    const nameSpan = document.createElement('span');
    nameSpan.className = 'ingredient-name';
    nameSpan.textContent = item.name;

    const pctSpan = document.createElement('span');
    pctSpan.className = 'ingredient-pct';
    pctSpan.textContent = `(${item.pct})`;

    left.append(nameSpan, pctSpan);

    const amountSpan = document.createElement('span');
    amountSpan.className = 'ingredient-amount';
    amountSpan.textContent = item.amount;

    li.append(left, amountSpan);
    list.appendChild(li);
  }
}

function syncPair(numberInput, rangeInput) {
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartVal = rangeInput.value;
  let isVerticalScroll = false;

  rangeInput.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartVal = rangeInput.value;
      isVerticalScroll = false;
    },
    { passive: true }
  );

  rangeInput.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length !== 1 || isVerticalScroll) return;
      const dx = Math.abs(e.touches[0].clientX - touchStartX);
      const dy = Math.abs(e.touches[0].clientY - touchStartY);
      if (dy > 8 && dy > dx) {
        isVerticalScroll = true;
        rangeInput.value = touchStartVal;
        numberInput.value = touchStartVal;
        calculate();
      }
    },
    { passive: true }
  );

  numberInput.addEventListener('input', () => {
    rangeInput.value = numberInput.value;
    calculate();
  });

  rangeInput.addEventListener('input', () => {
    if (isVerticalScroll) {
      rangeInput.value = touchStartVal;
      return;
    }
    numberInput.value = rangeInput.value;
    calculate();
  });
}

function applyPreset(preset) {
  inputs.ballsCount.value = preset.ballsCount;
  inputs.ballWeight.value = preset.ballWeight;
  inputs.secondFlourToggle.checked = preset.secondFlourEnabled;
  inputs.mainFlourName.value = preset.mainFlourName;
  inputs.secondFlourName.value = preset.secondFlourName;
  inputs.secondFlourPct.value = preset.secondFlourPct;
  inputs.secondFlourPctRange.value = preset.secondFlourPct;
  inputs.hydration.value = preset.hydration;
  inputs.hydrationRange.value = preset.hydration;
  inputs.salt.value = preset.salt;
  inputs.saltRange.value = preset.salt;
  inputs.oil.value = preset.oil;
  inputs.oilRange.value = preset.oil;
  inputs.sugar.value = preset.sugar;
  inputs.sugarRange.value = preset.sugar;
  inputs.yeastType.value = preset.yeastType;
  currentYeastType = preset.yeastType;
  inputs.yeast.value = preset.yeast;
  inputs.yeastRange.value = preset.yeast;
  calculate();
}

function getCurrentState() {
  return {
    ballsCount: num(inputs.ballsCount, 4),
    ballWeight: num(inputs.ballWeight, 250),
    secondFlourEnabled: inputs.secondFlourToggle.checked,
    mainFlourName: inputs.mainFlourName.value,
    secondFlourName: inputs.secondFlourName.value,
    secondFlourPct: num(inputs.secondFlourPct, 15),
    hydration: num(inputs.hydration, 62),
    salt: num(inputs.salt, 2.8),
    oil: num(inputs.oil, 0),
    sugar: num(inputs.sugar, 0),
    yeastType: inputs.yeastType.value,
    yeast: num(inputs.yeast, 0.2)
  };
}

function saveState() {
  try {
    localStorage.setItem('pizza-calc-state', JSON.stringify(getCurrentState()));
  } catch (_) {
    // Ignorar si el almacenamiento no está disponible
  }
}

const RECIPES_KEY = 'pizza-calc-recipes';

function loadRecipes() {
  try {
    const raw = localStorage.getItem(RECIPES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
}

function saveRecipes(recipes) {
  try {
    localStorage.setItem(RECIPES_KEY, JSON.stringify(recipes));
  } catch (_) {
    showToast('No se pudo guardar en este navegador');
  }
}

function formatRecipeSummary(data) {
  const parts = [`${data.ballsCount}×${data.ballWeight}g`, `${data.hydration}% agua`, `${data.salt}% sal`];
  if (data.secondFlourEnabled && data.secondFlourPct > 0) {
    const name2 = (data.secondFlourName || '2ª harina').trim();
    parts.push(`${data.secondFlourPct}% ${name2}`);
  }
  return parts.join(' · ');
}

function renderRecipes() {
  const recipes = loadRecipes();
  const list = el('recipes-list');
  const emptyMsg = el('recipes-empty');
  list.innerHTML = '';

  emptyMsg.classList.toggle('hidden', recipes.length > 0);

  recipes.forEach((recipe, index) => {
    const li = document.createElement('li');
    li.className = 'recipe-item';

    const info = document.createElement('div');
    info.className = 'recipe-info';

    const title = document.createElement('div');
    title.className = 'recipe-title';
    title.textContent = recipe.name;

    const meta = document.createElement('div');
    meta.className = 'recipe-meta';
    meta.textContent = formatRecipeSummary(recipe.data);

    info.append(title, meta);

    const actions = document.createElement('div');
    actions.className = 'recipe-actions';

    const btnLoad = document.createElement('button');
    btnLoad.type = 'button';
    btnLoad.className = 'btn-small load';
    btnLoad.textContent = 'Cargar';
    btnLoad.addEventListener('click', () => {
      applyPreset({ ...NEAPOLITAN_STANDARD, ...recipe.data });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`Receta "${recipe.name}" cargada`);
    });

    const btnDelete = document.createElement('button');
    btnDelete.type = 'button';
    btnDelete.className = 'btn-small delete';
    btnDelete.textContent = 'Eliminar';
    btnDelete.addEventListener('click', () => {
      const updated = loadRecipes().filter((_, i) => i !== index);
      saveRecipes(updated);
      renderRecipes();
      showToast('Receta eliminada');
    });

    actions.append(btnLoad, btnDelete);
    li.append(info, actions);
    list.appendChild(li);
  });
}

function handleSaveRecipe() {
  const nameInput = el('recipe-name');
  const name = nameInput.value.trim();
  if (!name) {
    nameInput.focus();
    showToast('Escribe un nombre para la receta');
    return;
  }

  const recipes = loadRecipes();
  const data = getCurrentState();
  const existingIdx = recipes.findIndex((r) => r.name.toLowerCase() === name.toLowerCase());

  if (existingIdx >= 0) {
    recipes[existingIdx] = { name, data };
    showToast(`Receta "${name}" actualizada`);
  } else {
    recipes.unshift({ name, data });
    showToast(`Receta "${name}" guardada`);
  }

  saveRecipes(recipes);
  nameInput.value = '';
  renderRecipes();
}

function loadState() {
  try {
    const raw = localStorage.getItem('pizza-calc-state');
    if (raw) {
      applyPreset({ ...NEAPOLITAN_STANDARD, ...JSON.parse(raw) });
      return;
    }
  } catch (_) {
    // Usar estándar por defecto
  }
  applyPreset(NEAPOLITAN_STANDARD);
}

function showToast(msg) {
  const toast = el('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}

// Sincronización de sliders y campos numéricos
syncPair(inputs.secondFlourPct, inputs.secondFlourPctRange);
syncPair(inputs.hydration, inputs.hydrationRange);
syncPair(inputs.salt, inputs.saltRange);
syncPair(inputs.oil, inputs.oilRange);
syncPair(inputs.sugar, inputs.sugarRange);
syncPair(inputs.yeast, inputs.yeastRange);

// Otros inputs
[
  inputs.ballsCount,
  inputs.ballWeight,
  inputs.secondFlourToggle,
  inputs.mainFlourName,
  inputs.secondFlourName
].forEach((input) => input.addEventListener('input', calculate));

// Conversión automática al cambiar tipo de levadura
inputs.yeastType.addEventListener('change', () => {
  const nextType = inputs.yeastType.value;
  const currentVal = num(inputs.yeast, 0);
  const freshEquivalent = currentVal / YEAST_FACTOR[currentYeastType];
  const converted = Number((freshEquivalent * YEAST_FACTOR[nextType]).toFixed(2));
  currentYeastType = nextType;
  inputs.yeast.value = converted;
  inputs.yeastRange.value = converted;
  calculate();
});

// Botones +/- de bollos y peso
document.querySelectorAll('.stepper-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = el(btn.dataset.target);
    const step = parseFloat(btn.dataset.step);
    const min = parseFloat(target.min) || 0;
    const max = parseFloat(target.max) || 9999;
    const next = Math.min(max, Math.max(min, num(target, min) + step));
    target.value = next;
    calculate();
  });
});

// Restablecer estándar napolitano
el('btn-reset').addEventListener('click', () => {
  applyPreset(NEAPOLITAN_STANDARD);
  showToast('Estándar napolitano restablecido');
});

// Copiar receta al portapapeles
el('btn-copy').addEventListener('click', async () => {
  const { ballsCount, ballWeight, totalDough, items } = calculate();
  const lines = [
    `🍕 Masa Pizza (${ballsCount} bollos x ${ballWeight} g = ${Math.round(totalDough)} g)`,
    ...items.map((i) => `- ${i.name}: ${i.amount} (${i.pct})`)
  ];
  const text = lines.join('\n');

  try {
    await navigator.clipboard.writeText(text);
    showToast('Receta copiada al portapapeles');
  } catch (_) {
    showToast('No se pudo copiar automáticamente');
  }
});

// Soporte PWA: Service Worker e instalación
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  el('install-banner').classList.remove('hidden');
});

el('btn-install').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  el('install-banner').classList.add('hidden');
});

el('btn-save-recipe').addEventListener('click', handleSaveRecipe);
el('recipe-name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    handleSaveRecipe();
  }
});

loadState();
renderRecipes();
