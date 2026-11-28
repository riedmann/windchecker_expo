/**
 * Leaflet page for the spot map (runs inside a WebView).
 * Same features as the website's RadarMap.tsx:
 *  - "Aktuell": animated RainViewer radar (last ~2 h) + current wind at stations (summer)
 *  - "Prognose 48 h" (summer): Open-Meteo wind field as colour overlay with arrows
 * Station and forecast data are fetched by the app (they need the access token)
 * and handed in via window.wc.setStations / window.wc.setForecast.
 */
export function mapHtml(o: { lat: number; lon: number; name: string; showWind: boolean }) {
  return `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body{margin:0;height:100%;font:13px system-ui,-apple-system,Roboto,sans-serif;color:#334155;background:#fff}
  #wrap{display:flex;flex-direction:column;height:100%}
  #top{display:flex;gap:4px;padding:8px 10px;border-bottom:1px solid #f1f5f9}
  .seg{display:flex;gap:2px;background:#f1f5f9;border-radius:12px;padding:3px}
  .seg button{border:0;background:transparent;font:700 13px system-ui;color:#64748b;padding:6px 12px;border-radius:9px}
  .seg button.on{background:#fff;color:#1e293b;box-shadow:0 1px 3px rgba(0,0,0,.15)}
  #map{flex:1}
  #ctl{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid #f1f5f9}
  #play{width:36px;height:36px;border-radius:18px;border:0;color:#fff;font-size:14px;background:linear-gradient(135deg,#06b6d4,#3b82f6);flex-shrink:0}
  #play:disabled{opacity:.4}
  input[type=range]{flex:1;accent-color:#0891b2;min-width:80px}
  #time{font:12px ui-monospace,monospace;color:#475569;min-width:86px;text-align:right}
  #layers{display:flex;gap:2px;background:#f1f5f9;border-radius:10px;padding:3px;margin:0 10px 6px;align-self:flex-start}
  #layers button{border:0;background:transparent;font:700 11px system-ui;color:#94a3b8;padding:4px 9px;border-radius:7px}
  #layers button.on{background:#fff;color:#1e293b;box-shadow:0 1px 3px rgba(0,0,0,.15)}
  #legend{padding:0 10px 8px;font-size:10.5px;color:#64748b;display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}
  .bar{display:inline-block;height:8px;width:110px;border-radius:9px}
  #loading{position:absolute;inset:0;z-index:600;display:none;align-items:center;justify-content:center;background:rgba(255,255,255,.45);font-weight:700;color:#475569}
  .leaflet-tooltip{font-size:12px}
</style></head>
<body><div id="wrap">
  ${o.showWind ? `<div id="top"><div class="seg"><button id="mNow" class="on">Aktuell</button><button id="mFc">Prognose 48 h</button></div></div>` : ""}
  <div style="position:relative;flex:1;display:flex"><div id="map"></div><div id="loading">Lade Windprognose …</div></div>
  <div id="ctl"><button id="play">❚❚</button><input id="range" type="range" min="0" max="0" value="0"><span id="time">–</span></div>
  <div id="layers"><button id="lRadar" class="on">Regenradar</button>${o.showWind ? `<button id="lWind" class="on">Windmessung</button>` : ""}</div>
  <div id="legend"></div>
</div>
<script>
(function(){
  var LAT=${o.lat}, LON=${o.lon}, NAME=${JSON.stringify(o.name)}, SHOW_WIND=${o.showWind};
  var post=function(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(m))};
  var $=function(id){return document.getElementById(id)};
  var pad=function(n){return String(n).padStart(2,"0")};
  var clock=function(d){return pad(d.getHours())+":"+pad(d.getMinutes())};
  var WD=["So","Mo","Di","Mi","Do","Fr","Sa"];
  var COMPASS=["N","NO","O","SO","S","SW","W","NW"];
  function windColor(k){return k<8?"#94a3b8":k<15?"#38bdf8":k<22?"#06b6d4":k<30?"#10b981":k<40?"#84cc16":k<50?"#f59e0b":"#ef4444"}

  var map=L.map("map",{zoomControl:true,attributionControl:true,minZoom:5,maxZoom:11}).setView([LAT,LON],SHOW_WIND?9:8);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap"}).addTo(map);
  L.circleMarker([LAT,LON],{radius:22,color:"#0891b2",weight:1,fillOpacity:.05}).addTo(map);
  L.marker([LAT,LON],{zIndexOffset:1000,icon:L.divIcon({className:"",iconSize:[18,18],iconAnchor:[9,9],html:'<div style="width:18px;height:18px;border-radius:9px;background:#0891b2;border:3px solid #fff;box-sizing:border-box;box-shadow:0 0 0 4px rgba(8,145,178,.35)"></div>'})})
    .addTo(map).bindTooltip("<b>"+NAME.replace(/</g,"&lt;")+"</b>",{permanent:true,direction:"right",offset:[10,0]});

  var mode="now", layers={radar:true,wind:SHOW_WIND};

  // ---------- radar ----------
  var frames=[], radarLayers=[], idx=0, playing=true, timer=null;
  fetch("https://api.rainviewer.com/public/weather-maps.json").then(function(r){return r.json()}).then(function(d){
    frames=(d.radar&&d.radar.past)||[];
    radarLayers=frames.map(function(f){return L.tileLayer(d.host+f.path+"/256/{z}/{x}/{y}/2/1_1.png",{opacity:0,maxNativeZoom:7,maxZoom:11,zIndex:10,attribution:"Radar &copy; RainViewer"}).addTo(map)});
    idx=frames.length-1; render(); loop();
  }).catch(function(){});

  function loop(){
    clearTimeout(timer);
    if(mode==="now"){
      if(!playing||frames.length<2||!layers.radar) return;
      timer=setTimeout(function(){idx=(idx+1)%frames.length;render();loop()}, idx===frames.length-1?1800:600);
    } else {
      if(!fPlaying||!forecast) return;
      timer=setTimeout(function(){fIdx=(fIdx+1)%forecast.times.length;render();loop()},700);
    }
  }

  // ---------- stations ----------
  var stationLayer=L.layerGroup().addTo(map), stations=[], shown=[];
  function arrowSvg(dir,size){return '<svg viewBox="0 0 24 24" width="'+size+'" height="'+size+'" style="transform:rotate('+dir+'deg)"><path d="M12 22 L6 8 L12 11 L18 8 Z" fill="#0f172a"/></svg>'}
  function drawStations(){
    stationLayer.clearLayers();
    shown=stations.filter(function(s){return s.speed!=null&&s.speed<250})
      .map(function(s){return {s:s,d:Math.hypot((s.lat-LAT)*111,(s.lon-LON)*111*Math.cos(LAT*Math.PI/180))}})
      .filter(function(x){return x.d<=70}).sort(function(a,b){return a.d-b.d}).slice(0,35).map(function(x){return x.s});
    if(mode!=="now"||!layers.wind) return;
    shown.forEach(function(s){
      var html='<div style="width:30px;height:30px;border-radius:15px;background:'+windColor(s.speed||0)+';box-shadow:0 1px 6px rgba(0,0,0,.35);border:2px solid #fff;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;font:700 10px/1 system-ui;color:#0f172a">'+(s.dir!=null?arrowSvg(s.dir,11):"")+'<span>'+(s.speed!=null?Math.round(s.speed):"–")+'</span></div>';
      var t=new Date(s.t);
      L.marker([s.lat,s.lon],{icon:L.divIcon({className:"",iconSize:[30,30],iconAnchor:[15,15],html:html})})
        .bindTooltip("<b>"+s.name+"</b>"+(s.altitude!=null?" ("+s.altitude+" m)":"")+"<br>Wind "+(s.speed==null?"–":s.speed)+" km/h"+(s.dir!=null?" aus "+COMPASS[Math.round(s.dir/45)%8]:"")+" · Böen "+(s.gust==null?"–":s.gust)+" km/h<br>"+clock(t)+" Uhr · "+s.source,{direction:"top",offset:[0,-14]})
        .addTo(stationLayer);
    });
  }

  // ---------- forecast field ----------
  var forecast=null, fIdx=0, fPlaying=false, field=null, arrows=L.layerGroup(), fieldCache={}, grid=null;
  var STOPS=[[0,[148,163,184]],[8,[56,189,248]],[15,[6,182,212]],[22,[16,185,129]],[30,[132,204,22]],[40,[245,158,11]],[50,[239,68,68]],[70,[190,24,93]]];
  function rgb(k){if(k<=0)return STOPS[0][1];for(var i=1;i<STOPS.length;i++){if(k<=STOPS[i][0]){var a=STOPS[i-1],b=STOPS[i],t=(k-a[0])/(b[0]-a[0]);return [0,1,2].map(function(j){return Math.round(a[1][j]+(b[1][j]-a[1][j])*t)})}}return STOPS[STOPS.length-1][1]}
  var legendGradient="linear-gradient(to right,"+STOPS.map(function(s){return "rgb("+s[1].join(",")+") "+Math.round(s[0]/70*100)+"%"}).join(",")+")";
  function renderField(values,n){
    var px=240,c=document.createElement("canvas");c.width=px;c.height=px;var ctx=c.getContext("2d"),img=ctx.createImageData(px,px),F=.14;
    for(var y=0;y<px;y++){var gy=(1-(y+.5)/px)*n-.5,i0=Math.max(0,Math.min(n-1,Math.floor(gy))),i1=Math.min(n-1,i0+1),ty=Math.max(0,Math.min(1,gy-i0));
      for(var x=0;x<px;x++){var gx=(x+.5)/px*n-.5,j0=Math.max(0,Math.min(n-1,Math.floor(gx))),j1=Math.min(n-1,j0+1),tx=Math.max(0,Math.min(1,gx-j0));
        var v=values[i0*n+j0]*(1-tx)*(1-ty)+values[i0*n+j1]*tx*(1-ty)+values[i1*n+j0]*(1-tx)*ty+values[i1*n+j1]*tx*ty,c3=rgb(v);
        var e=Math.min(x,y,px-1-x,px-1-y)/(px*F),f=e>=1?1:e*e*(3-2*e),o=(y*px+x)*4;
        img.data[o]=c3[0];img.data[o+1]=c3[1];img.data[o+2]=c3[2];img.data[o+3]=Math.round(150*f)}}
    ctx.putImageData(img,0,0);return c.toDataURL("image/png");
  }
  var arrowCache={};
  function arrowIcon(dir){var d=(Math.round(dir/10)*10)%360;if(!arrowCache[d])arrowCache[d]=L.divIcon({className:"",iconSize:[16,16],iconAnchor:[8,8],html:'<svg viewBox="0 0 24 24" width="16" height="16" style="transform:rotate('+d+'deg);filter:drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 1px #fff)"><path d="M12 22 L6 8 L12 11 L18 8 Z" fill="#0f172a" fill-opacity=".8"/></svg>'});return arrowCache[d]}
  function drawForecast(){
    if(field){map.removeLayer(field);field=null}
    arrows.clearLayers();
    if(mode!=="forecast"||!forecast||!grid) return;
    var url=fieldCache[fIdx]||(fieldCache[fIdx]=renderField(forecast.points.map(function(p){return p.speed[fIdx]||0}),grid.n));
    field=L.imageOverlay(url,grid.bounds,{opacity:.85,zIndex:5}).addTo(map);
    forecast.points.forEach(function(p){L.marker([p.lat,p.lon],{icon:arrowIcon(p.dir[fIdx]||0),interactive:false}).addTo(arrows)});
  }

  // ---------- UI ----------
  function render(){
    var isNow=mode==="now";
    radarLayers.forEach(function(l,i){l.setOpacity(isNow&&layers.radar&&i===idx?.75:0)});
    drawStations(); drawForecast();
    if(isNow){arrows.remove()}else{arrows.addTo(map)}
    var r=$("range"),t=$("time"),p=$("play");
    if(isNow){
      r.max=Math.max(0,frames.length-1); r.value=idx; r.disabled=p.disabled=!layers.radar||frames.length<2;
      p.textContent=playing?"❚❚":"▶";
      var f=frames[idx]; t.innerHTML=f?clock(new Date(f.time*1000))+" Uhr"+(idx===frames.length-1?' <b style="color:#0891b2">jetzt</b>':""):"–";
    } else {
      r.max=Math.max(0,(forecast?forecast.times.length:1)-1); r.value=fIdx; r.disabled=p.disabled=!forecast;
      p.textContent=fPlaying?"❚❚":"▶";
      var ft=forecast&&forecast.times[fIdx]; if(ft){var d=new Date(ft);t.textContent=WD[d.getDay()]+" "+clock(d)+" Uhr"}else t.textContent="–";
    }
    $("layers").style.display=isNow?"flex":"none";
    $("lRadar").className=layers.radar?"on":"";
    if($("lWind"))$("lWind").className=layers.wind?"on":"";
    if($("mNow")){$("mNow").className=isNow?"on":"";$("mFc").className=isNow?"":"on"}
    $("loading").style.display=!isNow&&!forecast?"flex":"none";
    $("legend").innerHTML=isNow
      ? '<span>Niederschlag <span class="bar" style="background:linear-gradient(to right,#7dd3fc,#fde047 60%,#dc2626)"></span> stark</span>'
        +(SHOW_WIND&&layers.wind?' · '+(shown.length?"Kreise: Wind km/h, Pfeil = Windrichtung":stations.length?"Keine Messstation im Umkreis von 70 km":""):"")
        +'<br>Radar: RainViewer (letzte 2 h)'+(SHOW_WIND?" · Wind: MeteoSchweiz, DWD, GeoSphere Austria":"")
      : '0 <span class="bar" style="width:130px;background:'+legendGradient+'"></span> 70 km/h · Pfeil = Windrichtung<br>Prognose: Open-Meteo (DWD ICON)';
  }
  $("play").onclick=function(){if(mode==="now")playing=!playing;else fPlaying=!fPlaying;render();loop()};
  $("range").oninput=function(e){var v=Number(e.target.value);if(mode==="now"){playing=false;idx=v}else{fPlaying=false;fIdx=v}render();loop()};
  $("lRadar").onclick=function(){layers.radar=!layers.radar;render();loop()};
  if($("lWind"))$("lWind").onclick=function(){layers.wind=!layers.wind;render()};
  if($("mNow")){
    $("mNow").onclick=function(){mode="now";render();loop()};
    $("mFc").onclick=function(){mode="forecast";if(!forecast)post({type:"needForecast"});render();loop()};
  }

  window.wc={
    setStations:function(s){stations=s||[];render()},
    setForecast:function(f){
      forecast=f; fieldCache={}; fIdx=0;
      if(f&&f.points&&f.points.length){
        var n=Math.round(Math.sqrt(f.points.length)),la=f.points.map(function(p){return p.lat}),lo=f.points.map(function(p){return p.lon});
        var a=Math.min.apply(0,la),b=Math.max.apply(0,la),c=Math.min.apply(0,lo),d=Math.max.apply(0,lo),hl=(b-a)/(n-1)/2,hn=(d-c)/(n-1)/2;
        grid={n:n,bounds:[[a-hl,c-hn],[b+hl,d+hn]]};
      }
      render();loop();
    }
  };
  render();
  // the WebView may still change size after the first layout → let Leaflet re-measure
  [100,500,1500].forEach(function(t){setTimeout(function(){map.invalidateSize()},t)});
  window.addEventListener("resize",function(){map.invalidateSize()});
  post({type:"ready"});
})();
</script></body></html>`;
}
