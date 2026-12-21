(function(){
  var popup=document.getElementById('kickstarterPopup');
  if(!popup) return;
  var close=popup.querySelector('.ks-close');
  close.addEventListener('click',function(){popup.close();});
  popup.addEventListener('click',function(e){if(e.target===popup) popup.close();});
  var ksCta=popup.querySelector('.ks-cta');
  if(ksCta) ksCta.addEventListener('click',function(){
    if(window.LUSA_TRACK_EVENT) window.LUSA_TRACK_EVENT('kickstarter_click',{link_url:ksCta.href,location:'popup'});
  });
  function show(){
    if(popup.open) return;
    try{
      popup.showModal();
    }catch(e){
      popup.setAttribute('open','');
    }
    requestAnimationFrame(function(){requestAnimationFrame(function(){popup.classList.add('is-visible');});});
  }
  popup.addEventListener('close',function(){popup.classList.remove('is-visible');});
  var intro=document.getElementById('intro');
  if(!intro||intro.classList.contains('skip')||!document.body.classList.contains('intro-on')) setTimeout(show,900);
  else window.addEventListener('lusa:intro-finished',function(){setTimeout(show,700);},{once:true});
})();

(function(){
  /* ---------- Waitlist ---------- */
  var form = document.getElementById('waitlist-form'), msg = document.getElementById('confirm-msg'),
      err = document.getElementById('wl-error'), input = document.getElementById('email'),
      consent = document.getElementById('wl-consent'), honeypot=document.getElementById('wl-website'),
      btn = form.querySelector('button[type=submit]');
  /* Google Apps Script web app that saves sign-ups to a Google Sheet (setup: waitlist-apps-script.gs).
     Paste its /exec URL here. Left empty, the form falls back to opening the visitor's email app. */
  var WAITLIST_URL = window.LUSA_WAITLIST_URL = 'https://script.google.com/macros/s/AKfycbyadhf0wY0fAwKrqifeJ85ieMVKwQc5wHCcGduiTMHY7vwSBv8OB24u1XVjVKFKYBbWDg/exec';
  var waitlistTurnstile=null;
  function turnstileKey(){var key=String(window.LUSA_TURNSTILE_SITE_KEY||'').trim();return key&&key!=='PASTE_CLOUDFLARE_SITE_KEY_HERE'?key:'';}
  function mountWaitlistTurnstile(){
    var target=document.getElementById('waitlistTurnstile'),key=turnstileKey();
    if(!target||!key||!window.turnstile||waitlistTurnstile!==null) return;
    waitlistTurnstile=window.turnstile.render(target,{sitekey:key,action:'waitlist',theme:'dark',size:'normal'});
  }
  function resetWaitlistTurnstile(){if(waitlistTurnstile!==null&&window.turnstile){try{window.turnstile.reset(waitlistTurnstile);}catch(e){}}}
  window.addEventListener('lusa-turnstile-ready',mountWaitlistTurnstile);
  if(window.turnstile) mountWaitlistTurnstile();
  form.noValidate = true;
  input.addEventListener('input', function(){ if(input.getAttribute('aria-invalid')){ input.removeAttribute('aria-invalid'); err.textContent=''; } });
  consent.addEventListener('change', function(){ if(err.textContent.indexOf('agree to receive') !== -1) err.textContent=''; });
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var v = input.value.trim();
    if(honeypot.value.trim()) return;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)){
      input.setAttribute('aria-invalid','true'); err.textContent = v ? 'That email doesn’t look right — check for typos.' : 'Add your email to join the list.';
      input.focus(); return;
    }
    if(!consent.checked){ err.textContent='Please agree to receive LUSA launch and product emails to join the waitlist.'; consent.focus(); return; }
    if(!turnstileKey()){err.textContent='Signup security is not configured yet. Please try again later.';return;}
    var token=waitlistTurnstile!==null&&window.turnstile?window.turnstile.getResponse(waitlistTurnstile):'';
    if(!token){err.textContent='Please complete the security check before joining.';return;}
    err.textContent='';
    if(!WAITLIST_URL){
      window.location.href='mailto:info@lusastudios.com?subject='+encodeURIComponent('Join the LUSA waitlist')+'&body='+encodeURIComponent('Please add this email address to the LUSA waitlist: '+v);
      return;
    }
    var label=btn.textContent; btn.disabled=true; btn.textContent='Joining…';
    var data=new URLSearchParams({list:'waitlist',email:v,consent:'yes',page:location.pathname,website:honeypot.value,turnstileToken:token});
    /* no-cors: Apps Script sends no CORS headers, so the reply is opaque; a network failure still rejects */
    fetch(WAITLIST_URL,{method:'POST', mode:'no-cors', body:data})
      .then(function(){
        if(window.LUSA_TRACK_EVENT){
          window.LUSA_TRACK_EVENT('waitlist_signup',{page_path:location.pathname});
          window.LUSA_TRACK_EVENT('generate_lead',{lead_type:'waitlist'});
        }
        form.reset(); consent.checked=false; msg.classList.add('on'); btn.textContent='You’re in'; resetWaitlistTurnstile();
      })
      .catch(function(){ btn.disabled=false; btn.textContent=label; err.textContent='Something went wrong. Please try again in a moment.'; resetWaitlistTurnstile(); });
  });

  /* =====================================================================
     SHARED FIN GEOMETRY
     ===================================================================== */
  var NS = 'http://www.w3.org/2000/svg';
  var FIN_SPECS = [
    {size:'M',position:'Centre',base:110,depth:114,area:9573,shape:'Foil'},
    {size:'M',position:'Side ×2',base:110,depth:115,area:9700,shape:'Cambered'},
    {size:'L',position:'Centre',base:114,depth:119,area:10282,shape:'Foil'},
    {size:'L',position:'Side ×2',base:118,depth:123,area:11162,shape:'Cambered'}
  ];
  function bez(p0,p1,p2,p3,n){
    var out=[]; for(var i=0;i<=n;i++){ var t=i/n,u=1-t;
      out.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],
                u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]); }
    return out;
  }
  function quad(p0,p1,p2,n){
    var out=[]; for(var i=0;i<=n;i++){ var t=i/n,u=1-t;
      out.push([u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0], u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1]]); }
    return out;
  }
  function f(n){ return n.toFixed(1); }
  // Fin outline: broad rounded tip, convex leading edge, gently concave trailing edge
  function fin(sweep, depthMm, baseMm, k, x0, yb){
    var H=depthMm*k, B=baseMm*k;
    var sx=1.45*Math.tan(sweep*Math.PI/180)/1.09;
    function P(x,y){ return [x0+x*sx*H, yb-y*H]; }
    var L=[x0,yb], Bt=[x0+B,yb];
    var c1=P(0.14,0.42), c2=P(0.50,0.93), E=P(0.97,0.99), Q=P(1.12,1.04), T2=P(1.17,0.86);
    var w=[Bt[0]-T2[0],Bt[1]-T2[1]], wl=Math.hypot(w[0],w[1]);
    var m=[-w[1]/wl, w[0]/wl], b=0.07*wl;
    var d1=[T2[0]+.3*w[0]+m[0]*b, T2[1]+.3*w[1]+m[1]*b];
    var d2=[T2[0]+.7*w[0]+m[0]*b*.9, T2[1]+.7*w[1]+m[1]*b*.9];
    var d='M'+f(L[0])+' '+f(L[1])+
      ' C'+f(c1[0])+' '+f(c1[1])+' '+f(c2[0])+' '+f(c2[1])+' '+f(E[0])+' '+f(E[1])+
      ' Q'+f(Q[0])+' '+f(Q[1])+' '+f(T2[0])+' '+f(T2[1])+
      ' C'+f(d1[0])+' '+f(d1[1])+' '+f(d2[0])+' '+f(d2[1])+' '+f(Bt[0])+' '+f(Bt[1])+' Z';
    var lead=bez(L,c1,c2,E,40), cap=quad(E,Q,T2,12), trail=bez(T2,d1,d2,Bt,40);
    var pts=[].concat(lead,cap,trail);
    var A=0,minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
    for(var i=0;i<pts.length;i++){
      var q=pts[i], r=pts[(i+1)%pts.length];
      A+=q[0]*r[1]-r[0]*q[1];
      minX=Math.min(minX,q[0]); maxX=Math.max(maxX,q[0]); minY=Math.min(minY,q[1]); maxY=Math.max(maxY,q[1]);
    }
    return {d:d, areaCm2:Math.abs(A/2)/(k*k)/100, bbox:{x:minX,y:minY,w:maxX-minX,h:maxY-minY},
            lead:lead, trail:trail, baseRight:Bt[0], topY:yb-H, H:H, B:B};
  }

  // Two base tabs under the fin body
  function tabsPath(x0,yb,B,hh){
    var h=hh||26, out='';
    [[0.08,0.30],[0.46,0.68]].forEach(function(t){
      var a=x0+t[0]*B, b=x0+t[1]*B;
      out+='M'+f(a)+' '+f(yb-1)+' L'+f(b)+' '+f(yb-1)+' L'+f(b-4)+' '+f(yb+h)+' L'+f(a+4)+' '+f(yb+h)+' Z ';
    });
    return out;
  }


  /* ----- Reused-material texture (seeded so it never flickers) ----- */
  function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; var t=Math.imul(seed^seed>>>15,1|seed);
    t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }

  /* =====================================================================
     SHOP
     ===================================================================== */
  // Keep the displayed product price and details synchronized with Shopify.
  var FIN_SYSTEMS = ['FCS I','FCS II','Futures'];
  /* Fill these from Shopify before enabling checkout. Variant IDs are found
     in Products > product > variant; use the ID for each Size + Fin System. */
  var SHOPIFY = {
    domain: 'xg5j6d-qi.myshopify.com',
    apiVersion: '2026-10',
    variantIds: {
      'thruster-drive': {
        M: {'FCS II':'59446302474623', 'Futures':'59446302540159'},
        L: {'FCS II':'59446302507391', 'Futures':'59446302572927'}
      }
    }
  };
  var PRODUCTS = [
    {id:'thruster-drive', group:'Thruster Set', name:'Gilreu', noun:'set', price:50, originalPrice:84, sizes:true,
     short:'More sweep for hold and speed through committed turns.',
     desc:'Cambered side fins deliver drive and hold on the rail, with control through your carves and grip that stays locked in when the face gets powerful. Built for full-rail carves and committed turns. The centre fin has a symmetrical foil profile with an optimized lift-to-drag ratio, for speed down the line without losing hold. Made in Portugal from recycled carbon fibre.',
     fins:[{sweep:41,depth:106,base:84},{sweep:34,depth:88,base:76},{sweep:41,depth:106,base:84}], media:[], video:''}
  ];
  var GROUPS = [
    {name:'Thruster Set'}
  ];

  function eur(n){ return '€'+n; }

  function slidesFor(p){
    return [
      {label:'FCS I',system:'FCS I',src:'images/fin-fcs1-clean.webp',alt:'Gilreu fin with FCS I plugs',contain:true},
      {label:'Default view',system:'FCS II',src:'images/DSC_4759.webp',alt:'Gilreu forged-carbon fins mounted on surfboards'}
    ];
  }

  /* ----- product cards ----- */
  var shopEl=document.getElementById('shopGroups');
  GROUPS.forEach(function(g){
    var items=PRODUCTS.filter(function(p){return p.group===g.name;});
    var sec=document.createElement('div'); sec.className='pgroup';
    sec.innerHTML='<div class="pgrid"></div>';
    var grid=sec.querySelector('.pgrid');
    items.forEach(function(p){
      var card=document.createElement('article'); card.className='pf-card'; card.setAttribute('data-id',p.id);
      card.innerHTML='<div class="pf-gallery">'+
        '<div class="pf-stage" id="pfStage-'+p.id+'"><img src="images/DSC_4759.webp" alt="Gilreu forged-carbon fins mounted on surfboards" loading="lazy"></div></div>'+
        '<div class="pf-info"><div class="pf-eyebrow">'+p.group+'</div><h3 class="pf-name">'+p.name+'</h3>'+
          '<div class="pf-specs"><div class="pf-spec"><span>Design</span><b>Rake | Drive | Hold</b></div><div class="pf-spec"><span>Made in</span><b>Portugal</b></div></div>'+
          '<button class="btn pf-order" type="button" data-open-product="'+p.id+'">Explore sizes <span aria-hidden="true">→</span></button><p class="pf-note">Choose a size and compatible fin system.</p></div>';
      grid.appendChild(card);
    });
    shopEl.appendChild(sec);
  });
  shopEl.addEventListener('click',function(e){
    var open=e.target.closest('[data-open-product]');
    if(open){ openProduct(open.getAttribute('data-open-product')); return; }
  });
  function pName(card){ var h=card.querySelector('.pf-name'); return h?h.textContent:'LUSA fin'; }

  /* ----- product dialog ----- */
  var dlg=document.getElementById('pdlg'), stage=document.getElementById('pdStage'),
      thumbs=document.getElementById('pdThumbs'), info=document.getElementById('pdInfo');
  var cur=null, slides=[], si=0, ord={};
  var preSaleTurnstile=null;
  function preSaleTurnstileKey(){var key=String(window.LUSA_TURNSTILE_SITE_KEY||'').trim();return key&&key!=='PASTE_CLOUDFLARE_SITE_KEY_HERE'?key:'';}
  function mountPreSaleTurnstile(){
    var target=document.getElementById('pdPreSaleTurnstile'),key=preSaleTurnstileKey();
    if(!target||!key||!window.turnstile||preSaleTurnstile!==null) return;
    preSaleTurnstile=window.turnstile.render(target,{sitekey:key,action:'pre-sale',theme:'dark',size:'normal'});
  }
  function resetPreSaleTurnstile(){if(preSaleTurnstile!==null&&window.turnstile){try{window.turnstile.reset(preSaleTurnstile);}catch(e){}}}
  function removePreSaleTurnstile(){if(preSaleTurnstile!==null&&window.turnstile){try{window.turnstile.remove(preSaleTurnstile);}catch(e){}}preSaleTurnstile=null;}
  window.addEventListener('lusa-turnstile-ready',mountPreSaleTurnstile);

  function setSlide(i,syncSystem){
    si=(i+slides.length)%slides.length;
    var system=document.getElementById('pSys');
    if(syncSystem!==false&&system&&slides[si]&&slides[si].system) system.value=slides[si].system;
    stage.querySelectorAll('.pd-slide').forEach(function(el,k){
      el.classList.toggle('on',k===si);
      if(k!==si){ var v=el.querySelector('video'); if(v) v.pause(); }
    });
    thumbs.querySelectorAll('.pd-thumb').forEach(function(el,k){ el.classList.toggle('on',k===si); el.setAttribute('aria-pressed',String(k===si)); });
  }
  function buildGallery(){
    slides=slidesFor(cur); si=0;
    stage.innerHTML=slides.map(function(s,i){
      return '<div class="pd-slide" data-system="'+s.system+'"><img'+(s.contain?' class="pd-system-fin"':'')+' src="'+s.src+'" alt="'+s.alt+'"></div>';
    }).join('');
    thumbs.innerHTML=slides.map(function(s,i){
      return '<button class="pd-thumb" type="button" data-i="'+i+'" aria-label="Show '+s.label+' fin photo"><img src="'+s.src+'" alt=""></button>';
    }).join('');
    thumbs.hidden=false;
    var system=document.getElementById('pSys'), selected=slides.findIndex(function(s){return system&&s.system===system.value;});
    setSlide(selected<0?0:selected);
  }
  stage.addEventListener('click',function(e){
    if(e.target.closest('.prev')) setSlide(si-1);
    else if(e.target.closest('.next')) setSlide(si+1);
  });
  thumbs.addEventListener('click',function(e){
    var t=e.target.closest('.pd-thumb'); if(!t) return;
    var i=+t.getAttribute('data-i'), system=document.getElementById('pSys');
    if(system&&slides[i]) system.value=slides[i].system;
    setSlide(i);
  });
  var sx0=null;
  stage.addEventListener('pointerdown',function(e){ if(!e.target.closest('video')&&!e.target.closest('.pd-nav')) sx0=e.clientX; });
  stage.addEventListener('pointerup',function(e){ if(sx0===null) return; var dx=e.clientX-sx0; sx0=null; if(Math.abs(dx)>45) setSlide(si+(dx<0?1:-1)); });

  function renderInfo(){
    var p=cur, sizeHTML='', dimensionsHTML='';
    removePreSaleTurnstile();
    if(p.sizes){
      sizeHTML='<div class="lab">Size</div><div class="choices two">'+
        ['M','L'].map(function(k,i){
          return '<label class="choice"><input type="radio" name="psize" value="'+k+'"'+(i===0?' checked':'')+'><span class="card"><span class="t">'+k+'</span><span class="m">'+(k==='M'?'Medium':'Large')+' size</span></span></label>';
        }).join('')+'</div>';
      dimensionsHTML='<details class="pd-dimensions" id="finDimensions"><summary id="finDimensionsSummary">Fin dimensions · M</summary><div id="finDimensionsTable" aria-live="polite"></div></details>';
    }
    info.innerHTML=
      '<div class="pd-kind">'+p.group+'</div>'+
      '<h3 id="pdTitle">'+p.name+'</h3>'+
      '<p class="pd-description">'+p.desc+'</p>'+
      '<div class="pd-order">'+
        '<div id="ordStep1">'+sizeHTML+dimensionsHTML+
          '<div class="field"><label for="pSys">Compatible with</label><select id="pSys">'+FIN_SYSTEMS.map(function(x){return '<option>'+x+'</option>';}).join('')+'</select></div>'+
          '<button class="btn" type="button" id="preSaleToggle" aria-expanded="false" aria-controls="preSalePanel">Pre-sale</button>'+
          '<section class="pd-presale hidden" id="preSalePanel" aria-label="Pre-sale options">'+
            '<form class="pd-presale-form" id="pdPreSaleForm">'+
              '<label for="pdPreSaleEmail">Email address</label><input id="pdPreSaleEmail" name="email" type="email" autocomplete="email" maxlength="254" placeholder="you@example.com" required>'+
              '<label class="pd-consent" for="pdPreSaleConsent"><input id="pdPreSaleConsent" type="checkbox" required><span>I agree to receive updates about this pre-sale.</span></label>'+
              '<div class="turnstile-slot" id="pdPreSaleTurnstile"></div>'+
              '<div class="waitlist-honeypot" aria-hidden="true"><label for="pdPreSaleWebsite">Leave this field empty</label><input id="pdPreSaleWebsite" name="website" type="text" tabindex="-1" autocomplete="off"></div>'+
              '<button class="btn" type="submit">Join pre-sale list</button>'+
            '</form>'+
            '<p class="pd-presale-status" id="pdPreSaleStatus" role="status" aria-live="polite"></p>'+
            '<details class="pd-delivery"><summary>Need it before Christmas?</summary><div class="pd-delivery-content"><button class="btn" type="button" id="christmasRequest">Request delivery before Christmas</button></div></details>'+
          '</section>'+
        '</div>'+
      '</div>';
    ord={size:'M',qty:1};
    updateFinDimensions();
  }
  function updateFinDimensions(){
    var details=document.getElementById('finDimensions'), table=document.getElementById('finDimensionsTable');
    if(!details||!table) return;
    var rows=FIN_SPECS.filter(function(r){return r.size===ord.size;});
    document.getElementById('finDimensionsSummary').textContent='Fin dimensions · '+ord.size;
    table.innerHTML='<table><thead><tr><th>Position</th><th>Base (mm)</th><th>Depth (mm)</th><th>Area (mm²)</th><th>Shape</th></tr></thead><tbody>'+rows.map(function(r){return '<tr><td>'+r.position+'</td><td>'+r.base+'</td><td>'+r.depth+'</td><td>'+r.area.toLocaleString('en-GB')+'</td><td>'+r.shape+'</td></tr>';}).join('')+'</tbody></table>';
  }
  function nextChristmas(){
    var now=new Date(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate()), day=new Date(now.getFullYear(),11,24);
    if(today>day) day=new Date(now.getFullYear()+1,11,24);
    return day;
  }
  function finSelectionSummary(){
    var system=document.getElementById('pSys');
    return [
      'Fin: '+cur.name,
      'Set: '+cur.group,
      'Size: '+ord.size+(ord.size==='M'?' (Medium)':' (Large)'),
      'Compatible fin system: '+(system?system.value:'not selected'),
      'Quantity: '+(ord.qty||1)
    ].join('\n');
  }
  function requestDeliveryBy(date){
    var pretty=date.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
    var subject='Gilreu pre-sale delivery request';
    var body='Hello LUSA,\n\nI’m interested in the Gilreu pre-sale and would like to request delivery before Christmas.\n\n'+finSelectionSummary()+'\n\nPlease let me know whether that date is possible and the next steps.\n\nThank you.';
    window.location.href='mailto:info@lusastudios.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  }
  function updateTotal(){
    document.getElementById('pQty').textContent=ord.qty;
    document.getElementById('pTotal').textContent=eur(cur.price*ord.qty);
  }
  async function shopifyCheckoutUrl(){
    var host=String(SHOPIFY.domain||'').trim().replace(/^https?:\/\//i,'').replace(/\/+$/,'');
    var variant=SHOPIFY.variantIds[cur.id] && SHOPIFY.variantIds[cur.id][ord.size] && SHOPIFY.variantIds[cur.id][ord.size][document.getElementById('pSys').value];
    if(!host || host.indexOf('/')!==-1 || !/^[a-z0-9.-]+$/i.test(host) || !/^\d+$/.test(String(variant||''))) throw new Error('Shopify product selection is incomplete.');
    var query='mutation CreateGilreuCart($input: CartInput!) { cartCreate(input: $input) { cart { checkoutUrl } userErrors { field message } } }';
    var response=await fetch('https://' + host + '/api/' + SHOPIFY.apiVersion + '/graphql.json',{
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({query:query,variables:{input:{lines:[{merchandiseId:'gid://shopify/ProductVariant/'+variant,quantity:ord.qty}]}}})
    });
    var payload=await response.json();
    if(!response.ok) throw new Error('Shopify cart request failed ('+response.status+'): '+JSON.stringify(payload));
    var result=payload && payload.data && payload.data.cartCreate;
    if(!result || (result.userErrors && result.userErrors.length) || !result.cart || !result.cart.checkoutUrl) throw new Error('Shopify could not create this cart.');
    return result.cart.checkoutUrl;
  }
  info.addEventListener('click',async function(e){
    var q=e.target.closest('[data-q]');
    if(q){ ord.qty=Math.max(1,Math.min(5,ord.qty+(+q.getAttribute('data-q')))); updateTotal(); return; }
    if(e.target.closest('[data-close]')){ dlg.close(); return; }
    if(e.target.id==='preSaleToggle'){
      var panel=document.getElementById('preSalePanel'), open=panel.classList.contains('hidden');
      panel.classList.toggle('hidden',!open); e.target.setAttribute('aria-expanded',String(open));
      if(open){ document.getElementById('pdPreSaleEmail').focus(); requestAnimationFrame(mountPreSaleTurnstile); }
      return;
    }
    if(e.target.id==='christmasRequest'){ requestDeliveryBy(nextChristmas()); return; }
    if(e.target.id==='pGo'){
      var button=e.target, status=document.getElementById('checkoutStatus');
      button.disabled=true; button.textContent='Opening secure checkout…'; status.hidden=true;
      try{ window.location.assign(await shopifyCheckoutUrl()); }
      catch(err){ status.hidden=false; }
      finally{ if(button.isConnected){ button.disabled=false; button.textContent='Continue to checkout'; } }
    }
  });
  info.addEventListener('submit',function(e){
    if(e.target.id!=='pdPreSaleForm') return;
    e.preventDefault();
    var form=e.target, email=document.getElementById('pdPreSaleEmail'), consent=document.getElementById('pdPreSaleConsent'), status=document.getElementById('pdPreSaleStatus'), button=form.querySelector('button[type="submit"]');
    if(!email.reportValidity()||!consent.checked){ if(!consent.checked) consent.focus(); return; }
    var trap=document.getElementById('pdPreSaleWebsite');
    if(trap&&trap.value.trim()) return;
    if(!window.LUSA_WAITLIST_URL){ status.textContent='The pre-sale list is temporarily unavailable. Please try again later.'; return; }
    if(!preSaleTurnstileKey()){status.textContent='Signup security is not configured yet. Please try again later.';return;}
    var token=preSaleTurnstile!==null&&window.turnstile?window.turnstile.getResponse(preSaleTurnstile):'';
    if(!token){status.textContent='Please complete the security check before joining.';return;}
    button.disabled=true; button.textContent='Joining…'; status.textContent='';
    var data=new URLSearchParams({list:'pre-sale',email:email.value.trim(),consent:'yes',page:location.pathname+'#shop',product:cur.name,productType:cur.group,size:ord.size,finSystem:document.getElementById('pSys').value,quantity:String(ord.qty||1),price:eur(cur.price),website:trap?trap.value:'',turnstileToken:token});
    fetch(window.LUSA_WAITLIST_URL,{method:'POST',mode:'no-cors',body:data})
      .then(function(){
        if(window.LUSA_TRACK_EVENT){
          var selectedSystem=document.getElementById('pSys')?document.getElementById('pSys').value:'';
          window.LUSA_TRACK_EVENT('presale_signup',{product:cur.name,size:ord.size,fin_system:selectedSystem});
          window.LUSA_TRACK_EVENT('generate_lead',{lead_type:'pre_sale',item_name:cur.name});
        }
        form.reset(); status.textContent='Request sent. Check the Pre-sale tab to confirm it was saved.'; button.disabled=false; button.textContent='Join pre-sale list'; resetPreSaleTurnstile();
      })
      .catch(function(){ button.disabled=false; button.textContent='Join pre-sale list'; status.textContent='Something went wrong. Please try again in a moment.'; resetPreSaleTurnstile(); });
  });
  info.addEventListener('change',function(e){
    if(e.target.id==='pSys'){
      var selected=slides.findIndex(function(s){return s.system===e.target.value;});
      if(selected<0&&e.target.value==='Futures') selected=slides.findIndex(function(s){return s.system==='FCS II';});
      if(selected>=0) setSlide(selected,false);
      return;
    }
    if(e.target.name==='psize'){ ord.size=e.target.value; updateFinDimensions(); }
  });

  function openProduct(id){
    cur=PRODUCTS.filter(function(p){return p.id===id;})[0];
    renderInfo(); buildGallery();
    document.documentElement.classList.add('lock');
    dlg.showModal(); dlg.scrollTop=0;
  }
  document.getElementById('pdClose').addEventListener('click',function(){ dlg.close(); });
  dlg.addEventListener('click',function(e){ if(e.target===dlg) dlg.close(); });
  dlg.addEventListener('close',function(){ document.documentElement.classList.remove('lock'); stage.querySelectorAll('video').forEach(function(v){v.pause();}); });
  dlg.addEventListener('keydown',function(e){
    if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if(e.key==='ArrowRight') setSlide(si+1); if(e.key==='ArrowLeft') setSlide(si-1);
  });

})();

