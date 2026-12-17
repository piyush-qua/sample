/**
 * QUA Nutrition – Weight Management leads → Google Sheets
 *
 * Setup:
 * 1. Open the Google Sheet → Extensions → Apps Script. Paste this file in place of Code.gs.
 * 2. Deploy → New deployment → type "Web app".
 *      Execute as: Me      Who has access: Anyone
 * 3. Copy the Web app URL (ends in /exec) into SHEETS_URL in assets/js/app.js.
 * 4. After any change to this script: Deploy → Manage deployments → Edit → Version: New version.
 */

var SHEET_NAME = 'Leads';
var FORM_TOKEN = 'qua-wm-2026';          // must match FORM_TOKEN in app.js
var DUPLICATE_WINDOW_SEC = 600;          // ignore the same phone number again within 10 minutes

var COLUMNS = [
  'submitted_at', 'submission_id', 'name', 'phone', 'email', 'age', 'goal', 'source',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid',
  'page_url', 'referrer', 'user_agent'
];
var HEADERS = [
  'Submitted at (IST)', 'Submission ID', 'Name', 'Phone', 'Email', 'Age', 'Primary goal', 'Source',
  'UTM source', 'UTM medium', 'UTM campaign', 'UTM term', 'UTM content', 'GCLID', 'FBCLID',
  'Page URL', 'Referrer', 'User agent'
];
var GOALS = [
  'Sustainable weight loss', 'Healthy weight gain', 'Body recomposition',
  'Post-pregnancy weight management', 'PCOS or thyroid weight concerns', 'Long-term weight maintenance'
];

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return reply_(false, 'empty');
    if (e.postData.contents.length > 10000) return reply_(false, 'too_large');

    var d = JSON.parse(e.postData.contents);
    if (d.token !== FORM_TOKEN) return reply_(false, 'unauthorised');
    if (d.company) return reply_(true); // honeypot: pretend success

    var err = validate_(d);
    if (err) return reply_(false, err);

    var cache = CacheService.getScriptCache();
    var dupKey = 'p_' + d.phone;
    if (cache.get(dupKey) || cache.get('id_' + d.submission_id)) return reply_(true, null, 'duplicate');

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var sheet = getSheet_();
      var row = COLUMNS.map(function (k) {
        if (k === 'submitted_at') {
          return Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss');
        }
        return clean_(d[k]);
      });
      sheet.appendRow(row);
    } finally {
      lock.releaseLock();
    }
    cache.put(dupKey, '1', DUPLICATE_WINDOW_SEC);
    cache.put('id_' + d.submission_id, '1', 21600);
    return reply_(true);
  } catch (ex) {
    console.error(ex);
    return reply_(false, 'server_error');
  }
}

function doGet() {
  return reply_(true, null, 'QUA leads endpoint is live');
}

function validate_(d) {
  if (!/^[\p{L}][\p{L} .'-]{1,59}$/u.test(String(d.name || '').trim())) return 'invalid_name';
  if (!/^\+91[6-9]\d{9}$/.test(String(d.phone || ''))) return 'invalid_phone';
  var email = String(d.email || '');
  if (email.length > 100 || !/^[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}$/i.test(email)) return 'invalid_email';
  var age = Number(d.age);
  if (!(age >= 14 && age <= 90)) return 'invalid_age';
  if (GOALS.indexOf(d.goal) === -1) return 'invalid_goal';
  if (!/^[\w-]{6,64}$/.test(String(d.submission_id || ''))) return 'invalid_id';
  return null;
}

// Trims, caps length and blocks spreadsheet formula injection (=, +, -, @ at the start).
function clean_(v) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 300);
  if (/^[=+\-@\t\r]/.test(s) && !/^\+91\d{10}$/.test(s)) s = "'" + s;
  return s;
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#14392e').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.getRange('D:D').setNumberFormat('@'); // keep +91 phone numbers as text
  }
  return sheet;
}

function reply_(ok, error, note) {
  var body = { ok: ok };
  if (error) body.error = error;
  if (note) body.note = note;
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
