'use strict';

// Database id from a number or a digit string (query, params, body, JWT).
// Returns a positive integer, or null for anything else ('12abc', '1.5', 0, -1, '').
function parseId(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
  return null;
}

// Signed-in user's id from req.user (set by the auth middleware), or null.
function callerId(req) {
  return parseId(req && req.user && req.user.id);
}

// A list of ids that must each be in knownIds, with no repeats. Returns { ok, ids } sorted,
// or { ok: false, message } naming label ('coach' -> 'Unknown coach.').
function readIdList(value, label, knownIds) {
  if (!Array.isArray(value)) {
    return { ok: false, message: label + ' ids must be a list' };
  }
  const known = knownIds || [];
  const ids = [];
  const seen = {};
  for (let i = 0; i < value.length; i += 1) {
    const id = parseId(value[i]);
    if (id == null) {
      return { ok: false, message: label + ' ids must be a list' };
    }
    if (seen[id]) {
      return { ok: false, message: 'Duplicate ' + label + '.' };
    }
    seen[id] = true;
    if (known.indexOf(id) === -1) {
      return { ok: false, message: 'Unknown ' + label + '.' };
    }
    ids.push(id);
  }
  ids.sort((a, b) => a - b);
  return { ok: true, ids: ids };
}

module.exports = {
  parseId,
  callerId,
  readIdList,
};
