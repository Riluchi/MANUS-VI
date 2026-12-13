// Recheck sanitized readings of real LineRenderers, without simulating networking.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import test from "node:test";
import {compile} from "../../web/engine/index.mjs";

const read=path=>readFileSync(new URL("../../"+path,import.meta.url),"utf8");
const data=JSON.parse(read("docs/replay.json"));
const strokes=file=>compile(read(file)).strokes.map(path=>path.map(p=>p.join(",")).join("/"));
const sail=strokes("examples/Sail.txt"), cube=strokes("unity/Assets/AITrail/Station/CubeSample.txt");

for(const run of [data.pair, data.early_three, data.three].filter(Boolean)){
  test("Recorded geometry, stroke order and origin: "+run.expected_clients+" clients "+run.status,()=>{
    const poses=[];
    assert.ok(run.observations.length>=run.expected_clients);
    for(const obs of run.observations){
      assert.ok(run.events[obs.client].includes(obs.scene));
      const paths=obs.coordinates.split("|");
      const sample=obs.scene==="CUBE"?cube:sail;
      assert.deepEqual(paths,obs.stroke_indices.map(i=>sample[i-1]));
      assert.deepEqual([...paths].sort(),[...sample].sort());
      const digest=createHash("sha256").update([...paths].sort().join("|")).digest("hex");
      assert.equal(digest,obs.geometry_sha256);
      if(run.order_differences.includes(obs.client+"/"+obs.scene))assert.notDeepEqual(paths,sample);
      else assert.deepEqual(paths,sample);
      if(obs.scene==="CUBE"){
        assert.equal(obs.pose.length,7);
        poses.push(obs.pose);
      }
    }
    if(run.status==="FAIL"){
      assert.ok(run.errors.includes("PARTICIPANTS"));
      assert.ok(!run.events["2"].includes("CUBE"));
    }else{
      assert.ok(run.cube_pose_consistent);
      assert.equal(poses.length,run.expected_clients);
      for(const pose of poses)assert.deepEqual(pose,poses[0]);
      for(const events of Object.values(run.events)){
        assert.ok(events.includes("HANDOFF"));
        assert.ok(events.includes("EMPTY"));
        assert.ok(events.includes("CUBE"));
        assert.equal(events.at(-1),"DONE");
      }
    }
    if(run.expected_clients===3){
      const late=run.observations.find(o=>o.client===3 && o.scene==="RESTORED");
      assert.equal(late.stroke_indices.length,16);
      assert.equal(late.coordinates.split(/[|/]/).length,99);
    }
  });
}
