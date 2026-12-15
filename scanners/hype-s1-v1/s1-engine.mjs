// EXPERIMENTAL. See TEST-REPORT.md for executed checks. Offline geometry, not an Elliott parser or trading engine.
export const VERSION = 's1-scan-1.0-rc1';
const TF = 15000;
const copy = x => structuredClone(x);
const fail = message => { throw new Error(message); };
const integer = x => Number.isSafeInteger(x) && x >= 0;
const positive = x => Number.isFinite(x) && x > 0;
const text = x => typeof x === 'string' && x.trim().length > 0;
const safeId = x => text(x) && !['__proto__', 'constructor', 'prototype'].includes(x);
const side = x => x === 'LONG' || x === 'SHORT';
const aligned = x => integer(x) && x % TF === 0;
const stamp = x => integer(x) || fail('Expected nonnegative epoch milliseconds');
const lineAt = (p, t) => p[2].price + (p[4].price - p[2].price) *
  (t - p[2].time) / (p[4].time - p[2].time);

export function validateConfig(c) {
  if (!c || !text(c.instrument) || !text(c.venue) || !text(c.priceType) ||
      !text(c.assumptionsLabel)) fail('instrument/venue/priceType/assumptionsLabel required');
  for (const k of ['leftBars', 'rightBars', 'maxPatternBars'])
    if (!Number.isSafeInteger(c[k]) || c[k] < 1) fail('Positive integer config: ' + k);
  for (const k of ['minSwingPrice', 'breakoutBufferPrice'])
    if (!Number.isFinite(c[k]) || c[k] < 0) fail('Nonnegative config: ' + k);
  if (typeof c.strictOverlap !== 'boolean' || typeof c.allowTruncation !== 'boolean')
    fail('strictOverlap/allowTruncation must be explicit booleans');
  return copy(c);
}

export function initialState() {
  return {clock: 0, lastBarTime: null, segment: 0, bars: [], pivots: [],
    candidates: {}, seen: {}};
}

// Required geometry mirrors the simple impulse constraints of the supplied Pine,
// NOT its pivot ATR algorithm, early projection visibility or complete indicator.
function impulse(p, cfg, wantedSide) {
  if (p.length !== 6) return false;
  const d = wantedSide === 'LONG' ? -1 : 1;
  if (p.some((a, i) => a.kind !== (i % 2 ? d : -d))) return false;
  const q = p.map(a => d * a.price);
  const w1 = q[1] - q[0], w3 = q[3] - q[2], w5 = q[5] - q[4];
  return w1 > 0 && q[2] > q[0] && q[1] > q[2] && q[3] > q[1] &&
    q[3] > q[4] && q[4] > q[2] && w5 > 0 &&
    (cfg.allowTruncation || q[5] > q[3]) &&
    (!cfg.strictOverlap || q[4] > q[1]) && w3 >= Math.min(w1, w5) &&
    (p[5].time - p[0].time) / TF <= cfg.maxPatternBars;
}

function addPivot(s, pivot, cfg) {
  const old = s.pivots.at(-1);
  if (!old) s.pivots.push(pivot);
  else if (pivot.time > old.time) {
    if (pivot.kind === old.kind) {
      if (pivot.kind * (pivot.price - old.price) > 0) s.pivots[s.pivots.length - 1] = pivot;
    } else if (pivot.kind * (pivot.price - old.price) > 0 &&
        Math.abs(pivot.price - old.price) >= cfg.minSwingPrice) s.pivots.push(pivot);
  }
  // Old input bars and output events remain in WAL. Six latest pivots suffice here.
  if (s.pivots.length > 6) s.pivots.shift();
}

function detectPivot(s, cfg, at, emit) {
  const n = cfg.leftBars + cfg.rightBars + 1;
  if (s.bars.length < n) return;
  const w = s.bars.slice(-n), b = w[cfg.leftBars];
  const others = w.filter((_, i) => i !== cfg.leftBars);
  const high = others.every(x => b.high > x.high);
  const low = others.every(x => b.low < x.low);
  if (high && low) { emit('AMBIGUOUS_PIVOT_SKIPPED', {barTime: b.time}); return; }
  if (high || low) {
    const p = {time: b.time, price: high ? b.high : b.low, kind: high ? 1 : -1,
      availableAt: at, segment: s.segment};
    addPivot(s, p, cfg);
    emit('PIVOT_OBSERVED', {pivot: p});
  }
}

function validateBar(e) {
  if (!aligned(e.time) || e.availableAt < e.time + TF) fail('15s bar alignment/availability');
  if (![e.open, e.high, e.low, e.close].every(positive) ||
      e.low > Math.min(e.open, e.close) || e.high < Math.max(e.open, e.close) ||
      e.high < e.low) fail('Invalid OHLC');
}

