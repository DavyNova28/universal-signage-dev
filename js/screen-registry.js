/* Build 123 — browser-local screen registry. IDs are permanent; display names are editable. */
(function () {
  "use strict";
  const key = "universal-signage.screen-registry.v1";
  const defaults = () => ({schema:1,nextId:5,screens:Array.from({length:4},(_,i)=>({id:`screen-${i+1}`,name:`Screen ${i+1}`,archived:false}))});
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
  let warning="", current;
  try { const raw=window.SignageCentral?.bundle ? JSON.stringify(window.SignageCentral.bundle.screens) : localStorage.getItem(key); current=raw?validate(JSON.parse(raw)):defaults(); }
  catch(e) { current=defaults(); warning="Saved screen settings could not be loaded. Defaults are shown; saving will replace this browser's unreadable configuration."; }
  const clone=x=>JSON.parse(JSON.stringify(x));
  window.SignageScreens=Object.freeze({
    get:()=>clone(current), active:()=>current.screens.filter(s=>!s.archived).map(s=>s.id),
    label:id=>current.screens.find(s=>s.id===id)?.name || String(id??""),
    warning:()=>warning,
    validate,
    save(value){ const clean=validate(value); localStorage.setItem(key,JSON.stringify(clean)); current=clean; warning=""; }
  });
})();
