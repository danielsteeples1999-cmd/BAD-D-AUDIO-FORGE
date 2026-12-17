#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const { findPairCandidates, normalizeTake } = require("./suno-pair-adapter.cjs");

const sharedSource = [
 {id:"clip-1",title:"Remix A",created_at:"2026-01-01T00:00:00Z",metadata:{cover_audio_id:"source-1",model:"v5.5",duration:180}},
 {id:"clip-2",title:"Remix A",created_at:"2026-01-01T00:00:00Z",metadata:{cover_audio_id:"source-1",model:"v5.5",duration:182}}
];
const sameGeneration = [
 {id:"clip-3",title:"Original",created_at:"2026-01-02T00:00:00Z",metadata:{model:"v5.5",type:"generate",style:"dark hip-hop",controls:{weirdness:0.4}}},
 {id:"clip-4",title:"Original",created_at:"2026-01-02T00:00:00Z",metadata:{model:"v5.5",type:"generate",style:"dark hip-hop",controls:{weirdness:0.4}}}
];
const titleOnly = [
 {id:"clip-5",title:"Same Name",created_at:"2026-01-03T00:00:00Z",metadata:{model:"v5.5",style:"A"}},
 {id:"clip-6",title:"Same Name",created_at:"2026-01-04T00:00:00Z",metadata:{model:"v5.5",style:"A"}}
];
const ambiguousSource = [
 {id:"clip-7",title:"Three-way",created_at:"2026-01-05T00:00:00Z",metadata:{cover_audio_id:"source-3"}},
 {id:"clip-8",title:"Three-way",created_at:"2026-01-05T00:00:00Z",metadata:{cover_audio_id:"source-3"}},
 {id:"clip-9",title:"Three-way",created_at:"2026-01-05T00:00:00Z",metadata:{cover_audio_id:"source-3"}}
];
const reusedSourceAcrossGenerations = [
 {id:"clip-10",title:"Remix generation one",created_at:"2026-01-06T00:00:00Z",metadata:{cover_audio_id:"source-4"}},
 {id:"clip-11",title:"Remix generation two",created_at:"2026-01-07T00:00:00Z",metadata:{cover_audio_id:"source-4"}}
];
const records = [...sharedSource,...sameGeneration,...titleOnly,...ambiguousSource,...reusedSourceAcrossGenerations,sharedSource[0]];
const pairs = findPairCandidates(records, {
 "clip-1":{status:"complete",bpm:90,key:"A minor",time_signature:4,duration_s:180,sections:[{},{}]},
 "clip-2":{status:"complete",bpm:91,key:"A minor",time_signature:4,duration_s:182,sections:[{},{}]}
});
assert.equal(pairs.length,2);
assert.equal(pairs[0].lineage_confidence,"exact_shared_source");
assert.equal(pairs[1].lineage_confidence,"same_generation_timestamp");
assert.equal(pairs[0].takes[0].time_signature,"4/4");
assert.equal(pairs[0].takes[0].section_count,2);
assert.equal(pairs[0].takes[0].analysis_status,"complete");
assert.ok(!pairs.some(pair=>pair.takes.some(take=>take.clip_ref==="clip-5"||take.clip_ref==="clip-6")));
assert.ok(!pairs.some(pair=>pair.takes.some(take=>take.clip_ref==="clip-7"||take.clip_ref==="clip-8"||take.clip_ref==="clip-9")));
assert.ok(!pairs.some(pair=>pair.takes.some(take=>take.clip_ref==="clip-10"||take.clip_ref==="clip-11")));
assert.equal(normalizeTake({id:"pending",metadata:{duration:123}},null).analysis_status,"unknown");
console.log(JSON.stringify({
 status:"PROVEN",
 test:"AUDIO-SUNO-ADAPTER-001",
 checks:[
  "exact source references identify lineage pairs",
  "timestamp plus matching generation metadata identifies candidates",
  "title similarity alone never creates a pair",
  "three-or-more source matches remain ambiguous",
  "a source reused in separate generations is not mispaired",
  "exact clip IDs are deduplicated",
  "Suno analysis fields normalize to the pair contract"
 ]
},null,2));
