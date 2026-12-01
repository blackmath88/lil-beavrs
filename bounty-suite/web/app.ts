import type { Core } from "cytoscape";
import type { Snapshot } from "../workspace.ts";
import {category, graphView, lenses, title, type Lens} from "./graph.ts";
import {navigation, sections, slug} from "./nav.ts";

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag:K, cls="", ...children:Child[]) {
  const node=document.createElement(tag);node.className=cls;node.append(...children);return node;
}
function button(label:string, fn:()=>void, cls="") {
  const b=el("button",cls,label);b.onclick=fn;return b;
}
function selectBox(label:string, opts:readonly (readonly [string,string])[],current:string,change?:(s:string)=>void) {
  const select=el("select");select.setAttribute("aria-label",label);
  for(const [value,text] of opts) select.add(new Option(text,value));
  select.value=current;select.onchange=()=>change?.(select.value);return select;
}
function table(columns:string[], rows:Child[][]) {
  if(!rows.length) return el("p","quiet","No records.");
  const t=el("table");const head=t.createTHead().insertRow();
  for(const c of columns)head.append(el("th","",c));
  const body=t.createTBody();
  for(const row of rows){const tr=body.insertRow();for(const cell of row)tr.insertCell().append(cell);}
  return el("div","tablewrap",t);
}
function sheet(heading:string,...content:Child[]){return el("section","sheet",el("h2","",heading),...content);}
const screen=document.querySelector<HTMLElement>("#screen")!;
const notice=document.querySelector<HTMLOutputElement>("#notice")!;
let data:Snapshot|null=null, cy:Core|undefined, selected="catalog-api", evidence="", lens:Lens="Technology", scope="all",focus=false,cutoff=Infinity;
let busy=false,ready=false,noticeTimer=0;
function message(s:string){notice.value=s;clearTimeout(noticeTimer);noticeTimer=window.setTimeout(()=>notice.value="",6500);}
function pageName(){return sections.find(s=>slug(s)===location.hash.slice(1)) ?? "Institution Explorer";}
function go(s:string){location.hash=slug(s);}
async function request(command?:Record<string,unknown>) {
  const response=await fetch("/api/case",command?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:data?.explorer.revision ?? 0,...(data && {session:data.session}),...command})}:{cache:"no-store"});
  const result=await response.json();if(!response.ok) throw new Error(String(result));return result as Snapshot|null;
}
async function act(command:Record<string,unknown>,success:string) {
  if(busy)return;busy=true;
  try{data=await request(command);render();message(success);}
  catch(error){message(String(error));await refresh();}
  finally{busy=false;}
}
async function refresh(){
  try{const latest=await request();
    if(!ready || latest?.session!==data?.session || latest?.explorer.revision!==data?.explorer.revision || latest?.explorer.expires!==data?.explorer.expires || latest?.explorer.expired!==data?.explorer.expired){
      data=latest;ready=true;render();
    }
  }catch(error){message(String(error));}
}
function assetLink(asset:string,ref=""){return button(title(asset),()=>{selected=asset;evidence=ref;if(pageName()==="Institution Explorer")render();else go("Institution Explorer");},"link");}
function info(text:string){return el("span","chip",text);}
const date=(n:number)=>new Date(n).toISOString().slice(0,16).replace("T"," ")+" UTC";
function inspector(s:Snapshot,panel:HTMLElement){
  const asset=s.explorer.assets.find(a=>a.asset===selected);
  panel.replaceChildren(el("div","eyebrow","Asset inspector"));
  if(!asset){panel.append(el("p","","Select a node to inspect its records."));return;}
  if(!asset.records.some(r=>r.evidence===evidence))evidence=asset.records[0]?.evidence ?? "";
  panel.append(el("h2","",title(asset.asset)),el("div","facts",info(title(category(asset))),info(asset.scope+" scope")));
  if(asset.conflictingRoles) panel.append(el("p","chip conflict","Conflicting source roles"));
  panel.append(el("h3","","Linked evidence · "+asset.records.length));
  for(const row of asset.records)panel.append(el("div","record"+(row.evidence===evidence?" selected":""),button(row.evidence,()=>{evidence=row.evidence;inspector(s,panel);renderAssistant(s);},"link"),el("strong","",row.source),el("p","",row.note),el("small","mono",row.observedAt ? date(row.observedAt):"Capture time unavailable")));
  const edges=s.explorer.sourceReportedRelationships.filter(r=>r.from===selected || r.dependency===selected);
  panel.append(el("h3","","Source-reported relationships"));
  for(const edge of edges)panel.append(el("div","record",assetLink(edge.from===selected?edge.dependency:edge.from),el("p","mono",(edge.relation ?? "linked to")+" · "+edge.evidence)));
  if(!edges.length)panel.append(el("p","quiet","None recorded."));
  panel.append(el("h3","","Reviewed claims and questions"));
  const reviewed=s.explorer.proposals.filter(p=>p.proposal.asset===selected && p.decision?.verdict==="accept");
  reviewed.forEach(p=>panel.append(el("p","",p.proposal.kind+" · "+p.proposal.evidence)));
  if(!reviewed.length)panel.append(el("p","quiet","Awaiting reviewed evidence."));
}
let capability="evidence-summariser";
type ReviewRow = Snapshot["explorer"]["proposals"][number];
function reviewRow(s:Snapshot,row:ReviewRow) {
  const p=row.proposal;
  const block=el("article","proposal",el("div","eyebrow",p.kind+" / "+(row.decision?.verdict??"Pending review")),
    el("p","statement",s.explanations[p.id]),el("p","mono",p.id+" · "+p.evidence+" · uncertainty "+p.uncertainty));
  if(row.decision)block.append(el("p","",row.decision.operator+" · "+row.decision.reason));
  else {
    const why=el("input");why.placeholder="Reason for decision";why.setAttribute("aria-label","Reason for "+p.id);why.maxLength=500;
    const decide=(verdict:"accept"|"reject")=>{if(!why.value.trim()){why.focus();message("Enter a reason for this decision.");return;}
      void act({action:"review",proposalId:p.id,operator:"local-operator",verdict,reason:why.value.trim()},"Decision recorded.");};
    block.append(el("div","btnrow",why,button("Accept",()=>decide("accept"),"primary"),button("Reject",()=>decide("reject"))));
  }
  return block;
}
function renderAssistant(s:Snapshot){
  const box=document.getElementById("assistant");if(!box)return;
  const asset=s.explorer.assets.find(a=>a.asset===selected);
  box.replaceChildren(el("div","eyebrow","Case assistant · offline mock"),el("h2","","Reason from selected evidence"));
  if(!asset || asset.scope!=="included" || s.explorer.expired || !asset.records.length){
    box.append(el("p","quiet","A current included asset with retained evidence is required."));return;}
  const picker=selectBox("Assistant capability",s.capabilities.map(c=>[c.id,c.name] as const),capability,v=>capability=v);
  const source=selectBox("Assistant evidence",asset.records.map(r=>[r.evidence,r.evidence] as const),evidence,v=>{evidence=v;const panel=document.querySelector<HTMLElement>(".inspector");if(panel)inspector(s,panel);});
  box.append(el("div","btnrow",picker,source,button("Request proposal",()=>void act({action:"suggest",capability,evidence},"Proposal queued for review."),"primary")));
  for(const row of s.explorer.proposals.filter(r=>r.proposal.asset===selected&&!r.decision).slice().reverse())box.append(reviewRow(s,row));
}
function explorer(s:Snapshot){
  const box=el("div","workspace");
  const tools=el("div","tools");
  const search=el("input");search.type="search";search.placeholder="Find an asset…";search.setAttribute("aria-label","Find an asset");const list=el("datalist");list.id="asset-options";search.setAttribute("list",list.id);
  s.explorer.assets.forEach(a=>list.append(new Option(a.asset)));
  const find=()=>{const term=search.value.toLowerCase().trim();if(!term)return;const hit=s.explorer.assets.find(a=>a.asset===term)??s.explorer.assets.find(a=>a.asset.includes(term));if(!hit){message("No matching asset.");return;}selected=hit.asset;evidence="";scope="all";lens="Technology";render();};
  search.onchange=find;search.onkeydown=e=>{if(e.key==="Enter")find();};
  tools.append(search,list,selectBox("Scope filter",[["all","All scopes"],["included","Included"],["excluded","Excluded"],["unknown","Unknown"]],scope,v=>{scope=v;render();}),button(focus?"Expand all":"Focus neighbours",()=>{focus=!focus;render();}));
  const tabs=el("div","lensbar");lenses.forEach(l=>tabs.append(button(l,()=>{lens=l;render();},lens===l?"chosen":"")));
  const area=el("div","graphwrap"),network=el("div");network.id="network";network.setAttribute("aria-label","Institution relationship graph");
  const panel=el("aside","inspector");inspector(s,panel);
  const controls=el("div","graphzoom",button("−",()=>cy?.zoom(cy.zoom()/1.25)),button("+",()=>cy?.zoom(cy.zoom()*1.25)),button("Fit",()=>cy?.fit(undefined,35)));
  area.append(network,el("span","graphkey", lens==="Evidence"?"Record → source":"Arrows follow source records"),controls);
  if(lens==="History"){
    const times=[...new Set(s.report.sourceReported.flatMap(r=>r.observedAt?[r.observedAt]:[]))].sort((a,b)=>a-b);
    tools.append(selectBox("Observed through",[["Infinity","All observations"],...times.map(t=>[String(t),date(t)] as const)],String(cutoff),v=>{cutoff=Number(v);render();}));
  }
  box.append(tabs,tools,el("div","split",area,panel));
  const assistant=el("section","assistant");assistant.id="assistant";box.append(assistant);
  requestAnimationFrame(()=>{
    if(!network.isConnected)return;
    cy=graphView(network,s,lens,selected,scope,focus,cutoff,(id,ref)=>{selected=id;evidence=ref??"";inspector(s,panel);renderAssistant(s);});
    renderAssistant(s);
  });return box;
}
function pageBody(s:Snapshot,page:string):HTMLElement {
  const x=s.explorer,r=s.report;
  switch(page){
    case "Institution Explorer":return explorer(s);
    case "Cases":return sheet("Reed Institute",el("p","","Retained synthetic case · revision "+x.revision),button("Open explorer",()=>go("Institution Explorer"),"primary"),button("Delete case…",()=>{if(confirm("Delete this local case, its journal and its report?"))void act({action:"delete"},"Case erased.");}));
    case "Overview":return sheet("Case inventory",table(["Measure","Count"],[["Assets",String(x.assets.length)],["Evidence records",String(r.sourceReported.length)],["Conflicting role inventories",String(x.assets.filter(a=>a.conflictingRoles).length)],["Reviewed questions",String(x.questions.length)]]),button("Open explorer",()=>go("Institution Explorer")));
    case "Assets":return sheet("Asset register",table(["Asset","Category","Scope","Reported roles","Evidence"],x.assets.map(a=>[assetLink(a.asset),category(a),a.scope,a.roles.join(", "),String(a.records.length)])));
    case "Evidence":return sheet("Retained observations",table(["Evidence","Asset","Source","Recorded","Observation"],r.sourceReported.map(row=>[row.evidence,assetLink(row.asset,row.evidence),row.source,row.observedAt?date(row.observedAt):"Unknown",row.note])));
    case "Questions":return sheet("Open questions",table(["Question","Asset","Evidence"],x.questions.map(q=>[q.text,assetLink(q.asset,q.evidence),q.evidence])));
    case "Plans and decisions":return sheet("Proposal reviews",...(x.proposals.length?x.proposals.slice().reverse().map(p=>reviewRow(s,p)):[el("p","quiet","Request a proposal from the case assistant to begin a review.")]));
    case "Journal":return sheet("Event journal",table(["Sequence","Recorded","Event","Detail"],s.journal.map(e=>[String(e.seq),date(e.at),e.kind,e.detail])));
    case "Reports":return sheet("Investigation draft",el("p","",r.objective),
      el("h3","","Declared scope"),el("p","","Included: "+r.scope.included.join(", ")),el("p","","Excluded: "+r.scope.excluded.join(", ")),el("p","meta","Expires "+date(r.scope.expires)),
      el("h3","","Sources"),table(["Publisher","Evidence records"],r.sources.map(src=>[src.source,String(src.evidence.length)])),
      el("h3","","Inventory observations"),table(["Evidence","Asset","Source observation"],r.sourceReported.map(row=>[row.evidence,assetLink(row.asset,row.evidence),row.note])),
      el("h3","","Reviewed claims"),table(["Statement","Supporting evidence"],r.reviewedClaims.map(c=>[c.text,c.evidence.join(", ")])),
      el("h3","","Unresolved questions"),table(["Question","Evidence"],r.questions.map(q=>[q.text,q.evidence])),
      el("h3","","Limitations"),...r.limitations.map(l=>el("p","",l)),el("h3","","Suggested remediation"),table(["Action","Evidence"],r.suggestedRemediation.map(v=>[v.text,v.evidence.join(", ")])),
      button("Save local draft",()=>void act({action:"export"},"Saved .workbench-case/report.json."),"primary"));
    default:return el("div","",sheet("Reasoning capabilities",table(["Capability","Bounded input","Proposal type"],s.capabilities.map(c=>[c.name,c.input,c.output]))),sheet("Offline import adapters",table(["Adapter","Input contract","Provenance","Limits",""],s.adapters.map(a=>[a.name,a.inputSchema,a.provenance,a.limitations,button("Import fixture",()=>void act({action:"import",adapter:a.id},"Fixture imported."))]))));

  }
}
function render(){
  cy?.destroy();cy=undefined;
  const page=pageName();
  document.querySelectorAll(".nav-link").forEach(a=>{if(a.getAttribute("href")==="#"+slug(page))a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
  document.querySelector("#case-name")!.textContent=data?title(data.explorer.institution):"Cases";
  if(!data){selected="catalog-api";evidence="";scope="all";lens="Technology";focus=false;cutoff=Infinity;
    screen.replaceChildren(el("section","empty",el("div","eyebrow","Synthetic investigation"),el("h1","","Reed Institute"),el("p","","Open the fictional institution’s inventory to trace recorded relationships, inspect disputed evidence and review proposals."),button("Open synthetic investigation",()=>void act({action:"open"},"Synthetic case opened."),"primary")));return;}
  if(!data.explorer.assets.some(a=>a.asset===selected))selected=data.explorer.assets[0]?.asset ?? "";
  screen.replaceChildren(el("div","page",el("div","heading",el("div","",el("div","eyebrow","Reed Institute / Investigation"),el("h1","",page)),el("div","meta","Revision "+data.explorer.revision)),pageBody(data,page)));
}
navigation();window.addEventListener("hashchange",render);window.addEventListener("pageshow",()=>void refresh());
window.addEventListener("focus",()=>{if(!busy)void refresh();});window.setInterval(()=>{if(!busy&&!document.hidden)void refresh();},4000);
void refresh();
