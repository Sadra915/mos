import('./src/main.js').catch(error=>{
 console.error('ATMOS startup failed:',error);
 const el=document.querySelector('#engineStatus');
 if(el){
  const reason=error?.message||String(error);
  el.textContent='خطای راه‌اندازی: '+reason.slice(0,110);
  el.title=reason;
 }
 const world=document.querySelector('.world-wrap');
 if(world&&!world.querySelector('#world'))world.insertAdjacentHTML('beforeend','<div class="engine-error" role="alert">موتور نتوانست راه‌اندازی شود. اتصال اینترنت را بررسی و صفحه را یک‌بار تازه‌سازی کن.</div>');
});
