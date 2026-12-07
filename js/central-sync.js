/* Build 126.2.1: private Apps Script parent owns all central RPCs. No public API or admin credential. */
(function(){
  'use strict';
  const status=document.getElementById('centralBootStatus');
  const params=new URLSearchParams(location.hash.slice(1));
  const central=params.get('central')==='126.2';
  const origin=params.get('parent'), nonce=params.get('nonce');
  const scripts=['config.js','js/screen-registry.js?build=126.2.1','js/business-hours.js?build=126.2.1','js/profile-registry.js?build=126.2.1','js/profile-manager.js?build=126.2.1','js/settings-transfer.js?build=126.2.1','js/dashboard.js?build=126.2.1'];
  async function boot(){
    for(const src of scripts)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('Could not load '+src));document.head.append(s);});
    status.textContent=central?`Central settings · revision ${SignageCentral.revision} · saved changes sync to Google Sheets`:'Local preview · Open Central Settings to access the private synchronized Dashboard';
  }
  function error(e){status.textContent='Dashboard could not start: '+(e.message||e);status.setAttribute('role','alert');}
  if(!central){boot().catch(error);return;}
  // Child only accepts messages from the explicitly named Google parent and exact WindowProxy.
  let valid=false;try{const u=new URL(origin);valid=u.origin===origin&&u.protocol==='https:'&&(u.hostname==='script.google.com'||u.hostname==='script.googleusercontent.com'||/^[a-z0-9-]+-script\.googleusercontent\.com$/.test(u.hostname));}catch(e){}
  if(!valid||window.parent===window||!nonce||!/^[a-zA-Z0-9-]{16,100}$/.test(nonce)){error('Open the owner-only Apps Script URL instead of this embedded link.');return;}
  let pending=null,seq=0,started=false;
  const send=(type,extra={})=>window.parent.postMessage({type,nonce,...extra},origin);
  const timeout=setTimeout(()=>{if(!started){clearInterval(hello);error('Private connection timed out. Open the private app again; no local fallback was loaded.');}},15000);
  const hello=setInterval(()=>{if(!started)send('signage-ready');},1000);
  addEventListener('message',e=>{
    if(e.source!==window.parent||e.origin!==origin||!e.data||e.data.nonce!==nonce)return;
    const m=e.data;
    if(m.type==='signage-init'&&!started){
      if(!m.bundle||!Number.isSafeInteger(m.revision)||m.revision<1){error('No valid central settings.');return;}
      started=true;clearInterval(hello);clearTimeout(timeout);
      const allowed=['screens','hours','profiles','centralSettings'];
      window.SignageCentral=Object.freeze({bundle:m.bundle,revision:m.revision,workspace:allowed.includes(m.workspace)?m.workspace:null,save(section,value,workspace){
        if(pending)return Promise.reject(Error('A central save is already in progress.'));
        return new Promise((resolve,reject)=>{const request=String(++seq);document.body.inert=true;status.textContent='Saving centrally…';pending={request,resolve,reject};send('signage-save',{request,section,value,workspace,revision:m.revision});});
      }});
      boot().catch(error);
    }else if(m.type==='signage-result'&&pending&&m.request===pending.request){const p=pending;pending=null;document.body.inert=false;status.textContent=`Central settings · revision ${SignageCentral.revision}`;if(m.ok)p.resolve();else p.reject(Error(m.error||'Central save failed.'));}
  });send('signage-ready');
})();
function applyCentralNotices(){
  const set=(id,msg)=>{document.getElementById(id).textContent=msg;};
  set('centralModeNotice',`Connected to private central settings, revision ${SignageCentral.revision}. Saves in the three managers write to Google Sheets. Use the parent toolbar to reload or download a backup. Live player feeds are not enabled.`);
  set('profileCentralNotice','Central mode: profile saves update Google Sheets and add missing schedule IDs to the single Schedules table. Date ranges are inclusive; enabled ranges cannot overlap. Live routing is not enabled yet.');
  set('hoursCentralNotice','Central mode: weekly hours save to Google Sheets. Reopen the private Dashboard on any device to load the latest settings. One same-day interval per day.');
  set('screensCentralNotice','Central mode: screen names and archive states save to Google Sheets. Missing schedule IDs are added to the Schedules table; existing schedule rows and physical players are not deleted by manager saves.');
  document.getElementById('privateDashboardLink').hidden=true;
  document.getElementById('centralSettingsImport').disabled=true;
}
