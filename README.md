# Tigerdoku// Tigerdoku leaderboard back end.
// Paste this into Extensions > Apps Script on your Google Sheet.

const SHEET_NAME = 'Scores';
const MIN_SECONDS = 15;      // faster than this is not human, reject it
const MAX_SECONDS = 36000;
const MAX_LEVEL = 5;
const TOP_N = 10;

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['Timestamp', 'Date', 'Level', 'Name', 'Seconds']);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Checks that a 36-digit string is a valid, complete 6x6 grid (2x3 boxes).
function validSolution_(s) {
  if (typeof s !== 'string' || !/^[1-6]{36}$/.test(s)) return false;
  const g = s.split('').map(Number);
  const groups = [];
  for (let i = 0; i < 6; i++) {
    groups.push([0, 1, 2, 3, 4, 5].map(j => i * 6 + j));       // rows
    groups.push([0, 1, 2, 3, 4, 5].map(j => j * 6 + i));       // columns
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 2; bc++) {                            // boxes: 2 rows x 3 cols
      const box = [];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) box.push((br * 2 + r) * 6 + bc * 3 + c);
      groups.push(box);
    }
  }
  return groups.every(grp => new Set(grp.map(i => g[i])).size === 6);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const d = JSON.parse(e.postData.contents);

    const name = String(d.name || '').replace(/[^\w \-.!]/g, '').trim().slice(0, 12);
    const level = Number(d.level);
    const seconds = Number(d.seconds);
    const date = String(d.date || '');

    if (!name) return json_({ ok: false, error: 'Bad name' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json_({ ok: false, error: 'Bad date' });
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return json_({ ok: false, error: 'Bad level' });
    if (!isFinite(seconds) || seconds < MIN_SECONDS || seconds > MAX_SECONDS) return json_({ ok: false, error: 'Bad time' });
    if (!validSolution_(d.solution)) return json_({ ok: false, error: 'Invalid solution' });

    getSheet_().appendRow([new Date(), date, level, name, Math.round(seconds)]);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: 'Server error' });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const date = String((e.parameter || {}).date || '');
  const level = Number((e.parameter || {}).level);
  const rows = getSheet_().getDataRange().getValues().slice(1);

  const scores = rows
    .filter(r => String(r[1]) === date && Number(r[2]) === level)
    .map(r => ({ name: String(r[3]), seconds: Number(r[4]) }))
    .sort((a, b) => a.seconds - b.seconds)
    .slice(0, TOP_N);

  return json_({ scores: scores });
}
