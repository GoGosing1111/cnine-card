export async function prepareTerritoryRounds(db) {
  const sql = `CREATE TABLE territory_war_v3_rounds(id INTEGER PRIMARY KEY,status TEXT,starts_at TEXT,
    ends_at TEXT,settled_at TEXT,updated_at TEXT,recruitment_ends_at TEXT)`;
  if (db.execSchema) await db.execSchema([sql]);
  else await db.prepare(sql).run();
}
