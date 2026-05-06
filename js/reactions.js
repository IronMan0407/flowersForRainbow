import { supabaseFetch } from './supabase-app.js';

export const EMOJI_PALETTE = ['❤️','💞','😍','😘','😂','😔','😜','😚','🫣','🥹','😠','🌸','✨'];
export const USERS = ['IronMan', 'Solongoo'];

const cache = new Map();

function key(type, id) {
  return `${type}:${id}`;
}

export async function loadReactionsFor(targetType, targetIds) {
  if (!targetIds.length) return;
  const idList = targetIds.map(id => `"${id}"`).join(',');
  const data = await supabaseFetch(
    `reactions?target_type=eq.${targetType}&target_id=in.(${idList})`
  ) || [];

  for (const id of targetIds) cache.set(key(targetType, id), []);
  for (const r of data) {
    const k = key(targetType, r.target_id);
    if (!cache.has(k)) cache.set(k, []);
    cache.get(k).push(r);
  }
}

export function getReactions(targetType, targetId) {
  return cache.get(key(targetType, targetId)) || [];
}

function escapeHTML(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}

export function renderReactionBar(targetType, targetId) {
  const reactions = getReactions(targetType, targetId);

  const userBlocks = USERS.map(user => {
    const userReactions = reactions.filter(r => r.user_name === user);
    const chips = userReactions.map(r => `
      <button class="reaction-chip active"
              data-target-type="${targetType}"
              data-target-id="${escapeHTML(targetId)}"
              data-emoji="${escapeHTML(r.emoji)}"
              data-user="${user}"
              title="${user} дарсан — буцаах">
        <span class="reaction-emoji">${r.emoji}</span>
      </button>
    `).join('');

    return `
      <div class="reaction-user-row" data-user="${user}">
        <span class="reaction-user-label ${user === 'Solongoo' ? 'pink' : 'teal'}">${user}</span>
        <div class="reaction-chips">${chips}</div>
        <button class="reaction-add-btn"
                data-target-type="${targetType}"
                data-target-id="${escapeHTML(targetId)}"
                data-user="${user}"
                title="Reaction нэмэх">
          <span>+</span>
        </button>
      </div>
    `;
  }).join('');

  return `<div class="reaction-bar" data-target-type="${targetType}" data-target-id="${escapeHTML(targetId)}">${userBlocks}</div>`;
}

let pickerEl = null;
let activeAddBtn = null;

function buildPicker() {
  if (pickerEl) return pickerEl;
  pickerEl = document.createElement('div');
  pickerEl.className = 'reaction-picker';
  pickerEl.innerHTML = EMOJI_PALETTE.map(e => `
    <button class="reaction-picker-emoji" data-emoji="${e}">${e}</button>
  `).join('');
  document.body.appendChild(pickerEl);

  pickerEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('.reaction-picker-emoji');
    if (!btn || !activeAddBtn) return;
    const emoji = btn.dataset.emoji;
    const targetType = activeAddBtn.dataset.targetType;
    const targetId = activeAddBtn.dataset.targetId;
    const user = activeAddBtn.dataset.user;
    closePicker();
    await toggleReaction(targetType, targetId, user, emoji);
  });

  document.addEventListener('click', (e) => {
    if (!pickerEl.classList.contains('visible')) return;
    if (e.target.closest('.reaction-picker')) return;
    if (e.target.closest('.reaction-add-btn')) return;
    closePicker();
  });

  return pickerEl;
}

function openPicker(addBtn) {
  buildPicker();
  activeAddBtn = addBtn;
  const rect = addBtn.getBoundingClientRect();
  pickerEl.classList.add('visible');
  const pickerRect = pickerEl.getBoundingClientRect();
  let left = rect.left + window.scrollX;
  let top = rect.bottom + window.scrollY + 6;
  if (left + pickerRect.width > window.innerWidth - 8) {
    left = window.innerWidth - pickerRect.width - 8;
  }
  pickerEl.style.left = left + 'px';
  pickerEl.style.top = top + 'px';
}

function closePicker() {
  if (pickerEl) pickerEl.classList.remove('visible');
  activeAddBtn = null;
}

async function toggleReaction(targetType, targetId, user, emoji) {
  const reactions = getReactions(targetType, targetId);
  const existing = reactions.find(r => r.user_name === user && r.emoji === emoji);

  if (existing) {
    await supabaseFetch(`reactions?id=eq.${existing.id}`, { method: 'DELETE' });
    cache.set(key(targetType, targetId), reactions.filter(r => r.id !== existing.id));
  } else {
    const created = await supabaseFetch('reactions', {
      method: 'POST',
      headers: { 'Prefer': 'return=representation' },
      body: JSON.stringify({
        target_type: targetType,
        target_id: targetId,
        user_name: user,
        emoji
      })
    });
    const newRow = Array.isArray(created) ? created[0] : created;
    if (newRow) reactions.push(newRow);
  }
  rerender(targetType, targetId);
}

function rerender(targetType, targetId) {
  const bar = document.querySelector(
    `.reaction-bar[data-target-type="${targetType}"][data-target-id="${cssEscape(targetId)}"]`
  );
  if (!bar) return;
  const fresh = document.createElement('div');
  fresh.innerHTML = renderReactionBar(targetType, targetId);
  bar.replaceWith(fresh.firstElementChild);
}

function cssEscape(s) {
  if (window.CSS && CSS.escape) return CSS.escape(s);
  return String(s).replace(/"/g, '\\"');
}

document.addEventListener('click', async (e) => {
  const addBtn = e.target.closest('.reaction-add-btn');
  if (addBtn) {
    e.stopPropagation();
    if (activeAddBtn === addBtn) {
      closePicker();
    } else {
      openPicker(addBtn);
    }
    return;
  }

  const chip = e.target.closest('.reaction-chip');
  if (chip) {
    e.stopPropagation();
    const { targetType, targetId, emoji, user } = chip.dataset;
    await toggleReaction(targetType, targetId, user, emoji);
  }
});

window.addEventListener('scroll', closePicker, { passive: true });
window.addEventListener('resize', closePicker);
