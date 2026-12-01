import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PET_ART_CATALOG} from '../../shared/pet-art-catalog-v1.mjs';
import {PET_CMS_KEY, validatePetCmsDocument} from '../../shared/pet-cms-v1.mjs';

export const petCode = 'PET-DDUNG-JOEUN';
const requestId = 'melbbang-joeun-appearance-20261201';
const operation = 'ops:pet:melbbang-joeun:20261201:v1';
const auditAction = 'OPS_PET_APPEARANCE_REPLACEMENT';
const art = PET_ART_CATALOG.find(pet => pet.code === petCode);
const media = JSON.parse(readFileSync(new URL('../../assets/ui/pets/rework-20261114/codex-v3/pets.json', import.meta.url)))[petCode];
const previousBase = 'assets/ui/pets/ddung-joeun-20261116/pet-ddung-joeun-';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function target(document) {
  const matches = document.pets.filter(pet => pet.code === petCode);
  assert.equal(matches.length, 1, 'Expected one original pet code');
  return matches[0];
}

export function replaceAppearance(document) {
  const previous = target(document);
  assert.equal(previous.name, '뚱조은');
  assert.equal(previous.sourceArt, previousBase + 'approved.png');
  assert.equal(previous.battleSprite, previousBase + 'portrait.webp');
  assert.equal(art.name, '멜빵조은');
  assert.equal(media.source, art.sourceArt);
  assert.equal(media.sourceSha256, art.sha256);
  const updated = {...previous, name: art.name, sourceArt: art.sourceArt, battleSprite: media.portrait.slice(1),
    notes: [previous.notes, '2026-12-01 멜빵조은으로 이름과 원화 교체.'].filter(Boolean).join('\n')};
  const next = {...document, pets: document.pets.map(pet => pet === previous ? updated : pet)};
  assert.deepEqual(validatePetCmsDocument(next), next);
  return next;
}

export async function applyAppearance(db, {commit = false} = {}) {
  await db.query('BEGIN');
  try {
    await db.query("SET LOCAL lock_timeout = '5s'");
    await db.query("SET LOCAL statement_timeout = '15s'");
    const {rows: [row]} = await db.query('SELECT value FROM app_meta WHERE key=$1 FOR UPDATE', [PET_CMS_KEY]);
    const before = JSON.parse(row.value);
    const {rows: receipts} = await db.query('SELECT id::text, after_data FROM admin_logs WHERE action_type=$1 AND target_id=$2', [auditAction, operation]);
    if (receipts.length) {
      assert.equal(receipts.length, 1);
      const receipt = receipts[0];
      const after = typeof receipt.after_data === 'string' ? JSON.parse(receipt.after_data) : receipt.after_data;
      const current = target(before.document);
      for (const field of ['name', 'sourceArt', 'battleSprite']) assert.equal(current[field], after.pet[field]);
      await db.query('ROLLBACK');
      return {replayed: true, auditId: receipt.id, revision: after.revision, currentRevision: before.revision};
    }

    const document = replaceAppearance(before.document);
    const {rows: [owner]} = await db.query("SELECT id FROM users WHERE UPPER(role)='OWNER' AND UPPER(COALESCE(status,'ACTIVE'))='ACTIVE' ORDER BY id LIMIT 1");
    assert(owner, 'Missing operations owner');
    const revision = before.revision + 1;
    const createdAt = new Date().toISOString();
    const audit = {requestId, payloadHash: hash([String(owner.id), before.revision, document]), actorId: owner.id, revision, createdAt};
    const next = {...before, document, revision, updatedAt: createdAt, updatedBy: owner.id, audit: [audit, ...before.audit].slice(0, 50)};
    const updated = await db.query('UPDATE app_meta SET value=$1, updated_at=CURRENT_TIMESTAMP WHERE key=$2 AND value=$3', [JSON.stringify(next), PET_CMS_KEY, row.value]);
    assert.equal(updated.rowCount ?? updated.affectedRows, 1);
    const history = [before, next].map(state => JSON.stringify({revision: state.revision, pet: target(state.document), documentHash: hash(state.document)}));
    const {rows: [entry]} = await db.query('INSERT INTO admin_logs(admin_id,action_type,target_type,target_id,before_data,after_data) VALUES($1,$2,$3,$4,$5,$6) RETURNING id::text',
      [owner.id, auditAction, 'PET_CMS', operation, ...history]);
    const {rows: [saved]} = await db.query('SELECT value FROM app_meta WHERE key=$1', [PET_CMS_KEY]);
    assert.deepEqual(JSON.parse(saved.value), next);
    await db.query(commit ? 'COMMIT' : 'ROLLBACK');
    return {replayed: false, committed: commit, auditId: entry.id, previousRevision: before.revision, revision, petCount: document.pets.length, pet: target(document)};
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}