function validateCandidate(e) {
  if (!safeId(e.candidateId) || !side(e.side) || !positive(e.p2Price) ||
      !positive(e.invalidationPrice) || !aligned(e.windowStart) || !aligned(e.windowEnd) ||
      e.windowStart >= e.windowEnd || !aligned(e.searchStart) || e.searchStart > e.windowStart ||
      e.windowEnd > e.availableAt || !integer(e.expiresAt) || e.expiresAt <= e.availableAt ||
      !Number.isFinite(e.matchTolerancePrice) || e.matchTolerancePrice < 0)
    fail('Invalid candidate fields/window/availability');
  if (e.side === 'LONG' ? e.invalidationPrice >= e.p2Price : e.invalidationPrice <= e.p2Price)
    fail('Candidate invalidation must be beyond p2, not a profit target');
  const p = e.provenance;
  if (!p || !['captured_indicator', 'manual_proxy', 'auto_preliminary'].includes(p.kind) ||
      !['actual_capture', 'modelled'].includes(p.availabilityModel) ||
      !text(p.sourceRef) || !text(p.indicatorVersion) || !text(p.settingsRef))
    fail('Candidate provenance required; manual_proxy is NOT original 2?');
}

function cciAt(c, at) {
  // Last already-received annotation only; never consult future annotation arrays.
  const x = c.cci;
  return x && x.availableAt <= at ? copy(x) : {status: 'unknown', timeframeMs: 420000};
}

function consider(s, cfg, e, emit) {
  const b = s.bars.at(-1);
  for (const c of Object.values(s.candidates)) {
    if (c.status !== 'watching') continue;
    if (e.availableAt >= c.input.expiresAt) {
      c.status = 'expired'; c.armed = null;
      emit('CANDIDATE_EXPIRED', {candidateId: c.input.candidateId}); continue;
    }
    if (!b) continue;
    const d = c.input.side === 'LONG' ? 1 : -1;
    const extreme = d === 1 ? b.low : b.high;
    // Only bars processed since candidate registration may cancel its live state.
    if (e.type === 'bar' && d * (extreme - c.input.invalidationPrice) <= 0) {
      c.status = 'invalidated'; c.armed = null;
      emit('CANDIDATE_INVALIDATED', {candidateId: c.input.candidateId, barTime: b.time}); continue;
    }
    if (c.armed && e.type === 'bar') {
      const a = c.armed, p5 = a.pivots[5];
      if (d * (extreme - p5.price) < 0) {
        emit('ATTEMPT_CANCELLED', {candidateId: c.input.candidateId, attemptId: a.id,
          reason: 'FIFTH_EXTREME_BROKEN', barTime: b.time});
        c.armed = null;
      } else {
        const priceLine = lineAt(a.pivots, b.time + TF);
        const beyond = d * (b.close - priceLine) > cfg.breakoutBufferPrice;
        // A received-late or simultaneous close cannot establish a new causal break.
        const eligible = e.availableAt > a.armedAt && b.time + TF > a.armedAt;
        if (beyond && !eligible) {
          emit('ATTEMPT_CANCELLED', {candidateId: c.input.candidateId, attemptId: a.id,
            reason: 'LINE_BROKEN_BEFORE_NEW_ELIGIBLE_CLOSE', barTime: b.time});
          c.armed = null;
          continue;
        }
        // Side is observed for EVERY close; only a new causal close may confirm.
        if (eligible && beyond && !a.previousBeyond) {
          emit('S1_EXPERIMENTAL_CONFIRMATION', {candidateId: c.input.candidateId,
            attemptId: a.id, side: c.input.side, candidateKind: c.input.provenance.kind,
            availabilityModel: c.input.provenance.availabilityModel,
            barTime: b.time, nominalCloseAt: b.time + TF, knownAt: e.availableAt,
            referenceClose: b.close, linePrice: priceLine, pivots: a.pivots,
            armedAt: a.armedAt, candidateAvailableAt: c.input.availableAt,
            cci7m: cciAt(c, e.availableAt), notAnOrder: true});
          c.status = 'confirmed'; c.armed = null; continue;
        }
        a.previousBeyond = beyond;
      }
    }
    if (c.armed) continue;
    const p = s.pivots;
    if (!impulse(p, cfg, c.input.side)) continue;
    const p5 = p[5];
    // Late imports cannot use an incomplete retained post-fifth history.
    if (p5.time < s.bars[0].time) continue;
    if (p[0].time < c.input.searchStart || p5.time < c.input.windowStart ||
        p5.time >= c.input.windowEnd || Math.abs(p5.price - c.input.p2Price) > c.input.matchTolerancePrice)
      continue;
    const key = p.map(x => x.time + ':' + x.price).join('/');
    if (c.attempts.includes(key)) continue;
    c.attempts.push(key);
    const attemptId = c.input.candidateId + '#' + c.attempts.length;
    const since = s.bars.filter(x => x.time > p5.time);
    const broken = since.some(x => d * ((d === 1 ? x.low : x.high) - p5.price) < 0);
    const beyond = d * (b.close - lineAt(p, b.time + TF)) > cfg.breakoutBufferPrice;
    const crossedBeforeKnown = since.some(x =>
      d * (x.close - lineAt(p, x.time + TF)) > cfg.breakoutBufferPrice);
    if (broken || beyond || crossedBeforeKnown) {
      emit('ATTEMPT_REJECTED', {candidateId: c.input.candidateId, attemptId,
        reason: broken ? 'FIFTH_ALREADY_BROKEN' : 'LINE_ALREADY_BROKEN_WHEN_KNOWN', pivots: copy(p)});
      continue;
    }
    c.armed = {id: attemptId, pivots: copy(p), armedAt: e.availableAt, previousBeyond: false};
    emit('ATTEMPT_ARMED', {candidateId: c.input.candidateId, attemptId,
      candidateKind: c.input.provenance.kind, pivots: copy(p),
      lineAnchors: [copy(p[2]), copy(p[4])], cci7m: cciAt(c, e.availableAt)});
  }
}

