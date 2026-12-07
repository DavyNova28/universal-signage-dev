/* Build 126.1 — shared bundle validation; reused Build 125 registry rules. */
function validateSettingsBundle_(v) {
  const screenValidator=(()=>{
  function validate(value) {
    if (!value || value.schema !== 1 || !Array.isArray(value.screens) || !Number.isSafeInteger(value.nextId) || value.nextId < 1) throw new Error("Invalid screen registry.");
    const ids=new Set(), names=new Set(); let max=0;
    const screens=value.screens.map(s=>{
      if (!s || typeof s.id !== "string" || !/^screen-[1-9]\d*$/.test(s.id) || !Number.isSafeInteger(Number(s.id.slice(7))) || typeof s.name !== "string" || typeof s.archived !== "boolean") throw new Error("Invalid screen entry.");
      const name=s.name.trim(), norm=name.toLowerCase();
      if (!name || name.length>64 || /[\u0000-\u001f\u007f]/.test(name) || ids.has(s.id) || (!s.archived && names.has(norm))) throw new Error("Screen names must be 1–64 characters and active names must be unique.");
      ids.add(s.id); if(!s.archived) names.add(norm); max=Math.max(max,Number(s.id.slice(7))); return {id:s.id,name,archived:s.archived};
    });
    if (!screens.some(s=>!s.archived)) throw new Error("Keep at least one active screen.");
    if(value.nextId<=max) throw new Error("Invalid next screen ID.");
    return {schema:1,nextId:value.nextId,screens};
  }

return validate;})();
  const hoursValidator=(()=>{
  const minutes=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?Number(t.slice(0,2))*60+Number(t.slice(3)):null;
  function validate(v){
    if(!v||v.schema!==1||!Array.isArray(v.days)||v.days.length!==7)throw Error("Invalid weekly hours configuration.");
    return {schema:1,days:v.days.map((d,i)=>{
      if(!d||typeof d.closed!=="boolean")throw Error("Invalid day configuration.");
      const a=minutes(d.open), b=minutes(d.close);
      if(!d.closed&&(a===null||b===null||a>=b))throw Error(`${["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][i]}: enter opening and closing times, with closing later than opening.`);
      return {closed:d.closed,open:a===null?"":d.open,close:b===null?"":d.close};
    })};
  }

return validate;})();
  const profileValidator=(()=>{const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat","Closed"], SignageHours={validate:hoursValidator};
  function dateKey(d){return `${String(d.getFullYear()).padStart(4,"0")}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
  function parseDate(k){if(typeof k!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(k))return null;const d=new Date(k+"T12:00:00");return Number.isFinite(+d)&&dateKey(d)===k?d:null;}
  function validTab(t){return typeof t==="string"&&t.trim()===t&&t.length>0&&t.length<=100&&!/[\[\]:*?\/\\\u0000-\u001f\u007f]/.test(t);}
  function validate(v){
    if(!v||v.schema!==1||!Number.isSafeInteger(v.nextId)||v.nextId<1||!Array.isArray(v.profiles)||!v.profiles.length)throw Error("Invalid profile configuration.");
    const ids=new Set(), names=new Set();let max=0;
    const profiles=v.profiles.map((p,i)=>{
      if(!p||typeof p.id!=="string"||!(i===0?p.id==="regular":/^profile-[1-9]\d*$/.test(p.id)&&Number.isSafeInteger(Number(p.id.slice(8))))||ids.has(p.id)||typeof p.name!=="string"||typeof p.enabled!=="boolean")throw Error("Invalid profile entry.");
      const name=p.name.trim(), norm=name.toLowerCase();if(!name||name.length>64||/[\u0000-\u001f\u007f]/.test(name)||names.has(norm))throw Error("Profile names must be unique and 1–64 characters.");ids.add(p.id);names.add(norm);if(i)max=Math.max(max,Number(p.id.slice(8)));
      if(i&&(!parseDate(p.start)||!parseDate(p.end)||p.start>p.end))throw Error(`${name}: enter a valid start and end date (inclusive).`);
      const routes={};if(!p.routes||typeof p.routes!=="object"||Array.isArray(p.routes))throw Error("Invalid routing configuration.");
      for(const [id,row] of Object.entries(p.routes)){if(!/^screen-[1-9]\d*$/.test(id)||!row||typeof row!=="object"||Array.isArray(row))throw Error("Invalid screen route.");const clean={};for(const [day,tab] of Object.entries(row)){if(!days.includes(day)||!validTab(tab))throw Error(`${name}, ${id}, ${day}: invalid sheet tab name.`);clean[day]=tab;}routes[id]=clean;}
      return {id:p.id,name,enabled:i?p.enabled:true,start:i?p.start:"",end:i?p.end:"",hours:i&&p.hours!==null?SignageHours.validate(p.hours):null,routes};
    });
    if(v.nextId<=max)throw Error("Invalid next profile ID.");const enabled=profiles.slice(1).filter(p=>p.enabled).sort((a,b)=>a.start.localeCompare(b.start));for(let i=1;i<enabled.length;i++){if(enabled[i].start<=enabled[i-1].end)throw Error(`Date ranges overlap: ${enabled[i-1].name} and ${enabled[i].name}. Disable one or adjust the dates.`);}
    return {schema:1,nextId:v.nextId,profiles};
  }

return validate;})();
  if(!v||v.schema!==1)throw Error("Invalid settings bundle schema.");
  const screens=screenValidator(v.screens), hours=hoursValidator(v.hours), profiles=profileValidator(v.profiles);
  const ids=new Set(screens.screens.map(s=>s.id));
  for(const profile of profiles.profiles)for(const id of Object.keys(profile.routes))if(!ids.has(id))throw Error("Unknown screen in profile routes: "+id);
  const clean={schema:1,screens,hours,profiles};
  if(JSON.stringify(clean).length>45000)throw Error("Settings exceed the 45,000-character limit.");
  return clean;
}

/* Local migration only. No requests to the private backend. */
function setupSettingsTransfer(){
  const el=id=>document.getElementById(id), field=el("centralSettingsJson"), status=el("centralSettingsNotice");
  const keys=["universal-signage.screen-registry.v1",SignageHours.key,SignageProfiles.key];
  const say=(s,error=false)=>{status.textContent=s;status.setAttribute("role",error?"alert":"status");};
  const snapshot=()=>validateSettingsBundle_({schema:1,screens:SignageScreens.get(),hours:SignageHours.get(),profiles:SignageProfiles.get()});
  function exportLocal(){if(SignageScreens.warning()||SignageHours.warning()||SignageProfiles.warning())throw Error("One or more local registries could not be read. Resolve the warnings before exporting.");return JSON.stringify(snapshot(),null,2);}
  function download(text,name){const u=URL.createObjectURL(new Blob([text],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  function attempt(fn){try{fn();}catch(e){say(e.message||String(e),true);}}
  el("centralSettingsTab").addEventListener("click",()=>openWorkspace("centralSettings"));
  const link=el("privateDashboardUrl");try{link.value=localStorage.getItem("universal-signage.private-dashboard-url")||"";}catch(e){}
  el("openPrivateDashboard").addEventListener("click",()=>attempt(()=>{const url=new URL(link.value.trim());if(url.origin!=="https://script.google.com"||!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)||url.search||url.hash)throw Error("Enter your private Apps Script /exec URL.");try{localStorage.setItem("universal-signage.private-dashboard-url",url.href);}catch(e){}window.open(url.href,"_blank","noopener,noreferrer");}));
  el("centralSettingsExport").addEventListener("click",()=>attempt(()=>{field.value=exportLocal();say(window.SignageCentral?"Central settings snapshot prepared.":"Saved local configuration prepared. Copy it to your private backend.");}));
  el("centralSettingsDownload").addEventListener("click",()=>attempt(()=>{download(exportLocal(),"universal-signage-settings.json");say(window.SignageCentral?"Central configuration snapshot exported.":"Local settings backup exported.");}));
  el("centralSettingsCopy").addEventListener("click",async()=>{try{if(!field.value.trim())throw Error("Prepare or paste a bundle first.");await navigator.clipboard.writeText(field.value);say("Bundle copied.");}catch(e){field.select();say("Clipboard unavailable. The text is selected; press Ctrl+C or Command+C.",true);}});
  el("centralSettingsCheck").addEventListener("click",()=>attempt(()=>{const b=validateSettingsBundle_(JSON.parse(field.value));say(`Valid bundle: ${b.screens.screens.filter(s=>!s.archived).length} active screens, ${b.profiles.profiles.length} profiles, ${b.hours.days.filter(d=>!d.closed).length} operating days.`);}));
  el("centralSettingsImport").addEventListener("click",()=>attempt(()=>{
    if(window.SignageCentral)throw Error("Use the three managers or the private transfer page to change central settings.");
    const b=validateSettingsBundle_(JSON.parse(field.value));
    // Do not permit the normal migration path to rewind permanent identifiers or silently lose archived screens.
    const local=SignageScreens.get(), localProfiles=SignageProfiles.get();
    if(localStorage.getItem(keys[0])&&(b.screens.nextId<local.nextId||local.screens.some(s=>!b.screens.screens.some(x=>x.id===s.id))))throw Error("Incoming bundle would remove existing screen IDs or rewind the counter. Resolve the difference before importing.");
    if(localStorage.getItem(keys[2])&&b.profiles.nextId<localProfiles.nextId)throw Error("Incoming bundle would rewind the profile ID counter.");
    if(!confirm("Replace saved local screen, hours and profile settings with this bundle? A backup of the current saved settings will be downloaded. Unsaved drafts in all sections will be lost."))return;
    const before=keys.map(k=>localStorage.getItem(k));
    download(exportLocal(),"universal-signage-before-import.json");
    try{[b.screens,b.hours,b.profiles].forEach((v,i)=>localStorage.setItem(keys[i],JSON.stringify(v)));}
    catch(e){try{keys.forEach((k,i)=>before[i]===null?localStorage.removeItem(k):localStorage.setItem(k,before[i]));}catch(rollback){throw Error("Import and rollback failed. Use the downloaded backup to recover your settings.");}throw Error("Import failed; saved settings restored.");}
    reloadAfterSettingsSave("centralSettings");
  }));
}
