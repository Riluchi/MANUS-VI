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

for(const run of [data.pair, data.early_three, data.three]){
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
      assert.equal(run,data.early_three);
      assert.ok(run.errors.includes("PARTICIPANTS"));
      assert.ok(!run.events["2"].includes("CUBE"));
    }else{
      assert.equal(run.status,run===data.three?"ORDER_DIFFERENCE":"PASS");
      assert.deepEqual(run.errors,[]);
      assert.deepEqual(run.order_differences,run===data.three?["3/RESTORED"]:[]);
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
      assert.deepEqual(late.stroke_indices,[16,...Array.from({length:15},(_,i)=>i+1)]);
      assert.equal(late.coordinates.split(/[|/]/).length,99);
    }
  });
}

test("Live catalog requires a separate Run for each preview and a cleared board",()=>{
  const {catalog}=data;
  assert.equal(catalog.status,"PASS");
  assert.equal(catalog.network_sync,"NOT_TESTED");
  assert.deepEqual(catalog.events,["TAKE","GRANTED","REQUEST","PREVIEW","RUN","DRAWN","VERIFIED",
    "CLEARED","MODE3D","REQUEST","PREVIEW","RUN","DRAWN","VERIFIED","DONE"]);
  for(const [id,paths] of [["100001",sail],["300001",strokes("examples/King.txt")]]){
    const work=catalog.works[id];
    assert.ok(work.requested&&work.preview_empty&&work.explicit_run&&work.verified);
    assert.ok(work.preview_ms>=1500&&work.residual_um_ceiling<1000);
    const counts=paths.map(s=>s.split("/").length);
    assert.deepEqual(work.point_counts,counts);
    assert.equal(work.strokes,counts.length);
    assert.equal(work.points,counts.reduce((a,b)=>a+b,0));
  }
});

test("Long input, local visibility, late drawing, idle and mid-stroke disconnect",()=>{
  const {field}=data, w=field.events["2"],owl=strokes("examples/Owl.txt");
  const digest=paths=>createHash("sha256").update(paths.join("|")).digest("hex");
  assert.equal(field.inputCharactersLF,read("examples/Owl.txt").length);
  assert.equal(field.manualPaste,false);
  assert.equal(field.visualReview,false);
  assert.equal(field.status,"ORDER_DIFFERENCE");
  assert.deepEqual(field.orderDifferences,["3/6/VISIBLE"]);
  assert.deepEqual(Object.keys(field.measurements).sort(),[
    "1/14/REDRAWN","1/4/HIDDEN","1/6/VISIBLE","2/4/VISIBLE","2/6/VISIBLE","3/14/REDRAWN","3/6/VISIBLE"
  ]);
  for(const [name,item] of Object.entries(field.measurements)){
    const paths=name.endsWith("REDRAWN")?sail:owl;
    const rotated=field.orderDifferences.includes(name);
    assert.equal(item.strokes,paths.length);
    assert.equal(item.points,paths.join("|").split(/[|/]/).length);
    assert.equal(item.enabled,name!=="1/4/HIDDEN");
    assert.equal(item.enumerationMatches,!rotated);
    assert.ok(item.maxErrorCeilingMicrometres<1000);
    assert.equal(item.geometry,digest([...paths].sort()));
    assert.equal(item.enumeration,digest(rotated?[paths.at(-1),...paths.slice(0,-1)]:paths));
  }
  assert.equal(field.inputToVerifiedVisibleMs,w["4/VISIBLE"].ms-w["4/INPUT"].ms);
  assert.equal(field.renewToAvailableMs,w["7/EXPIRED"].ms-w["7/RENEW"].ms);
  assert.ok(field.renewToAvailableMs>=120000&&field.renewToAvailableMs<140000);
  assert.equal(w["2/STOPPED"].ink,field.events["1"]["2/STOPPED"].ink);
  assert.equal(w["10/DROP_READY"].ink,6);
  for(const log of Object.values(field.events)){
    assert.equal(log["7/EXPIRED"].ink,231);
    assert.equal(log["8/GRANTED"].revision,3);
    assert.equal(log["9/EMPTY"].ink,0);
    if(log===w)continue;
    assert.equal(log["11/DEPARTED"].ink,30);
    assert.equal(log["12/GRANTED"].revision,5);
    assert.equal(log["13/EMPTY"].ink,0);
    assert.equal(log["15/DONE"].ink,16);
  }
});

test("A late joiner keeps the relocated King as the first manager leaves, then clears and redraws",()=>{
  const {pose}=data,king=strokes("examples/King.txt");
  const digest=paths=>createHash("sha256").update(paths.join("|")).digest("hex");
  assert.equal(pose.status,"ORDER_DIFFERENCE");
  assert.equal(pose.newManager,2);
  assert.deepEqual(pose.orderDifferences,["3/5/KING","3/7/KING","3/8/KING"]);
  assert.notDeepEqual(pose.initialPose.slice(0,3),pose.drawingPose.slice(0,3));
  assert.notDeepEqual(pose.initialPose.slice(3),pose.drawingPose.slice(3));
  assert.deepEqual(pose.events["1"]["3/RUN"].pose,pose.drawingPose);
  assert.equal(pose.events["1"]["6/RETIRE"].manager,1);
  const snapshots=["1/3/KING","1/5/KING","2/3/KING","2/5/KING","2/7/KING","2/8/KING",
    "2/11/SAIL","3/5/KING","3/7/KING","3/8/KING","3/11/SAIL"];
  assert.deepEqual(Object.keys(pose.measurements).sort(),snapshots.sort());
  for(const name of snapshots){
    const rec=pose.measurements[name], sample=name.endsWith("KING")?king:sail;
    const movedLast=pose.orderDifferences.includes(name);
    assert.equal(rec.strokes,sample.length);
    assert.equal(rec.points,sample===king?775:99);
    assert.ok(rec.maxResidualUmCeiling<1000);
    assert.equal(rec.geometry,digest([...sample].sort()));
    assert.equal(rec.enumeration,digest(movedLast?[sample.at(-1),...sample.slice(0,-1)]:sample));
    const event=pose.events[name[0]][name.slice(2)];
    if(sample===king){
      assert.deepEqual(event.pose,pose.drawingPose);
      assert.equal(event.locked,1);
    }
  }
  for(const id of ["2","3"]){
    const log=pose.events[id];
    assert.equal(log["6/RELEASED"].revision,2);
    assert.equal(log["7/KING"].manager,2);
    assert.equal(log["8/KING"].revision,3);
    assert.equal(log["9/EMPTY"].strokes,0);
    assert.equal(log["9/EMPTY"].locked,0);
    assert.equal(log["12/DONE"].strokes,16);
  }
});
