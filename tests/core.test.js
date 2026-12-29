"use strict";
const test=require("node:test"),a=require("node:assert/strict"),S=require("../core.js");
const sample=S.sample(),p=sample.projects[0],c=sample.changes[0];
test("decimal currency uses integer cents",()=>{a.equal(S.cents("12.34"),1234);a.equal(S.cents("0.01"),1);a.equal(S.cents("5"),500)});
test("invalid amounts rejected",()=>{for(const x of ["-1","1e3","3.141","", "1000000000000"])a.throws(()=>S.cents(x))});
test("decimal hours convert to integer minutes",()=>{a.equal(S.minutes("1.25"),75);a.equal(S.minutes("0.1"),6);a.equal(S.minutes("0.01"),1)});
test("hourly price rounds to nearest cent",()=>a.equal(S.price(1,1000),17));
test("sample labels and totals",()=>{a.equal(p.sample,true);const m=S.metric(p,sample.changes);a.equal(m.expectedFee,144000);a.equal(m.approvedQuote,24000);a.equal(m.openQuote,18000);a.equal(m.unbilledValue,6000);a.equal(m.allLogged,1335);a.equal(m.blendedRate,6472);a.equal(m.originalRate,6000)});
test("forecast shows loss if extra work is free",()=>{const q={...p,fee:100000,planned:1200};a.deepEqual(S.forecast(q,[],300,25000),{before:5000,free:4000,charged:5000})});
test("forecast avoids double counting current change",()=>a.deepEqual(S.forecast(p,sample.changes,c.estimate,c.quote,c.id),{before:6000,free:5000,charged:6000}));
test("no planned hours returns no forecast",()=>a.equal(S.forecast({...p,planned:0},sample.changes,60,1000),null));
test("approved requires recorded evidence",()=>a.throws(()=>S.change({...c,evidence:""}),/reference/));
test("included and unclear cannot be quoted",()=>{a.throws(()=>S.change({...c,category:"included"}));a.throws(()=>S.change({...c,category:"unclear",quote:0,status:"quoted"}))});
test("waived quote must be zero",()=>{a.throws(()=>S.change({...c,status:"waived"}));a.equal(S.change({...c,status:"waived",quote:0}).quote,0)});
test("declined or waived logged outside hours calculate potential value",()=>{const m=S.metric(p,[{...c,status:"waived",quote:0}]);a.equal(m.unbilledValue,18000);a.equal(m.approvedQuote,0)});
test("outside scope and included hours tracked separately",()=>{const m=S.metric(p,sample.changes);a.equal(m.loggedExtra,240);a.equal(m.allLogged,1335)});
test("project IDs isolate currency and totals",()=>{const m=S.metric({...p,id:"new-project",currency:"INR"},sample.changes);a.equal(m.approvedQuote,0);a.equal(m.allLogged,p.baseMinutes)});
test("revisions flag excess",()=>a.equal(S.metric({...p,revisionLimit:2,usedRevisions:3},[]).overRevisions,1));
test("valid dates only",()=>{a.throws(()=>S.project({...p,deadline:"2026-02-30"}));a.throws(()=>S.project({...p,deadline:"bad"}));a.equal(S.project({...p,deadline:""}).deadline,"")});
test("workspace requires known schema, unique IDs and referenced projects",()=>{a.throws(()=>S.validate({version:2,projects:[],changes:[]}));a.throws(()=>S.validate({...sample,projects:[p,p]}));a.throws(()=>S.validate({...sample,projects:[]}));a.throws(()=>S.validate({...sample,changes:[c,c]}));a.deepEqual(S.validate(JSON.parse(JSON.stringify(sample))),sample)});
test("unsafe or unknown enum rejected",()=>{a.throws(()=>S.change({...c,status:"paid"}));a.throws(()=>S.project({...p,currency:"XXX"}));a.throws(()=>S.change({...c,rate:1.2}));a.throws(()=>S.change({...c,projectId:"<x>"}))});
test("draft includes scoped fee and asks approval before work",()=>{const s=S.quoteDraft(p,sample.changes[1]);a.match(s,/\$180\.00/);a.match(s,/confirm the additional scope/);a.throws(()=>S.quoteDraft(p,sample.changes[2]))});
test("approved recap does not re-request approval",()=>{const s=S.quoteDraft(p,c);a.match(s,/approved change/);a.doesNotMatch(s,/Please confirm the additional scope/)});
test("waived recap accurately says no additional fee",()=>a.match(S.quoteDraft(p,{...c,status:"waived",quote:0}),/waiving/));
test("CSV escapes formula-like strings and quotes",()=>{const s=S.csv(p,[{...c,name:'=HYPERLINK("a")',description:'text, "quote"'}]);a.match(s,/\x27=HYPERLINK/);a.match(s,/text, ""quote""/);a.match(s,/quote_USD/)});
test("client records and linked projects survive validated backup",()=>{a.equal(sample.clients.length,1);a.equal(sample.projects[0].clientId,sample.clients[0].id);a.throws(()=>S.validate({...sample,clients:[]}));a.equal(S.client({id:"c",name:"Name",notes:"Private"}).notes,"Private")});
test("new calendar event model validates date and project references",()=>{a.equal(S.event({id:"e",title:"Review",date:"2027-01-02",projectId:p.id}).date,"2027-01-02");a.throws(()=>S.event({id:"e",title:"Review",date:"2027-02-30"}));a.throws(()=>S.validate({...sample,events:[{id:"e",title:"Due",date:"2027-01-01",projectId:"missing"}]}))});
const inv={id:"inv",projectId:p.id,number:"INV-01",seller:"Freelancer",buyer:"Client",currency:"USD",issued:"2026-12-30",due:"2027-01-13",lines:[{description:"Original fee",amount:120000},{description:"Extra",amount:24000}],status:"draft"};
test("invoice sums integer line amounts",()=>a.equal(S.invoiceTotal(S.invoice(inv)),144000));
test("invoice must have positive date ordering and line items",()=>{a.throws(()=>S.invoice({...inv,due:"2026-12-29"}));a.throws(()=>S.invoice({...inv,lines:[]}));a.throws(()=>S.invoice({...inv,lines:[{description:"Bad",amount:-1}]}))});
test("invoice status and references validate",()=>{a.throws(()=>S.invoice({...inv,status:"verified-paid"}));a.throws(()=>S.validate({...sample,invoices:[{...inv,projectId:"missing"}]}));a.equal(S.validate({...sample,invoices:[inv]}).invoices.length,1)});
test("duplicate numbers are rejected case-insensitively",()=>a.throws(()=>S.validate({...sample,invoices:[inv,{...inv,id:"inv2",number:"inv-01"}]})));
test("workspace summary labels sample-only records and counts decisions without money",()=>{
 const summary=S.workspaceSummary(sample,"2027-01-09","2027-01-16");
 a.deepEqual(summary,{sampleMode:true,hasSample:true,openProjects:1,clients:1,decisions:2,dueSoon:1,overdue:0});
});
test("workspace summary excludes sample records when real records exist",()=>{
 const mixed={...sample,clients:[...sample.clients,{...sample.clients[0],id:"real-client",sample:false}],projects:[...sample.projects,
 {...p,id:"real1",clientId:"real-client",sample:false,currency:"INR",deadline:"2026-12-29"},
 {...p,id:"real2",clientId:"real-client",sample:false,currency:"EUR",deadline:"2027-01-06"},
 {...p,id:"real3",clientId:"real-client",sample:false,stage:"completed",deadline:"2026-12-01"}],
 changes:[...sample.changes,{...sample.changes[1],id:"realc",projectId:"real2"}]};
 a.deepEqual(S.workspaceSummary(mixed,"2026-12-30","2027-01-06"),{sampleMode:false,hasSample:true,openProjects:2,clients:1,decisions:1,dueSoon:1,overdue:1});
});
test("workspace summary validates date range and flags no sample for a blank workspace",()=>{
 const d={projects:[],clients:[],changes:[]};
 a.deepEqual(S.workspaceSummary(d,"2026-12-30","2027-01-06"),{sampleMode:false,hasSample:false,openProjects:0,clients:0,decisions:0,dueSoon:0,overdue:0});
 a.throws(()=>S.workspaceSummary(d,"2027-01-07","2027-01-06"));
});
