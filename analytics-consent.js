(function(){
  'use strict';
  var measurementId='G-G2JT6YSGDL';
  var storageKey='lusa-analytics-consent-v1';
  var banner=document.getElementById('cookie-consent');
  var choiceButtons=banner?banner.querySelectorAll('[data-analytics-choice]'):[];

  function getChoice(){
    try{return localStorage.getItem(storageKey)||'';}catch(error){return '';}
  }
  function loadAnalytics(){
    if(window.__lusaAnalyticsLoaded) return;
    window.__lusaAnalyticsLoaded=true;
    window.dataLayer=window.dataLayer||[];
    window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
    window.gtag('consent','default',{
      analytics_storage:'granted',
      ad_storage:'denied',
      ad_user_data:'denied',
      ad_personalization:'denied'
    });
    window.gtag('js',new Date());
    window.gtag('config',measurementId,{send_page_view:true});
    var tag=document.createElement('script');
    tag.async=true;
    tag.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(measurementId);
    document.head.appendChild(tag);
  }
  function eraseAnalyticsCookies(){
    var hostParts=location.hostname.split('.');
    var rootDomain=hostParts.length>2?'.'+hostParts.slice(-2).join('.'):'.'+location.hostname;
    document.cookie.split(';').forEach(function(part){
      var name=part.trim().split('=')[0];
      if(name.indexOf('_ga')!==0) return;
      document.cookie=name+'=; Max-Age=0; path=/; SameSite=Lax';
      document.cookie=name+'=; Max-Age=0; path=/; domain='+location.hostname+'; SameSite=Lax';
      document.cookie=name+'=; Max-Age=0; path=/; domain='+rootDomain+'; SameSite=Lax';
    });
  }
  function setChoice(choice){
    try{localStorage.setItem(storageKey,choice);}catch(error){}
    if(banner) banner.hidden=true;
    if(choice==='accepted') loadAnalytics();
    else {
      if(window.gtag) window.gtag('consent','update',{analytics_storage:'denied'});
      eraseAnalyticsCookies();
    }
  }
  window.LUSA_TRACK_EVENT=function(eventName,params){
    if(getChoice()!=='accepted'||!window.gtag||!eventName) return;
    try{window.gtag('event',eventName,params||{});}catch(error){}
  };
  window.LUSA_GET_ANALYTICS_CONTEXT=function(callback){
    var accepted=getChoice()==='accepted';
    if(!accepted||!window.gtag){callback({consent:'no',clientId:''});return;}
    var finished=false;
    var timer=setTimeout(function(){
      if(finished) return;
      finished=true;
      callback({consent:'yes',clientId:''});
    },700);
    window.gtag('get',measurementId,'client_id',function(clientId){
      if(finished) return;
      finished=true;
      clearTimeout(timer);
      callback({consent:'yes',clientId:String(clientId||'')});
    });
  };

  if(banner){
    if(getChoice()) banner.hidden=true;
    Array.prototype.forEach.call(choiceButtons,function(button){
      button.addEventListener('click',function(){setChoice(button.getAttribute('data-analytics-choice'));});
    });
    document.querySelectorAll('[data-cookie-settings]').forEach(function(button){
      button.addEventListener('click',function(){banner.hidden=false;});
    });
  }
  if(getChoice()==='accepted') loadAnalytics();
})();
