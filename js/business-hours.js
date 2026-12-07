/* Build 124: weekly business hours, browser-local until central backend integration. */
(function(){
  "use strict";
  const key="universal-signage.business-hours.v1";
  const clone=x=>JSON.parse(JSON.stringify(x));
  const defaults=()=>({schema:1,days:Array.from({length:7},()=>({closed:true,open:"",close:""}))});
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
  let current,warning="";
  function read(){try{const raw=window.SignageCentral?.bundle ? JSON.stringify(window.SignageCentral.bundle.hours) : localStorage.getItem(key);current=raw?validate(JSON.parse(raw)):defaults();warning="";}catch(e){current=defaults();warning="Saved business hours could not be read. All days are closed until valid settings are saved.";}}
  read();
  function hours(date=new Date()){return clone(current.days[date.getDay()]);}
  function active(date=new Date()){const h=hours(date), m=date.getHours()*60+date.getMinutes();return !h.closed&&m>=minutes(h.open)&&m<minutes(h.close);}
  function nextOpening(date=new Date()){
    for(let i=0;i<=7;i++){const d=new Date(date.getFullYear(),date.getMonth(),date.getDate()+i), h=hours(d);if(h.closed)continue;const m=minutes(h.open);d.setHours(Math.floor(m/60),m%60,0,0);if(d>date)return d;}
    return null;
  }
  window.SignageHours=Object.freeze({key,get:()=>clone(current),hours,active,nextOpening,validate,warning:()=>warning,save(v){const clean=validate(v);localStorage.setItem(key,JSON.stringify(clean));current=clean;warning="";window.dispatchEvent(new Event("signage-hours-changed"));}});
  window.addEventListener("storage",e=>{if(!window.SignageCentral&&(e.key===key||e.key===null)){read();window.dispatchEvent(new Event("signage-hours-changed"));}});
})();
