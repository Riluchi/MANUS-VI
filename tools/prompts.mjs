// Keep prompts for visitors without installing a skill in sync with Web Studio.
import {readFileSync, writeFileSync, mkdirSync} from "node:fs";
import {promptFor} from "../web/prompt.mjs";
mkdirSync(new URL("../prompts/",import.meta.url),{recursive:true});
for(const lang of ["ja","en"])for (const mode of ["2d","3d"]){
  const prompt=promptFor(lang==="ja"?"ここをお題に置き換える":"replace this with your subject",mode,lang)+"\n";
  const url=new URL(`../prompts/${mode}-${lang}.txt`,import.meta.url);
  if(process.argv.includes("--check")){
    if(readFileSync(url,"utf8")!==prompt)throw Error("Regenerate with node tools/prompts.mjs");
  }else writeFileSync(url,prompt);
}
