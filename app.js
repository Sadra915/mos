import('./src/main.js').catch(error=>{console.error(error);const el=document.querySelector('#engineStatus');if(el)el.textContent='خطای راه‌اندازی موتور گرافیکی؛ اتصال یا WebGL را بررسی کنید.';});
