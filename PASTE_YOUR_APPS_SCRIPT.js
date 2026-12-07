// Local preview only: fail explicitly; do not contact an external backend.
(() => {
  const callback = new URL(document.currentScript.src).searchParams.get("callback");
  if (callback && /^[A-Za-z_$][\w$]*$/.test(callback) && typeof window[callback] === "function") {
    window[callback]({success:false,error:"New Apps Script backend is not configured.",schedule:[],overrides:[]});
  }
})();
