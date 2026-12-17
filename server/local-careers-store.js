const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');
const { validProfile } = require('./profile');

const sections = new Map([
  ['Education', 'education'],
  ['Work experience', 'experience'],
  ['Projects', 'projects'],
]);
const fieldTables = ['profile_fields', ...sections.values()];
const documentTypes = new Map([
  ['Resume/0/Resume', ['application/pdf']],
  ['Account/0/Avatar', ['image/jpeg', 'image/png', 'image/gif']],
]);

function documentBytes(content, types) {
  if (typeof content !== 'string') throw new RangeError('Invalid document');
  const comma = content.indexOf(',');
  const type = types.find(type => content.slice(0, comma) === 'data:' + type + ';base64');
  if (!type) throw new RangeError('Invalid document type');

  const encoded = content.slice(comma + 1);
  const bytes = Buffer.from(encoded, 'base64');
  const maxBytes = type === 'application/pdf' ? 5_000_000 : 2_000_000;
  if (!bytes.length || bytes.length > maxBytes || bytes.toString('base64') !== encoded) {
    throw new RangeError('Invalid document size or encoding');
  }
  const signatures = {
    'application/pdf': ['255044462d'],
    'image/jpeg': ['ffd8ff'],
    'image/png': ['89504e470d0a1a0a'],
    'image/gif': ['474946383761', '474946383961'],
  };
  if (!signatures[type].some(hex => bytes.subarray(0, hex.length / 2).toString('hex') === hex)) {
    throw new RangeError('Document format does not match its type');
  }
  return bytes;
}

function openStore(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA secure_delete = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS students (
      uid TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL, revision TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, specialty TEXT NOT NULL,
      description TEXT NOT NULL, author TEXT NOT NULL, published INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS applications (
      role TEXT NOT NULL REFERENCES opportunities(id), uid TEXT NOT NULL REFERENCES students(uid) ON DELETE CASCADE,
      submitted INTEGER NOT NULL, PRIMARY KEY(role,uid)
    );
    CREATE TABLE IF NOT EXISTS documents (
      uid TEXT NOT NULL REFERENCES students ON DELETE CASCADE,
      field TEXT NOT NULL, name TEXT NOT NULL, bytes BLOB NOT NULL,
      PRIMARY KEY (uid, field)
    );
  `);
  for (const table of fieldTables) {
    db.exec(`CREATE TABLE IF NOT EXISTS ${table} (
      uid TEXT NOT NULL REFERENCES students ON DELETE CASCADE,
      field TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (uid, field)
    )`);
  }
  const version = db.prepare('SELECT revision FROM students WHERE uid = ?');
  const currentRevision = uid => version.get(uid)?.revision ?? 'new';

  function load(uid) {
    const profile = {};
    for (const table of fieldTables) {
      for (const row of db.prepare('SELECT field, value FROM ' + table + ' WHERE uid = ?').all(uid)) {
        profile[row.field] = JSON.parse(row.value);
      }
    }
    for (const row of db.prepare('SELECT field, name FROM documents WHERE uid = ?').all(uid)) {
      profile[row.field] = {name: row.name};
    }
    return {profile, revision: currentRevision(uid)};
  }

  function save(uid, email, input, expectedRevision) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RangeError('Invalid profile');
    const fields = {...input};
    const uploads = new Map();
    for (const [key, types] of documentTypes) {
      if (!Object.hasOwn(fields, key)) continue;
      const file = fields[key];
      if (typeof file?.name !== 'string' || !file.name.trim() || file.name.length > 255) {
        throw new RangeError('Invalid filename');
      }
      if (Object.hasOwn(file, 'content')) uploads.set(key, documentBytes(file.content, types));
      fields[key] = {name: file.name};
    }
    if (!validProfile(fields) || Buffer.byteLength(JSON.stringify(fields)) > 250_000) {
      throw new RangeError('Invalid profile');
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      if (expectedRevision !== currentRevision(uid)) {
        db.exec('ROLLBACK');
        return null;
      }
      const revision = randomUUID();
      db.prepare(`INSERT INTO students (uid,email,revision) VALUES (?,?,?)
        ON CONFLICT(uid) DO UPDATE SET email=excluded.email, revision=excluded.revision`).run(uid, email, revision);
      for (const table of fieldTables) db.prepare('DELETE FROM ' + table + ' WHERE uid = ?').run(uid);
      for (const [key, value] of Object.entries(fields)) {
        if (documentTypes.has(key)) continue;
        const section = key.split('/')[0];
        const table = sections.get(section) ?? 'profile_fields';
        db.prepare('INSERT INTO ' + table + ' (uid,field,value) VALUES (?,?,?)').run(uid, key, JSON.stringify(value));
      }
      for (const key of documentTypes.keys()) {
        if (!Object.hasOwn(fields, key)) {
          db.prepare('DELETE FROM documents WHERE uid=? AND field=?').run(uid, key);
        } else if (uploads.has(key)) {
          db.prepare('INSERT OR REPLACE INTO documents (uid,field,name,bytes) VALUES (?,?,?,?)')
            .run(uid, key, fields[key].name, uploads.get(key));
        } else if (db.prepare('SELECT name FROM documents WHERE uid=? AND field=?').get(uid, key)?.name !== fields[key].name) {
          throw new RangeError('Please reselect the file');
        }
      }
      db.exec('COMMIT');
      return revision;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function remove(uid, revision) {
    return db.prepare('DELETE FROM students WHERE uid=? AND revision=?').run(uid, revision).changes === 1 ||
      (revision === 'new' && currentRevision(uid) === 'new');
  }
  function listRoles(uid) {
    return db.prepare(`SELECT id,title,kind,specialty,description,
      EXISTS(SELECT 1 FROM applications WHERE role=id AND uid=?) AS applied
      FROM opportunities ORDER BY published DESC, id`).all(uid);
  }
  function publish(uid, role) {
    const id = randomUUID();
    db.prepare('INSERT INTO opportunities VALUES (?,?,?,?,?,?,?)')
      .run(id, role.title, role.kind, role.specialty, role.description, uid, Date.now());
    return id;
  }
  function apply(uid, role) {
    if (!version.get(uid)) return 'Save your profile before applying.';
    if (!db.prepare('SELECT id FROM opportunities WHERE id=?').get(role)) return 'Role no longer available.';
    db.prepare('INSERT INTO applications VALUES (?,?,?) ON CONFLICT(role,uid) DO NOTHING').run(role,uid,Date.now());
  }
  function applicants(role) {
    return db.prepare(`SELECT students.email FROM applications JOIN students USING(uid)
      WHERE role=? ORDER BY submitted`).all(role);
  }
  return {listRoles, publish, apply, applicants, load, save, remove, close: () => db.close()};
}

module.exports = {openStore};
