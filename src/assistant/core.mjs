// Website-independent, deterministic assistant. No DOM scraping or network calls.
export const VERSION = 'online-assistant-v1';
const eventTypes = new Set(['click', 'back', 'input', 'visible', 'scroll', 'error', 'feedback']);
const forbidden = /pay|purchase|checkout|submit|send|generate|order|password|email|phone|card.?number/i;
export function createAssistantEngine({adapter, now = Date.now, cooldownMs = 8000}) {
  let consent = false, mode = 'myself', snapshot = {}, revision = 0, changedAt = now();
  let lastInput = -Infinity, lastHint = -Infinity, dismissedUntil = 0, events = [], seen = new Map();
  let metrics = {version: VERSION, startedAt: now(), counts: {}, stages: {}, feedback: {helpful: 0, wrong: 0}};
  const count = key => { metrics.counts[key] = Math.min(10000, (metrics.counts[key] || 0) + 1); };
  function update(raw) {
    const clean = adapter.sanitize(raw);
    if (JSON.stringify(clean) !== JSON.stringify(snapshot)) {
      if (consent && mode === 'ai' && clean.stage === 'finished' && snapshot.stage !== 'finished') {
        count('completed'); if (now() - lastHint < 120000) count('completed_after_guidance');
      }
      snapshot = clean; revision++; changedAt = now();
      if (consent && mode === 'ai') metrics.stages[clean.stage] = (metrics.stages[clean.stage] || 0) + 1;
    }
    return context();
  }
  function context() { return {state: {...snapshot}, revision, next: adapter.next(snapshot)}; }
  function setMode(next) {
    const selected = next === 'ai' ? 'ai' : 'myself';
    if (consent && selected !== mode) count('mode_' + selected);
    mode = selected;
  }
  function allow() { consent = true; count('consent'); }
  function revoke() {
    consent = false; mode = 'myself'; events = []; seen.clear();
    metrics = {version: VERSION, startedAt: now(), counts: {}, stages: {}, feedback: {helpful: 0, wrong: 0}};
  }
  function record(value) {
    if (!consent || mode !== 'ai' || !eventTypes.has(value?.type)) return false;
    const target = adapter.targets.includes(value.target) ? value.target : '';
    // Never retain values, text, URLs, filenames, pointer coordinates, or credentials.
    events.push({type: value.type, target, stage: snapshot.stage, at: now()});
    events = events.filter(e => now() - e.at < 120000).slice(-40);
    if (value.type === 'input') lastInput = now();
    if (value.type === 'feedback' && ['helpful', 'wrong'].includes(value.rating)) metrics.feedback[value.rating]++;
    count(value.type); return true;
  }
  function tick({voiceActive = false, hidden = false} = {}) {
    const time = now();
    if (!consent || mode !== 'ai' || hidden || voiceActive || time < dismissedUntil || time - lastInput < 5000 || time - changedAt < 1800 || time - lastHint < cooldownMs) return null;
    const candidate = adapter.next(snapshot); if (!candidate) return null;
    const recent = events.filter(e => time - e.at < 60000);
    const backtracks = recent.filter(e => e.type === 'back').length;
    const repeats = recent.filter(e => e.type === 'click' && e.target === candidate.target).length;
    const hasError = !!snapshot.error;
    // Time or scrolling alone is never evidence that the customer is confused.
    const idle = time - changedAt > 75000 && (backtracks >= 2 || repeats >= 2 || hasError);
    const key = snapshot.stage + ':' + candidate.id;
    if (seen.has(key) && !(hasError || idle) || seen.has(key) && time - seen.get(key) < 45000) return null;
    lastHint = time; seen.set(key, time); count('guidance');
    return {...candidate, revision, reason: hasError ? 'error' : idle ? 'offer' : 'next'};
  }
  function dismiss() { dismissedUntil = now() + 60000; count('dismiss'); }
  function report() {
    if (!consent) return null;
    if (now() - metrics.startedAt > 86400000) metrics = {version: VERSION, startedAt: now(), counts: {}, stages: {}, feedback: {helpful: 0, wrong: 0}};
    return {version: VERSION, elapsedSeconds: Math.max(0, Math.floor((now() - metrics.startedAt) / 1000)), counts: {...metrics.counts}, stages: {...metrics.stages}, feedback: {...metrics.feedback}, purchaseTracking: 'unavailable_payment_closed', storage: 'this_browser_only', automaticDeployment: false};
  }
  function action(proposal, {confirmed = false} = {}) {
    if (!consent || mode !== 'ai') return {ok: false, reason: 'assistant_inactive'};
    if (!proposal || !adapter.targets.includes(proposal.target) || forbidden.test(proposal.kind || '') || forbidden.test(proposal.target)) return {ok: false, reason: 'not_allowed'};
    if (proposal.revision !== revision) return {ok: false, reason: 'screen_changed'};
    if (['focus', 'highlight'].includes(proposal.kind)) return {ok: true, kind: proposal.kind, target: proposal.target};
    if (proposal.kind === 'apply_suggestion' && confirmed && typeof proposal.text === 'string' && proposal.text.length <= 1500 && adapter.editable?.includes(proposal.target) && adapter.applySuggestion) {
      adapter.applySuggestion(proposal.target, proposal.text); count('accepted_suggestion'); return {ok: true};
    }
    return {ok: false, reason: 'explicit_confirmation_required'};
  }
  return {update, context, setMode, allow, revoke, record, tick, dismiss, report, action};
}
