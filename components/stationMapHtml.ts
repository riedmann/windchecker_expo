import { SOURCES } from "@/lib/sources";

/** stations further away than this are left out */
export const STATION_RADIUS_KM = 70;

/**
 * Leaflet page for summer spots (runs inside a WebView): real measurements
 * only – current wind at the stations within 70 km, no radar, no forecast.
 * Same as the website's StationMap.tsx. The station data is fetched by the
 * app (it needs the access token) and handed in via window.wc.setStations.
 */
export function stationMapHtml(o: { lat: number; lon: number; name: string }) {
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body{margin:0;height:100%;font:13px system-ui,-apple-system,Roboto,sans-serif;color:#334155;background:#fff}
  #wrap{display:flex;flex-direction:column;height:100%}
  #head{padding:8px 12px;border-bottom:1px solid #f1f5f9}
  #count{font-weight:700;color:#334155}
  #time{font-size:11px;color:#64748b;margin-top:1px}
  #map{flex:1}
  #foot{padding:8px 12px 10px;border-top:1px solid #f1f5f9;font-size:10.5px;color:#64748b}
  #nearest{font-size:12.5px;color:#334155;margin-bottom:6px}
  .lg{display:flex;flex-wrap:wrap;gap:3px 8px;align-items:center;margin-bottom:4px}
  .dot{display:inline-block;width:9px;height:9px;border-radius:5px;margin-right:3px;vertical-align:-1px}
  .leaflet-tooltip{font-size:12px}
</style></head>
<body><div id="wrap">
  <div id="head"><div id="count">Lade Messwerte …</div><div id="time"></div></div>
  <div id="map"></div>
  <div id="foot"><div id="nearest"></div><div id="legend" class="lg"></div><div>Gemessen: ${SOURCES.windStations}</div></div>
</div>
<script>
(function(){
  var LAT=${o.lat}, LON=${o.lon}, NAME=${JSON.stringify(o.name)}, RADIUS=${STATION_RADIUS_KM}, MAX=35;
  var post=function(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(m))};
  var $=function(id){return document.getElementById(id)};
  var pad=function(n){return String(n).padStart(2,"0")};
  var clock=function(d){return pad(d.getHours())+":"+pad(d.getMinutes())};
  var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
  var COMPASS=["N","NO","O","SO","S","SW","W","NW"];
  function windColor(k){return k<8?"#94a3b8":k<15?"#38bdf8":k<22?"#06b6d4":k<30?"#10b981":k<40?"#84cc16":k<50?"#f59e0b":"#ef4444"}
  var r0=function(v){return v==null?"–":Math.round(v)};

  $("legend").innerHTML="<span>Wind km/h:</span>"+[["#94a3b8","&lt; 8"],["#38bdf8","8–15"],["#06b6d4","15–22"],["#10b981","22–30"],["#84cc16","30–40"],["#f59e0b","40–50"],["#ef4444","50+"]]
    .map(function(x){return '<span><span class="dot" style="background:'+x[0]+'"></span>'+x[1]+"</span>"}).join("")+"<span>· Pfeil = Windrichtung</span>";

  var map=L.map("map",{zoomControl:true,attributionControl:true,minZoom:6,maxZoom:12}).setView([LAT,LON],9);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap"}).addTo(map);
  L.circleMarker([LAT,LON],{radius:22,color:"#0891b2",weight:1,fillOpacity:.05}).addTo(map);
  L.marker([LAT,LON],{zIndexOffset:1000,icon:L.divIcon({className:"",iconSize:[18,18],iconAnchor:[9,9],html:'<div style="width:18px;height:18px;border-radius:9px;background:#0891b2;border:3px solid #fff;box-sizing:border-box;box-shadow:0 0 0 4px rgba(8,145,178,.35)"></div>'})})
    .addTo(map).bindTooltip("<b>"+esc(NAME)+"</b>",{permanent:true,direction:"right",offset:[10,0]});

  var layer=L.layerGroup().addTo(map);
  function arrowSvg(dir,size){return '<svg viewBox="0 0 24 24" width="'+size+'" height="'+size+'" style="transform:rotate('+dir+'deg)"><path d="M12 22 L6 8 L12 11 L18 8 Z" fill="#0f172a"/></svg>'}

  function draw(stations){
    layer.clearLayers();
    var shown=(stations||[]).filter(function(s){return s.speed!=null&&s.speed<250})
      .map(function(s){return {s:s,d:Math.hypot((s.lat-LAT)*111,(s.lon-LON)*111*Math.cos(LAT*Math.PI/180))}})
      .filter(function(x){return x.d<=RADIUS}).sort(function(a,b){return a.d-b.d}).slice(0,MAX);
    var latest=null;
    shown.forEach(function(x){
      var s=x.s; if(!latest||s.t>latest)latest=s.t;
      var html='<div style="width:30px;height:30px;border-radius:15px;background:'+windColor(s.speed||0)+';box-shadow:0 1px 6px rgba(0,0,0,.35);border:2px solid #fff;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;font:700 10px/1 system-ui;color:#0f172a">'+(s.dir!=null?arrowSvg(s.dir,11):"")+'<span>'+r0(s.speed)+'</span></div>';
      L.marker([s.lat,s.lon],{zIndexOffset:500,icon:L.divIcon({className:"",iconSize:[30,30],iconAnchor:[15,15],html:html})})
        .bindTooltip("<b>"+esc(s.name)+"</b>"+(s.altitude!=null?" ("+s.altitude+" m)":"")+" · "+Math.round(x.d)+" km<br>Wind "+r0(s.speed)+" km/h"+(s.dir!=null?" aus "+COMPASS[Math.round(s.dir/45)%8]:"")+" · Böen "+r0(s.gust)+" km/h<br>"+clock(new Date(s.t))+" Uhr · "+esc(s.source),{direction:"top",offset:[0,-14]})
        .addTo(layer);
    });
    $("count").textContent=shown.length?shown.length+" Messstationen im Umkreis von "+RADIUS+" km":"Keine Messstation im Umkreis von "+RADIUS+" km";
    $("time").textContent=latest?"gemessen bis "+clock(new Date(latest))+" Uhr · 10-Minuten-Mittel · Station antippen für Details":"";
    var n=shown[0];
    $("nearest").innerHTML=n?"Nächste Station: <b>"+esc(n.s.name)+"</b> ("+Math.round(n.d)+" km) · <b style=\\"color:"+windColor(n.s.speed||0)+"\\">"+r0(n.s.speed)+" km/h</b>"+(n.s.dir!=null?" aus "+COMPASS[Math.round(n.s.dir/45)%8]:"")+" · Böen "+r0(n.s.gust)+" km/h":"";
  }

  window.wc={setStations:function(s){if(s)draw(s);else if(!layer.getLayers().length)$("count").textContent="Messwerte nicht verfügbar"}};
  // the WebView may still change size after the first layout → let Leaflet re-measure
  [100,500,1500].forEach(function(t){setTimeout(function(){map.invalidateSize()},t)});
  window.addEventListener("resize",function(){map.invalidateSize()});
  post({type:"ready"});
})();
</script></body></html>`;
}
