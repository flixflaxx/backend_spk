import { pool } from '../../config/database.js'

function mapCriterion(c, rules = []) {
  return {
    code: c.code,
    name: c.name,
    type: c.type,
    weight: Number(c.weight),
    unit: c.unit,
    scaleMin: c.scale_min,
    scaleMax: c.scale_max,
    sortOrder: c.sort_order,
    subcriteriaRules: rules,
  }
}

export async function listCriteriaWithSubcriteria(executor) {
  const db = executor || pool
  const [criteriaRows] = await db.execute(
    `SELECT code, name, type, weight, unit, scale_min, scale_max, sort_order
     FROM criteria
     ORDER BY sort_order ASC, code ASC`
  )
  const [ruleRows] = await db.execute(
    `SELECT id, criterion_code, category_label, raw_score, priority_impact, sort_order
     FROM subcriteria_rules
     ORDER BY sort_order ASC, id ASC`
  )

  const ruleMap = new Map()
  for (const r of ruleRows) {
    if (!ruleMap.has(r.criterion_code)) {
      ruleMap.set(r.criterion_code, [])
    }
    ruleMap.get(r.criterion_code).push({
      id: r.id,
      criterionCode: r.criterion_code,
      categoryLabel: r.category_label,
      rawScore: r.raw_score,
      priorityImpact: r.priority_impact,
      sortOrder: r.sort_order,
    })
  }

  return criteriaRows.map((c) => mapCriterion(c, ruleMap.get(c.code) || []))
}

export async function findCriterionByCode(executor, code) {
  const db = executor || pool
  const [rows] = await db.execute(
    `SELECT code, name, type, weight, unit, scale_min, scale_max, sort_order
     FROM criteria
     WHERE code = ?
     LIMIT 1`,
    [code]
  )
  if (rows.length === 0) return null

  const [rules] = await db.execute(
    `SELECT id, criterion_code, category_label, raw_score, priority_impact, sort_order
     FROM subcriteria_rules
     WHERE criterion_code = ?
     ORDER BY sort_order ASC, id ASC`,
    [code]
  )

  return mapCriterion(
    rows[0],
    rules.map((r) => ({
      id: r.id,
      criterionCode: r.criterion_code,
      categoryLabel: r.category_label,
      rawScore: r.raw_score,
      priorityImpact: r.priority_impact,
      sortOrder: r.sort_order,
    }))
  )
}

export async function countCriteria(conn) {
  const [rows] = await conn.execute(`SELECT COUNT(*) AS total FROM criteria`)
  return rows[0]?.total || 0
}

export async function insertCriterion(conn, c) {
  await conn.execute(
    `INSERT INTO criteria (code, name, type, weight, unit, scale_min, scale_max, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [c.code, c.name, c.type, c.weight, c.unit, c.scaleMin, c.scaleMax, c.sortOrder]
  )
}

export async function updateCriterionFields(conn, code, updates) {
  const fieldMap = {
    name: 'name',
    type: 'type',
    weight: 'weight',
    unit: 'unit',
    scaleMin: 'scale_min',
    scaleMax: 'scale_max',
    sortOrder: 'sort_order',
  }

  const sets = []
  const params = []

  for (const [key, col] of Object.entries(fieldMap)) {
    if (updates[key] !== undefined) {
      sets.push(`${col} = ?`)
      params.push(updates[key])
    }
  }
  if (sets.length === 0) return

  params.push(code)
  await conn.execute(`UPDATE criteria SET ${sets.join(', ')} WHERE code = ?`, params)
}

export async function deleteCriterion(conn, code) {
  await conn.execute(`DELETE FROM criteria WHERE code = ?`, [code])
}

export async function replaceSubcriteria(conn, criterionCode, rules) {
  await conn.execute(`DELETE FROM subcriteria_rules WHERE criterion_code = ?`, [criterionCode])
  for (const r of rules) {
    await conn.execute(
      `INSERT INTO subcriteria_rules (criterion_code, category_label, raw_score, priority_impact, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
      [criterionCode, r.categoryLabel, r.rawScore, r.priorityImpact, r.sortOrder]
    )
  }
}
