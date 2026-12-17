#!/usr/bin/env node
"use strict";

function metadataOf(record) {
  return record && record.metadata && typeof record.metadata === "object" ? record.metadata : {};
}

function sourceSignature(record) {
  const m = metadataOf(record);
  const refs = [];
  for (const field of ["cover_audio_id", "extend_audio_id"]) {
    if (typeof m[field] === "string" && m[field]) refs.push(field + ":" + m[field]);
  }
  for (const field of ["reference_audio_ids", "mashup_clip_ids"]) {
    if (Array.isArray(m[field]) && m[field].length) {
      refs.push(field + ":" + [...m[field]].map(String).sort().join(","));
    }
  }
  return refs.length ? refs.sort().join("|") : null;
}

function generationSignature(record) {
  const m = metadataOf(record);
  if (!record.created_at || !record.title) return null;
  return JSON.stringify({
    created_at: record.created_at,
    title: record.title,
    model: m.model || null,
    type: m.type || null,
    style: m.style || null,
    controls: m.controls || null
  });
}

function normalizeTake(record, analysis = null) {
  const m = metadataOf(record);
  const a = analysis || {};
  const sectionCount = Array.isArray(a.sections) ? a.sections.length : null;
  return {
    clip_ref: String(record.id || "unknown"),
    analysis_status: a.status || "unknown",
    bpm: typeof a.bpm === "number" ? a.bpm : null,
    key: typeof a.key === "string" ? a.key : null,
    time_signature: a.time_signature == null ? null : String(a.time_signature) + (typeof a.time_signature === "number" ? "/4" : ""),
    duration_s: typeof a.duration_s === "number" ? a.duration_s : (typeof m.duration === "number" ? m.duration : null),
    section_count: sectionCount
  };
}

function findPairCandidates(records, analyses = {}) {
  const unique = new Map();
  for (const record of records || []) {
    if (record && record.id && !unique.has(String(record.id))) unique.set(String(record.id), record);
  }
  const sourceGroups = new Map();
  const generationGroups = new Map();

  for (const record of unique.values()) {
    const source = sourceSignature(record);
    if (source && record.created_at) {
      // A shared source can be reused across separate remix generations.
      // Require the exact generation timestamp as well as the source ID.
      const sourceGeneration = source + "@" + record.created_at;
      if (!sourceGroups.has(sourceGeneration)) sourceGroups.set(sourceGeneration, []);
      sourceGroups.get(sourceGeneration).push(record);
      continue;
    }
    const generation = generationSignature(record);
    if (generation) {
      if (!generationGroups.has(generation)) generationGroups.set(generation, []);
      generationGroups.get(generation).push(record);
    }
  }

  const candidates = [];
  for (const [signature, group] of sourceGroups) {
    if (group.length === 2) {
      candidates.push({
        pair_id: "source-linked-" + candidates.length,
        lineage_confidence: "exact_shared_source",
        takes: group.map(record => normalizeTake(record, analyses[record.id]))
      });
    }
  }
  for (const [signature, group] of generationGroups) {
    if (group.length === 2) {
      candidates.push({
        pair_id: "same-generation-" + candidates.length,
        lineage_confidence: "same_generation_timestamp",
        takes: group.map(record => normalizeTake(record, analyses[record.id]))
      });
    }
  }
  return candidates;
}

module.exports = { findPairCandidates, normalizeTake, sourceSignature, generationSignature };
