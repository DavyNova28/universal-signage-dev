/* Build 125 — date-range profiles and planned routes. Browser-local, no backend writes. */
(function(){
  "use strict";
  const key="universal-signage.profiles.v1", days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat","Closed"], clone=x=>JSON.parse(JSON.stringify(x));
  const defaults=()=>({schema:1,nextId:1,profiles:[{id:"regular",name:"Default",enabled:true,start:"",end:"",hours:null,routes:{}}]});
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
  let current,warning="";function read(){try{const raw=window.SignageCentral?.bundle ? JSON.stringify(window.SignageCentral.bundle.profiles) : localStorage.getItem(key);current=raw?validate(JSON.parse(raw)):defaults();warning="";}catch(e){current=defaults();warning="Saved profiles could not be read. Default profile shown; saving replaces the unreadable configuration.";}}read();
  function select(date=new Date(),v=current){const k=dateKey(date);return v.profiles.find(p=>p.id!=="regular"&&p.enabled&&p.start<=k&&k<=p.end)||v.profiles[0];}
  function week(p){return clone((p.hours||SignageHours.get()).days);}
  function hours(date=new Date(),v=current){return week(select(date,v))[date.getDay()];}
  function active(date=new Date()){const h=hours(date), t=date.getHours()*60+date.getMinutes(), m=s=>Number(s.slice(0,2))*60+Number(s.slice(3));return !h.closed&&t>=m(h.open)&&t<m(h.close);}
  function suggested(p,id,day){return p.id==="regular"?`${id}Regular${day}`:`${id}-${p.id}-${day}`;}
  function tab(p,id,day){return p.routes[id]?.[day]||suggested(p,id,day);}
  function route(id,date=new Date(),v=current){const p=select(date,v),h=hours(date,v),day=h.closed?"Closed":days[date.getDay()];return {profileId:p.id,profileName:p.name,day,tab:tab(p,id,day)};}
  function nextOpening(date=new Date()){
    // Inspect the next seven days at each profile transition, not every day of a multi-year range.
    const bases=[new Date(date.getFullYear(),date.getMonth(),date.getDate(),12)];
    for(const p of current.profiles.slice(1).filter(p=>p.enabled)){const a=parseDate(p.start),b=parseDate(p.end);b.setDate(b.getDate()+1);if(a>=bases[0])bases.push(a);if(b>=bases[0])bases.push(b);}
    let best=null;for(const base of bases){for(let i=0;i<=7;i++){const d=new Date(base);d.setDate(d.getDate()+i);const h=hours(d);if(h.closed)continue;const [a,b]=h.open.split(":").map(Number);d.setHours(a,b,0,0);if(d>date&&(!best||d<best))best=d;}}
    return best;
  }
  window.SignageProfiles=Object.freeze({key,days,defaults,validate,parseDate,dateKey,validTab,get:()=>clone(current),warning:()=>warning,select:(d,v)=>clone(select(d,v)),week,hours,active,tab,suggested,route,nextOpening,save(v){const clean=validate(v);localStorage.setItem(key,JSON.stringify(clean));current=clean;warning="";window.dispatchEvent(new Event("signage-profiles-changed"));}});
  window.addEventListener("storage",e=>{if(!window.SignageCentral&&(e.key===key||e.key===null)){read();window.dispatchEvent(new Event("signage-profiles-changed"));}});
})();
