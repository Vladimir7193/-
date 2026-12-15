const $=id=>document.getElementById(id);let status=null,events=[],busy=false;
const date=t=>t===null||t===undefined?'—':new Date(t).toISOString().replace('T',' ').replace('.000Z',' UTC');
async function api(route,body){const r=await fetch('/api/'+route,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const x=await r.json();if(!r.ok)throw Error(x.error||'HTTP');return x;}
function cell(row,text){const c=document.createElement('td');c.textContent=String(text??'—');row.append(c);}
function render(){
 $('stats').replaceChildren();for(const [title,value]of [['Режим',status.running?'Сбор включён':'Пауза'],['Успешных опросов',status.pollCount],['WAL записей',status.records],['Последний опрос',date(status.lastPoll)]]){const el=document.createElement('article');const h=document.createElement('small');h.textContent=title;const p=document.createElement('strong');p.textContent=value;el.append(h,p);$('stats').append(el);}
 $('error').textContent=status.error?`Сбор неполон: ${status.error}. История сохранена; проверьте сеть/прокси. `:'';
 $('toggle').textContent=status.running?'Приостановить':'Продолжить сбор';
 $('streams').replaceChildren();for(const s of status.streams){const p=document.createElement('p');p.textContent=`${s.symbol}: сделки ${date(s.lastTrade)} · последний закрытый15s ${date(s.last15s)} · буфер15s ${s.bars15s} · 7m ${s.closed7m} · parent15m ${s.closedParent} · сегмент ${s.segment} · ${s.candidate?'есть preliminary':'ожидание кандидата/прогрев'}`;$('streams').append(p);}
 $('events').replaceChildren();const f=$('filter').value;for(const e of events.filter(x=>f==='all'||(f==='signals'?x.type==='S1_EXPERIMENTAL_CONFIRMATION':!/^(PIVOT|CCI_|AMBIGUOUS)/.test(x.type)))){const tr=document.createElement('tr');cell(tr,date(e.knownAt));cell(tr,e.type);cell(tr,e.symbol);cell(tr,JSON.stringify(e));$('events').append(tr);}
 $('diagnostic').textContent=JSON.stringify(status,null,2);
}
async function refresh(){if(busy)return;busy=true;try{[status,events]=await Promise.all([api('status'),api('events')]);render();const r=await api('replay');$('replay').textContent=JSON.stringify({mode:r.mode,trades:r.trades,signals:r.signals?.length,note:r.note,session:r.session},null,2);}catch{$('error').textContent='Нет связи с локальным сервером. История на диске; проверьте консоль.';}finally{busy=false;}}
$('filter').onchange=()=>status&&render();$('toggle').onclick=async()=>{try{await api('control',{running:!status?.running});refresh();}catch(e){$('error').textContent=e.message;}};
$('config').onsubmit=async e=>{e.preventDefault();try{await api('config',{symbols:$('symbols').value.toUpperCase().split(',').map(x=>x.trim()).filter(Boolean)});$('saved').textContent='Сохранено. Перезапустите .bat.';}catch(e){$('saved').textContent=e.message;}};
api('config').then(x=>$('symbols').value=x.symbols.join(', ')).catch(()=>{});refresh();setInterval(refresh,3000);
