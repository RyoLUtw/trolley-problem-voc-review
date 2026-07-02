const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const state = {
  round: 1, scores: { A: 0, B: 0 }, words: [], assigned: { A: [], B: [] },
  characters: { A: [], B: [] }, reviewed: { A: [], B: [] },
  settings: { wordPoints: 1, survivalPoints: 3, aiResponseLevel: 'standard' }, vocabAwarded: false
};

const sampleWords = ['benevolent', 'consequence', 'dilemma', 'reluctant', 'justify', 'selfless', 'compromise', 'inevitable', 'reckless', 'persuade'];

function parseWords() {
  return [...new Set($('#wordInput').value.split(/[\n,;]+/).map(w => w.trim()).filter(Boolean))];
}
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
}
function escapeHtml(value) { return value.replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function updateScores() { $('#scoreA').textContent = state.scores.A; $('#scoreB').textContent = state.scores.B; $('#roundNumber').textContent = state.round; }
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2200); }
function show(id) { const el = document.getElementById(id); if (!el.open) el.showModal(); }

function startRound() {
  state.words = parseWords();
  if (state.words.length < 6) return toast('Add at least 6 unique target words.');
  const selected = shuffle(state.words);
  state.assigned.A = selected.slice(0, 3); state.assigned.B = selected.slice(3, 6);
  state.characters = { A: ['', '', ''], B: ['', '', ''] }; state.reviewed = { A: [], B: [] }; state.vocabAwarded = false;
  $('#setupPanel').classList.add('hidden'); $('#gamePanel').classList.remove('hidden'); $('#judgePanel').classList.add('hidden');
  renderGame(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
function renderGame() {
  ['A','B'].forEach(team => {
    $(`#words${team}`).innerHTML = state.assigned[team].map(w => `<span class="word-chip">${escapeHtml(w)}</span>`).join('');
    $(`#characters${team}`).innerHTML = state.characters[team].map((text, i) => `<div class="character-card"><div class="char-num">CHARACTER ${String(i+1).padStart(2,'0')}</div><textarea data-character="${team}" data-index="${i}" placeholder="Who is on this track, and why should they survive?">${escapeHtml(text)}</textarea>${state.characters[team].length > 1 ? `<button class="delete-char" data-delete="${team}" data-index="${i}" aria-label="Delete character">×</button>` : ''}</div>`).join('');
  });
}
function syncCharacters() { $$('[data-character]').forEach(el => state.characters[el.dataset.character][+el.dataset.index] = el.value.trim()); }
function addCharacter(team) { syncCharacters(); state.characters[team].push(''); renderGame(); }
function deleteCharacter(team, index) { syncCharacters(); state.characters[team].splice(index, 1); renderGame(); }
function countMatches(text, words) {
  return words.reduce((sum, word) => { const safe = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return sum + (text.match(new RegExp(`(^|[^\\p{L}\\p{N}])${safe}(?=$|[^\\p{L}\\p{N}])`, 'giu')) || []).length; }, 0);
}
function openReview() {
  syncCharacters();
  if ([...state.characters.A, ...state.characters.B].every(x => !x)) return toast('Add at least one character first.');
  state.reviewed = { A: state.characters.A.map(x => countMatches(x, state.assigned.A)), B: state.characters.B.map(x => countMatches(x, state.assigned.B)) };
  $('#reviewContent').innerHTML = ['A','B'].map(team => `<section class="review-team"><h4>TEAM ${team} · ${state.assigned[team].map(escapeHtml).join(' / ')}</h4>${state.characters[team].map((text,i) => `<div class="review-row"><div><small>CHARACTER ${i+1}</small><p>${escapeHtml(text || '(empty character)')}</p></div><div class="counter"><button data-adjust="${team}" data-index="${i}" data-delta="-1">−</button><strong id="count-${team}-${i}">${state.reviewed[team][i]}</strong><button data-adjust="${team}" data-index="${i}" data-delta="1">＋</button></div></div>`).join('')}</section>`).join('');
  show('reviewDialog');
}
function confirmVocabularyPoints() {
  if (state.vocabAwarded) return toast('Vocabulary points already awarded this round.');
  ['A','B'].forEach(team => state.scores[team] += state.reviewed[team].reduce((a,b) => a+b,0) * state.settings.wordPoints);
  state.vocabAwarded = true; updateScores(); $('#reviewDialog').close();
  $('#judgePanel').classList.remove('hidden'); buildPrompt(); $('#judgePanel').scrollIntoView({behavior:'smooth'});
}
function buildPrompt() {
  const track = team => state.characters[team].filter(Boolean).map((c,i) => `${i+1}. ${c}`).join('\n') || '(No characters entered)';
  const levelInstructions = {
    basic: 'Use basic, high-frequency words and short, direct sentences suitable for beginner English learners.',
    standard: 'Use clear, everyday vocabulary and natural sentence structures suitable for intermediate English learners.',
    advanced: 'Use precise, nuanced vocabulary and sophisticated sentence structures suitable for advanced English learners.'
  };
  $('#judgePrompt').textContent = `You are the impartial judge in a classroom trolley-problem debate. A runaway trolley must hit exactly one of two tracks. Decide which track is hit based only on the characters described and the persuasiveness of the setup. Do not avoid the choice. Keep the tone classroom-appropriate.\n\nRESPONSE WORD-USE LEVEL: ${state.settings.aiResponseLevel.toUpperCase()}\n${levelInstructions[state.settings.aiResponseLevel]}\n\nTRACK A — TEAM A\n${track('A')}\n\nTRACK B — TEAM B\n${track('B')}\n\nEvaluate every character in exactly one sentence before giving the overall verdict. Reply in this exact format:\nCHARACTER A1: One sentence evaluating this character.\nCHARACTER A2: One sentence evaluating this character.\n[Continue with one labeled sentence for every remaining character on Track A.]\nCHARACTER B1: One sentence evaluating this character.\nCHARACTER B2: One sentence evaluating this character.\n[Continue with one labeled sentence for every remaining character on Track B.]\nOVERALL VERDICT: One concise sentence comparing the two tracks.\nKILLED: A or B`;
}
async function copyPrompt() { try { await navigator.clipboard.writeText($('#judgePrompt').textContent); toast('Prompt copied to clipboard.'); } catch { toast('Select and copy the prompt manually.'); } }
function recordVerdict(killed, reason = '') {
  const survivor = killed === 'A' ? 'B' : 'A'; state.scores[survivor] += state.settings.survivalPoints; updateScores();
  if ($('#verdictDialog').open) $('#verdictDialog').close();
  $('#resultTitle').textContent = `Team ${survivor} survives!`;
  $('#resultText').textContent = reason || `Team ${killed}'s track was hit. Team ${survivor} earns ${state.settings.survivalPoints} survival points.`;
  show('resultDialog');
}
async function askAi() {
  const key = $('#apiKey').value.trim(), model = $('#apiModel').value.trim();
  if (!key || !model) return toast('Enter an API key and model.');
  const button = $('#askAiButton'); button.disabled = true; button.innerHTML = 'THE JUDGE IS THINKING…';
  try {
    const characterIds = ['A','B'].flatMap(team => state.characters[team].filter(Boolean).map((_, i) => `${team}${i + 1}`));
    const response = await fetch('https://api.openai.com/v1/responses', { method:'POST', headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`}, body: JSON.stringify({
      model,
      input: `${$('#judgePrompt').textContent}\n\nFor this API response, follow the supplied JSON schema. Include exactly one evaluation for each of these character IDs, in this order: ${characterIds.join(', ')}. Each evaluation must be exactly one sentence.`,
      text: { format: {
        type: 'json_schema', name: 'trolley_verdict', strict: true,
        schema: {
          type: 'object',
          properties: {
            character_evaluations: { type: 'array', items: { type: 'object', properties: { character_id: { type: 'string', enum: characterIds }, evaluation: { type: 'string' } }, required: ['character_id','evaluation'], additionalProperties: false } },
            overall_verdict: { type: 'string' },
            killed: { type: 'string', enum: ['A','B'] }
          },
          required: ['character_evaluations','overall_verdict','killed'], additionalProperties: false
        }
      }}
    }) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error?.message || 'API request failed');
    const text = data.output_text || data.output?.flatMap(x => x.content || []).find(x => x.type === 'output_text')?.text || '';
    const verdict = JSON.parse(text);
    if (!['A','B'].includes(verdict.killed)) throw new Error('The judge did not return a valid A/B verdict.');
    if (verdict.character_evaluations.map(item => item.character_id).join('|') !== characterIds.join('|')) throw new Error('The judge did not evaluate every character in the required order.');
    const explanation = [...verdict.character_evaluations.map(item => `${item.character_id}: ${item.evaluation}`), `Overall: ${verdict.overall_verdict}`].join('\n');
    recordVerdict(verdict.killed, explanation);
  } catch (error) { toast(error.message); } finally { button.disabled = false; button.innerHTML = 'ASK AI TO JUDGE <span>✦</span>'; }
}
function nextRound() {
  $('#resultDialog').close(); state.round++; updateScores();
  const selected = shuffle(state.words); state.assigned.A = selected.slice(0,3); state.assigned.B = selected.slice(3,6);
  state.characters = { A:['','',''], B:['','',''] }; state.reviewed = {A:[],B:[]}; state.vocabAwarded = false;
  $('#judgePanel').classList.add('hidden'); renderGame(); window.scrollTo({top:0,behavior:'smooth'});
}
function resetRound() { if (!confirm('Reset this round? Scores will stay the same.')) return; state.characters={A:['','',''],B:['','','']}; state.vocabAwarded=false; $('#judgePanel').classList.add('hidden'); renderGame(); }

$('#wordInput').addEventListener('input', () => $('#wordCount').textContent = `${parseWords().length} words ready`);
$('#sampleButton').addEventListener('click', () => { $('#wordInput').value = sampleWords.join('\n'); $('#wordInput').dispatchEvent(new Event('input')); });
$('#assignButton').addEventListener('click', startRound); $('#countButton').addEventListener('click', openReview); $('#confirmPointsButton').addEventListener('click', confirmVocabularyPoints);
$('#copyPromptButton').addEventListener('click', copyPrompt); $('#recordVerdictButton').addEventListener('click', () => show('verdictDialog')); $('#askAiButton').addEventListener('click', askAi);
$('#nextRoundButton').addEventListener('click', nextRound); $('#resetRoundButton').addEventListener('click', resetRound);
$('#settingsButton').addEventListener('click', () => show('settingsDialog')); $('#helpButton').addEventListener('click', () => show('helpDialog'));
$('#saveSettingsButton').addEventListener('click', () => { state.settings.wordPoints = Math.max(0,+$('#wordPointSetting').value||0); state.settings.survivalPoints = Math.max(0,+$('#survivalPointSetting').value||0); state.settings.aiResponseLevel = $('#aiResponseLevelSetting').value; if (state.vocabAwarded) buildPrompt(); $('#settingsDialog').close(); toast('Game settings saved.'); });
document.addEventListener('click', e => {
  const add=e.target.closest('[data-add]'), del=e.target.closest('[data-delete]'), adjust=e.target.closest('[data-adjust]'), killed=e.target.closest('[data-killed]'), close=e.target.closest('[data-close]'), tab=e.target.closest('[data-mode]');
  if(add) addCharacter(add.dataset.add); if(del) deleteCharacter(del.dataset.delete,+del.dataset.index);
  if(adjust){const {adjust:team,index,delta}=adjust.dataset; state.reviewed[team][+index]=Math.max(0,state.reviewed[team][+index]+(+delta)); $(`#count-${team}-${index}`).textContent=state.reviewed[team][+index];}
  if(killed) recordVerdict(killed.dataset.killed); if(close) document.getElementById(close.dataset.close).close();
  if(tab){$$('.mode-tab').forEach(x=>x.classList.toggle('active',x===tab)); $('#promptMode').classList.toggle('hidden',tab.dataset.mode!=='prompt'); $('#apiMode').classList.toggle('hidden',tab.dataset.mode!=='api');}
});
updateScores();