/* ---------- Navigation UX ----------
   Constant navbar (always visible, no hide-on-scroll).
   Mobile: full-screen menu. */
(function(){
  var body=document.body, desk=window.matchMedia('(min-width:861px)');

  /* mobile menu */
  var btn=document.getElementById('menuBtn'), menu=document.getElementById('mmenu');
  if(!btn || !menu) return;
  function openMenu(){ menu.classList.add('open'); menu.setAttribute('aria-hidden','false'); btn.setAttribute('aria-expanded','true'); document.documentElement.classList.add('lock'); var f=menu.querySelector('a'); f&&f.focus({preventScroll:true}); }
  function closeMenu(){ if(!menu.classList.contains('open')) return; menu.classList.remove('open'); menu.setAttribute('aria-hidden','true'); btn.setAttribute('aria-expanded','false'); document.documentElement.classList.remove('lock'); }
  btn.addEventListener('click',function(){ menu.classList.contains('open')?closeMenu():openMenu(); });
  menu.addEventListener('click',function(e){ if(e.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape' && menu.classList.contains('open')){ closeMenu(); btn.focus(); } });
  desk.addEventListener && desk.addEventListener('change',function(){ closeMenu(); });
})();

/* Scrub the supplied 360° fin animation with scroll; scroll also advances the story copy. */
(function(){
  var sec = document.getElementById('story'); if (!sec) return;
  var steps = [].slice.call(sec.querySelectorAll('.fs-step')), rail = document.getElementById('fsRail'), hint = document.getElementById('fsHint');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finCanvas = document.getElementById('fsCanvas'), finCtx = finCanvas && finCanvas.getContext('2d');
  var finDecoder = null, finFrameCount = 0, finWanted = null, finLastDrawn = -1, finDecoding = false;
  var scrubFin = function(){};
  steps.forEach(function(){ rail.appendChild(document.createElement('i')); });
  var bars = [].slice.call(rail.children);

  /* split headings into words so they rise in one by one */
  steps.forEach(function(st){
    var h = st.querySelector('h1, h2');
    if (h) h.innerHTML = h.textContent.split(' ').map(function(w, i){ return '<span class="w" style="transition-delay:' + (80 + i * 50) + 'ms">' + w + '</span>'; }).join(' ');
  });

  function setStep(i){
    steps.forEach(function(s, k){ s.classList.toggle('on', k === i); s.classList.toggle('past', k < i); });
    bars.forEach(function(b, k){ b.classList.toggle('on', k === i); });
  }

  /* reduced motion: static, front-facing, first step only, no scroll listener */
  if (reduce){
    hint.style.opacity = '0';
    setStep(0);
    return;
  }

  /* Sprite fallback for mobile browsers without ImageDecoder (notably some Safari versions). */
  function useSpriteFallback(){
    if(!finCanvas||!finCtx) return;
    var spriteCache={}, spriteLoading={}, spriteCell=540, spritePerSheet=10;
    function trimSpriteCache(sheet){
      Object.keys(spriteCache).forEach(function(key){if(Math.abs(Number(key)-sheet)>1) delete spriteCache[key];});
    }
    function loadSpriteSheet(sheet){
      if(sheet<0||sheet>=12||spriteCache[sheet]||spriteLoading[sheet]) return;
      var sprite=new Image();
      spriteLoading[sheet]=sprite;
      sprite.onload=function(){delete spriteLoading[sheet];spriteCache[sheet]=sprite;drawSpriteFrame();};
      sprite.onerror=function(){delete spriteLoading[sheet];};
      sprite.src='images/lusa-fin-mobile-'+String(sheet).padStart(2,'0')+'.webp';
    }
    function drawSpriteFrame(){
      if(finWanted===null) return;
      var index=finWanted, sheet=Math.floor(index/spritePerSheet), sprite=spriteCache[sheet];
      if(!sprite){loadSpriteSheet(sheet);return;}
      var local=index%spritePerSheet;
      finCtx.clearRect(0,0,finCanvas.width,finCanvas.height);
      finCtx.drawImage(sprite,(local%3)*spriteCell,Math.floor(local/3)*spriteCell,spriteCell,spriteCell,0,0,finCanvas.width,finCanvas.height);
      finLastDrawn=index;
      sec.classList.add('is-frame-controlled');
      trimSpriteCache(sheet);
      loadSpriteSheet(sheet+1);
      loadSpriteSheet(sheet-1);
    }
    finFrameCount=120;
    finWanted=0;
    finLastDrawn=-1;
    scrubFin=function(progress){
      finWanted=Math.max(0,Math.min(119,Math.round(progress*119)));
      if(finWanted!==finLastDrawn) drawSpriteFrame();
    };
    drawSpriteFrame();
  }

  /* ImageDecoder gives supported browsers all 240 frames; mobile fallback streams high-resolution frame atlases. */
  if (finCanvas && finCtx && 'ImageDecoder' in window){
    fetch('images/lusa-fin-360-720.webp').then(function(response){
      if (!response.ok) throw new Error('Could not load the rotating fin.');
      return response.arrayBuffer();
    }).then(function(data){
      finDecoder = new ImageDecoder({data:data,type:'image/webp',preferAnimation:true});
      return finDecoder.tracks.ready;
    }).then(function(){
      var track = finDecoder.tracks.selectedTrack;
      if (!track || !track.animated || track.frameCount < 2) throw new Error('The rotating fin has no animation frames.');
      finFrameCount = track.frameCount;
      sec.classList.add('is-frame-controlled');
      scrubFin = function(progress){
        var eased = progress * progress * progress * (progress * (progress * 6 - 15) + 10);
        var next = Math.round(eased * (finFrameCount - 1));
        if (next === finLastDrawn || next === finWanted) return;
        finWanted = next;
        if (finDecoding) return;
        finDecoding = true;
        (async function(){
          while (finWanted !== null){
            var requested = finWanted;
            finWanted = null;
            try{
              var decoded = await finDecoder.decode({frameIndex:requested});
              if (finWanted === null){
                finCtx.clearRect(0,0,finCanvas.width,finCanvas.height);
                finCtx.drawImage(decoded.image,0,0,finCanvas.width,finCanvas.height);
                finLastDrawn = requested;
              }
              decoded.image.close();
            }catch(error){
              sec.classList.remove('is-frame-controlled');
              finWanted = null;
              useSpriteFallback();
              break;
            }
          }
          finDecoding = false;
        })();
      };
      scrubFin(0);
      update();
    }).catch(function(){
      if (finDecoder) finDecoder.close();
      finDecoder = null;
      useSpriteFallback();
    });
  } else useSpriteFallback();

  var cur = -1, pending = false, total = 0;
  function measure(){ total = sec.offsetHeight - innerHeight; }

  function frame(){
    pending = false;
    var r = sec.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    var p = Math.min(1, Math.max(0, -r.top / total));
    scrubFin(p);
    hint.style.opacity = p > .03 ? 0 : 1;
    var i = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    if (i !== cur){ cur = i; setStep(i); }
  }

  function update(){ if (!pending){ pending = true; requestAnimationFrame(frame); } }

  measure();
  addEventListener('scroll', update, {passive:true});
  addEventListener('resize', function(){ measure(); update(); }, {passive:true});
  update();
})();
