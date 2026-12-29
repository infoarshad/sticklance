"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync("index.html","utf8"),declared=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
class E{constructor(t=""){this.tag=t;this.value="";this.textContent="";this.children=[];this.hidden=false;this.disabled=false;this.files=[];this.style={};this.classList={toggle(){}};this.dataset={};this.open=false}
 append(...args){this.children.push(...args)} replaceChildren(...args){this.children=[...args]} remove(){} click(){if(!this.disabled&&this.onclick)return this.onclick()} setAttribute(){} showModal(){this.open=true} close(){this.open=false} focus(){} select(){} }
const e={},p=["overview","scope","changes","backup"].map(x=>{let n=new E();n.id="page-"+x;return n}),nav=p.map(x=>{let n=new E();n.dataset.page=x.id.slice(5);return n});
const doc={getElementById(id){assert.ok(declared.has(id),"Missing id "+id);return e[id]??=new E()},createElement:t=>new E(t),querySelectorAll:s=>s===".page"?p:s===".nav"?nav:[],body:new E()};
const $=doc.getElementById;for(const [k,v] of Object.entries({filter:"all"}))$(k).value=v;
const downloads=[],storage={},clipboard=[];let allowConfirm=true;
const ctx=vm.createContext({document:doc,URL:class extends URL{static createObjectURL(b){downloads.push(b);return"blob:test"}static revokeObjectURL(){}},Blob,localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v},navigator:{clipboard:{writeText:async v=>clipboard.push(v)}},window:{scrollTo(){}},setTimeout:()=>{},clearTimeout(){},confirm:()=>allowConfirm,console});
for(const f of ["core.js","app.js"])vm.runInContext(fs.readFileSync(f,"utf8"),ctx);
const submit=el=>el.onsubmit({preventDefault(){}});
(async()=>{
 assert.equal($("dashboard").hidden,true);$("demo").click();assert.equal($("sampleFlag").hidden,false);assert.equal($("expectedFee").textContent,"$1,440.00");assert.equal($("riskValue").textContent,"$60.00");
 $("newProject").click();assert.equal($("projectDialog").open,true);for(const [k,v] of Object.entries({pName:"Private test",pClient:"Example",pCurrency:"USD",pFee:"1000",pRate:"50",pPlanned:"20",pActual:"15",pLimit:"2",pUsed:"3"}))$(k).value=v;submit($("projectForm"));assert.equal($("heading").textContent,"Private test");assert.equal($("revisionBadge").textContent,"1 over limit");assert.equal($("sampleFlag").hidden,true);
 $("logFromOverview").click();$("cClass").value="outside";$("cClass").onchange();$("cName").value="New pricing page";$("cEstimate").value="5";$("cActual").value="2";$("calcQuote").click();assert.equal($("cQuote").value,"250.00");assert.equal($("beforeRate").textContent,"$50.00/h");assert.equal($("freeRate").textContent,"$40.00/h");assert.equal($("chargedRate").textContent,"$50.00/h");
 $("cStatus").value="approved";$("cStatus").onchange();submit($("changeForm"));assert.match($("cError").textContent,/approval reference/);assert.equal($("changeDialog").open,true);$("cEvidence").value="Example approved message";submit($("changeForm"));assert.equal($("expectedFee").textContent,"$1,250.00");assert.equal($("changeDialog").open,false);
 $("filter").value="approved";$("filter").onchange();assert.equal($("requestList").children.length,1);const actions=$("requestList").children[0].children[3];actions.children[1].click();assert.match($("draftText").value,/Thanks for confirming/);await $("copyDraft").click();assert.match(clipboard[0],/\$250.00/);
 $("exportCsv").click();assert.match(await downloads.at(-1).text(),/New pricing page/);assert.match(await downloads.at(-1).text(),/quote_USD/);$("exportJson").click();const backup=await downloads.at(-1).text();assert.equal(JSON.parse(backup).projects.length,2);
 $("restore").files=[{size:backup.length,text:async()=>backup}];allowConfirm=false;await $("restore").onchange();assert.equal(JSON.parse(storage["sticklance-v1"]).projects.length,2);
 $("restore").files=[{size:2,text:async()=>"{}"}];await $("restore").onchange();assert.match($("toast").textContent,/Restore failed/);
 $("restore").files=[{size:backup.length,text:async()=>JSON.stringify({version:1,projects:[],changes:[]})}];allowConfirm=true;await $("restore").onchange();assert.equal($("emptyOverview").hidden,false);assert.equal(JSON.parse(storage["sticklance-v1"]).projects.length,0);
 console.log("PASS: actual app UI script DOM contract — sample isolation, project save, revision alert, live forecast, quote, missing approval refusal, approval, filter, recap, copy, CSV, JSON backup, cancelled/invalid/confirmed restore.");
})().catch(e=>{console.error(e);process.exit(1)})
