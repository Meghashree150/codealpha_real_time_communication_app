import pg from 'pg';
import { randomBytes } from 'node:crypto';
const id = () => randomBytes(12).toString('hex');
const userColumns = 'id, name, email, password_hash AS "passwordHash"';
const fileColumns = 'id, room, uploader, storage, name, size, created_at AS "createdAt"';

export async function openPostgresStore(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 5 });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rtc_users (
      id text PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL, password_hash text NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rtc_rooms (
      code text PRIMARY KEY, owner text NOT NULL, members text[] NOT NULL, strokes jsonb NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS rtc_files (
      id text PRIMARY KEY, room text NOT NULL REFERENCES rtc_rooms(code), uploader text NOT NULL,
      storage text NOT NULL, name text NOT NULL, size integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS rtc_files_room ON rtc_files(room);
    CREATE TABLE IF NOT EXISTS rtc_blobs (storage text PRIMARY KEY, bytes bytea NOT NULL);
    ALTER TABLE rtc_rooms ADD COLUMN IF NOT EXISTS messages jsonb NOT NULL DEFAULT '[]';
  `);
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0] || null;
  return {
    close: () => pool.end(),
    createUser: u => one(`INSERT INTO rtc_users(id,name,email,password_hash) VALUES($1,$2,$3,$4) RETURNING ${userColumns}`, [id(), u.name, u.email, u.passwordHash]),
    findUser: email => one(`SELECT ${userColumns} FROM rtc_users WHERE email=$1`, [email]),
    userById: userId => one(`SELECT ${userColumns} FROM rtc_users WHERE id=$1`, [userId]),
    createRoom: r => one('INSERT INTO rtc_rooms(code,owner,members,strokes) VALUES($1,$2,$3,$4::jsonb) RETURNING *', [r.code, r.owner, r.members, JSON.stringify(r.strokes)]),
    findRoom: code => one('SELECT * FROM rtc_rooms WHERE code=$1', [code]),
    addMember: (code, userId) => one('UPDATE rtc_rooms SET members=CASE WHEN $2=ANY(members) THEN members ELSE array_append(members,$2) END WHERE code=$1 RETURNING *', [code, userId]),
    async stroke(code, stroke) {
      await pool.query(`UPDATE rtc_rooms SET strokes=(CASE WHEN jsonb_array_length(strokes)>=2000 THEN strokes-0 ELSE strokes END) || jsonb_build_array($2::jsonb) WHERE code=$1`, [code, JSON.stringify(stroke)]);
    },
    async clearBoard(code) { await pool.query("UPDATE rtc_rooms SET strokes='[]'::jsonb WHERE code=$1", [code]); },
    async message(code, message) {
      await pool.query(`UPDATE rtc_rooms SET messages=(CASE WHEN jsonb_array_length(messages)>=200 THEN messages-0 ELSE messages END) || jsonb_build_array($2::jsonb) WHERE code=$1`, [code, JSON.stringify(message)]);
    },
    createFile: f => one(`INSERT INTO rtc_files(id,room,uploader,storage,name,size) VALUES($1,$2,$3,$4,$5,$6) RETURNING ${fileColumns}`, [id(), f.room, f.uploader, f.storage, f.name, f.size]),
    async listFiles(room) { return (await pool.query(`SELECT ${fileColumns} FROM rtc_files WHERE room=$1 ORDER BY created_at DESC`, [room])).rows; },
    findFile: fileId => one(`SELECT ${fileColumns} FROM rtc_files WHERE id=$1`, [fileId]),
    async putBlob(storage, bytes) { await pool.query('INSERT INTO rtc_blobs(storage,bytes) VALUES($1,$2)', [storage, bytes]); },
    async getBlob(storage) { const row = await one('SELECT bytes FROM rtc_blobs WHERE storage=$1', [storage]); if (!row) throw new Error('File missing'); return row.bytes; },
    async deleteBlob(storage) { await pool.query('DELETE FROM rtc_blobs WHERE storage=$1', [storage]); }
  };
}