/** Immutable transaction: failure changes neither prior state nor durable history.
 * Events MUST be supplied in availability/receipt order, never sorted by extreme time.
 * Every input is one instrument/venue/price stream, stamped in the event envelope. */
export function applyEvent(previous, config, event) {
  const cfg = config, e = copy(event);
  if (!e || !safeId(e.id) || !text(e.type)) fail('Safe event id/type required');
  stamp(e.availableAt);
  if (e.instrument !== cfg.instrument || e.venue !== cfg.venue || e.priceType !== cfg.priceType)
    fail('Instrument/venue/priceType mismatch');
  const encoded = JSON.stringify(e);
  if (Object.hasOwn(previous.seen, e.id)) {
    if (previous.seen[e.id] !== encoded) fail('Conflicting duplicate event id');
    return {state: previous, outputs: [], duplicate: true};
  }
  if (e.availableAt < previous.clock) fail('Out-of-order availability; no backdating');
  const s = copy(previous), outputs = [];
  const emit = (type, fields = {}) => outputs.push({type, version: VERSION,
    sourceEventId: e.id, knownAt: e.availableAt, segment: s.segment, ...fields});
  if (e.type === 'candidate') {
    validateCandidate(e);
    if (Object.hasOwn(s.candidates, e.candidateId)) fail('Use new candidateId for each version');
    s.candidates[e.candidateId] = {input: e, status: 'watching', armed: null, attempts: [], cci: null};
    emit('CANDIDATE_REGISTERED', {candidate: e,
      lateImport: s.lastBarTime !== null && s.lastBarTime >= e.windowEnd,
      policy: 'arm_only_now_no_retroactive_confirmation'});
  } else if (e.type === 'cancel') {
    const c = s.candidates[e.candidateId];
    if (!safeId(e.candidateId) || !Object.hasOwn(s.candidates, e.candidateId) || !c || !text(e.reason))
      fail('Unknown candidate / cancellation reason missing');
    c.status = 'cancelled'; c.armed = null;
    emit('CANDIDATE_CANCELLED', {candidateId: e.candidateId, reason: e.reason});
  } else if (e.type === 'cci') {
    const c = s.candidates[e.candidateId];
    if (!safeId(e.candidateId) || !Object.hasOwn(s.candidates, e.candidateId) || !c ||
        !['present', 'absent', 'unknown'].includes(e.status) || e.timeframeMs !== 420000 ||
        !text(e.methodRef) || !integer(e.throughCloseAt) || e.throughCloseAt > e.availableAt)
      fail('CCI annotation requires candidate/status/7m/methodRef/closed-data timestamp');
    c.cci = {status: e.status, availableAt: e.availableAt, throughCloseAt: e.throughCloseAt,
      timeframeMs: e.timeframeMs, methodRef: e.methodRef};
    emit('CCI_ANNOTATED', {candidateId: e.candidateId, annotation: copy(c.cci)});
  } else if (e.type === 'bar') {
    validateBar(e);
    if (s.lastBarTime !== null && e.time <= s.lastBarTime)
      fail('Old/corrected bars require separate new journal, never patch prior history');
    if (s.lastBarTime !== null && e.time !== s.lastBarTime + TF) {
      const from = s.lastBarTime + TF;
      s.segment += 1;
      emit('GAP_RECORDED', {missingFrom: from, missingUntilExclusive: e.time,
        policy: 'keep_history_cancel_waiting_attempts_new_pivot_segment'});
      for (const c of Object.values(s.candidates)) if (c.armed) {
        emit('ATTEMPT_CANCELLED', {candidateId: c.input.candidateId,
          attemptId: c.armed.id, reason: 'DATA_GAP'});
        c.armed = null;
      }
      s.bars = []; s.pivots = []; // Explicit computational segment, NOT history deletion.
    }
    s.lastBarTime = e.time;
    s.bars.push(e);
    detectPivot(s, cfg, e.availableAt, emit);
    // Keep enough post-p5 bars for conservative invalidation and pivot confirmation.
    const keep = Math.max(cfg.maxPatternBars + cfg.leftBars + cfg.rightBars + 2,
      cfg.leftBars + cfg.rightBars + 1);
    if (s.bars.length > keep) s.bars.splice(0, s.bars.length - keep);
  } else fail('Unknown event type');
  consider(s, cfg, e, emit);
  s.clock = e.availableAt;
  s.seen[e.id] = encoded;
  return {state: s, outputs, duplicate: false};
}
