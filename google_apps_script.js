// Enable the advanced Sheets service. Set SPREADSHEET_ID and FORM_WRITER_SECRET
// in Script Properties. Deploy this version on every active writer deployment.
const FORM_ROUTES = Object.freeze({
  'Contact Inquiries':'Sheet 1 - Client Requirements',
  'Dataset Requests':'Sheet 1 - Client Requirements',
  'Participant Applications':'Sheet 2 - Participant Form',
  'Pilot Requests':'Sheet 3 - Pilot Requests',
  'Data Rights Requests':'Sheet 4 - Data Rights Requests'
});
function reply(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  let lock;
  try {
    if (!e.postData || e.postData.length > 36000 || e.postData.contents.length > 36000) return reply({status:'invalid'});
    const envelope = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('FORM_WRITER_SECRET');
    if (!secret || secret.length < 32 || envelope.secret !== secret) return reply({status:'denied'});
    // Only the authenticated gateway can supply the validated submission.
    const data = envelope.data;
    if (!Object.prototype.hasOwnProperty.call(FORM_ROUTES,data.form_type)) return reply({status:'invalid'});
    const name = FORM_ROUTES[data.form_type];
    const id = props.getProperty('SPREADSHEET_ID');
    const reference = Utilities.getUuid();
    const now = new Date().toISOString();
    const record = Object.assign({},data,{Timestamp:now,Status:data.form_type === 'Data Rights Requests' ? 'Under Review':'New',reference,consent_timestamp:now});
    lock = LockService.getScriptLock();
    if (!lock.tryLock(1000)) return reply({status:'busy'});
    const book = SpreadsheetApp.openById(id);
    const sheet = book.getSheetByName(name) || book.insertSheet(name);
    SpreadsheetApp.flush();
    const width = sheet.getLastColumn();
    const headers = width ? sheet.getRange(1,1,1,width).getDisplayValues()[0] : [];
    const additions = Object.keys(record).filter(key => !headers.includes(key));
    const range = "'" + name + "'!";
    if (additions.length) {
      headers.push(...additions);
      Sheets.Spreadsheets.Values.update({values:[headers]},id,range+'A1',{valueInputOption:'RAW'});
    }
    const values = headers.map(key => {
      if (!Object.prototype.hasOwnProperty.call(record,key)) return '';
      const value = record[key];
      return typeof value === 'object' ? JSON.stringify(value) : value;
    });
    Sheets.Spreadsheets.Values.append({values:[values]},id,range+'A1',{valueInputOption:'RAW',insertDataOption:'INSERT_ROWS'});
    return reply({status:'success',reference});
  } catch { return reply({status:'unavailable'}); }
  finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
