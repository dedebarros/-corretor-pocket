
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fmtDateTime=v=>v?new Date(v).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
const fmtFullDate=v=>v?new Date(v).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const brlFormatter=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
function formatBRLInput(value){
  const digits=String(value||'').replace(/\D/g,'');
  return digits?brlFormatter.format(Number(digits)/100):'';
}
function bindCurrencyInput(input){
  if(!input||input.dataset.currencyBound)return;
  input.dataset.currencyBound='true';
  input.inputMode='numeric';
  input.addEventListener('input',()=>{input.value=formatBRLInput(input.value)});
}
function bindCurrencyInputs(root=document){root.querySelectorAll('.currency-input').forEach(bindCurrencyInput)}
function formatWhatsApp(value){
  let digits=String(value||'').replace(/\D/g,'');
  if(digits.length>11&&digits.startsWith('55'))digits=digits.slice(2);
  digits=digits.slice(0,11);
  if(!digits)return '';
  if(digits.length<=2)return `(${digits}`;
  const ddd=digits.slice(0,2), number=digits.slice(2);
  if(number.length<=5)return `(${ddd}) ${number}`;
  const firstLength=number.length===8&&number[0]!=='9'?4:5;
  return `(${ddd}) ${number.slice(0,firstLength)}-${number.slice(firstLength)}`;
}
function bindPhoneInput(input){
  if(!input||input.dataset.phoneBound)return;
  input.dataset.phoneBound='true';
  input.inputMode='numeric';
  input.addEventListener('input',()=>{input.value=formatWhatsApp(input.value)});
}
function bindPhoneInputs(root=document){root.querySelectorAll('.phone-input').forEach(bindPhoneInput)}
const sameDay=(v,d=new Date())=>{if(!v)return false;const x=new Date(v);return x.toDateString()===d.toDateString()};
const esc=s=>(s||'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
let taskFilter='open';

function openDlg(id){document.getElementById(id).showModal()}
function closeDlg(id){document.getElementById(id).close()}
function nowLocal(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)}
function waLink(phone,text=''){const n=(phone||'').replace(/\D/g,'');return `https://wa.me/${n.startsWith('55')?n:'55'+n}?text=${encodeURIComponent(text)}`}
function telLink(phone){return `tel:${(phone||'').replace(/[^\d+]/g,'')}`}
function mapLink(addr){return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr||'')}`}

async function clients(){return (await getAll('clients')).filter(x=>!x.deleted)}
async function visibleRecords(name){
  const activeIds=new Set((await clients()).map(c=>c.id));
  return (await getAll(name)).filter(x=>!x.deleted&&(!x.clientId||activeIds.has(x.clientId)));
}
async function clientById(id){return id?await getOne('clients',id):null}
async function fillClientSelect(){
  const list=(await clients()).sort((a,b)=>a.name.localeCompare(b.name));
  $('#clientSelect').innerHTML='<option value="">Selecione...</option>'+list.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
}
function setView(name){
  $$('.tab').forEach(x=>x.classList.toggle('active',x.dataset.view===name));
  $$('.view').forEach(x=>x.classList.remove('active'));
  $('#'+name+'View').classList.add('active');
}
async function render(){
  await Promise.all([renderKpis(),renderPriority(),renderAgenda(),renderClients(),renderTasks(),renderVisits(),renderSyncStatus()]);
}
async function renderKpis(){
  const cs=await clients(), [ts,vs,ps]=await Promise.all(['tasks','visits','proposals'].map(visibleRecords));
  const open=ts.filter(t=>!t.done), overdue=open.filter(t=>t.dueAt && new Date(t.dueAt)<new Date()).length;
  const todayVisits=vs.filter(v=>sameDay(v.when)).length;
  const todayProps=ps.filter(p=>sameDay(p.createdAt)).length;
  $('#kpis').innerHTML=[
    ['Clientes',cs.length],['Atrasadas',overdue],['Visitas hoje',todayVisits],['Propostas hoje',todayProps]
  ].map(([l,n])=>`<div class="kpi"><b>${n}</b><span>${l}</span></div>`).join('');
}
async function renderPriority(){
  const ts=(await visibleRecords('tasks')).filter(t=>!t.done).sort((a,b)=>new Date(a.dueAt||'9999')-new Date(b.dueAt||'9999')).slice(0,5);
  const map=Object.fromEntries((await clients()).map(c=>[c.id,c]));
  $('#priorityList').innerHTML=ts.length?ts.map(t=>{
    const c=map[t.clientId], late=t.dueAt&&new Date(t.dueAt)<new Date();
    return `<div class="card"><div class="row"><div class="grow"><b>${esc(t.title)}</b>
      <div class="muted">${c?esc(c.name)+' · ':''}${fmtDateTime(t.dueAt)}</div></div>
      <span class="badge ${late?'danger':''}">${late?'Atrasada':'Pendente'}</span></div>
      <div class="actions"><button class="mini primary" onclick="completeTask('${t.id}')">Concluir</button>
      <button class="mini" onclick="postponeTask('${t.id}',1)">+1 dia</button>
      <button class="mini danger" onclick="deleteRecord('tasks','${t.id}','tarefa','${t.clientId||''}')">Excluir</button></div></div>`;
  }).join(''):'<div class="empty">Nenhuma prioridade pendente.</div>';
}
async function renderAgenda(){
  const vs=(await visibleRecords('visits')).filter(v=>sameDay(v.when)).sort((a,b)=>new Date(a.when)-new Date(b.when));
  const map=Object.fromEntries((await clients()).map(c=>[c.id,c]));
  $('#todayAgenda').innerHTML=vs.length?vs.map(v=>{
    const c=map[v.clientId];
    return `<div class="card"><div class="row"><div class="grow"><b>${fmtDateTime(v.when)} · ${esc(c?.name||'Cliente')}</b>
      <div class="muted">${esc(v.property||'Imóvel não informado')}</div></div><span class="badge">${esc(v.status||'Agendada')}</span></div>
      <div class="actions">${v.address?`<a class="mini" href="${mapLink(v.address)}" target="_blank">Mapa</a>`:''}
      ${c?.phone?`<a class="mini" href="${waLink(c.phone,'Olá, '+c.name+'. Confirmando nossa visita.')}">WhatsApp</a>`:''}
      ${v.status!=='Realizada'?`<button class="mini primary" onclick="openFeedback('${v.id}')">Finalizar</button>`:''}</div></div>`;
  }).join(''):'<div class="empty">Nenhuma visita hoje.</div>';
}
async function renderClients(){
  const q=($('#clientSearch')?.value||'').toLowerCase();
  const list=(await clients()).filter(c=>[c.name,c.phone,c.profile,c.regions].join(' ').toLowerCase().includes(q))
    .sort((a,b)=>a.name.localeCompare(b.name));
  $('#clientsList').innerHTML=list.length?list.map(c=>`<div class="card" onclick="showClient('${c.id}')">
    <div class="row"><div class="grow"><b>${esc(c.name)}</b><div class="muted">${esc(c.profile||'Perfil ainda não preenchido')}</div></div>
    <span class="badge">${esc(c.stage||'Novo')}</span></div>
    ${c.phone?`<div class="actions"><a class="mini primary" onclick="event.stopPropagation()" href="${waLink(c.phone,'Olá, '+c.name+'.')}">WhatsApp</a></div>`:''}</div>`).join(''):'<div class="empty">Nenhum cliente encontrado.</div>';
}
async function renderTasks(){
  let list=await visibleRecords('tasks'); const now=new Date();
  if(taskFilter==='open') list=list.filter(t=>!t.done);
  if(taskFilter==='overdue') list=list.filter(t=>!t.done&&t.dueAt&&new Date(t.dueAt)<now);
  if(taskFilter==='done') list=list.filter(t=>t.done);
  list.sort((a,b)=>new Date(a.dueAt||'9999')-new Date(b.dueAt||'9999'));
  const map=Object.fromEntries((await clients()).map(c=>[c.id,c]));
  $('#tasksList').innerHTML=list.length?list.map(t=>`<div class="card"><div class="row"><div class="grow"><b>${esc(t.title)}</b>
    <div class="muted">${esc(map[t.clientId]?.name||'Sem cliente')} · ${fmtDateTime(t.dueAt)}</div></div>
    <span class="badge ${!t.done&&t.dueAt&&new Date(t.dueAt)<now?'danger':t.done?'ok':''}">${t.done?'Concluída':'Pendente'}</span></div>
    <div class="actions">${!t.done?`<button class="mini primary" onclick="completeTask('${t.id}')">Concluir</button><button class="mini" onclick="postponeTask('${t.id}',1)">+1 dia</button>`:''}<button class="mini danger" onclick="deleteRecord('tasks','${t.id}','tarefa','${t.clientId||''}')">Excluir</button></div></div>`).join('')
    :'<div class="empty">Nenhuma tarefa nesta categoria.</div>';
}
async function renderVisits(){
  const list=(await visibleRecords('visits')).sort((a,b)=>new Date(a.when)-new Date(b.when));
  const map=Object.fromEntries((await clients()).map(c=>[c.id,c]));
  $('#visitsList').innerHTML=list.length?list.map(v=>`<div class="card"><div class="row"><div class="grow"><b>${fmtDateTime(v.when)} · ${esc(map[v.clientId]?.name||'Cliente')}</b>
    <div class="muted">${esc(v.property||'Imóvel')} ${v.address?'· '+esc(v.address):''}</div></div><span class="badge">${esc(v.status||'Agendada')}</span></div>
    <div class="actions">${v.address?`<a class="mini" target="_blank" href="${mapLink(v.address)}">Mapa</a>`:''}
    ${v.status!=='Realizada'?`<button class="mini primary" onclick="openFeedback('${v.id}')">Finalizar visita</button>`:''}
    <button class="mini danger" onclick="deleteRecord('visits','${v.id}','visita','${v.clientId||''}')">Excluir</button></div></div>`).join('')
    :'<div class="empty">Nenhuma visita registrada.</div>';
}
async function renderSyncStatus(){
  const enabled=await Cloud.enabled(), last=await getSetting('lastSync','');
  $('#syncStatus').textContent=enabled?(last?'Nuvem · '+fmtDateTime(last):'Nuvem ativa'):'Local';
}
async function completeTask(id){
  const t=await getOne('tasks',id); if(!t)return; await putOne('tasks',stamp({...t,done:true,doneAt:new Date().toISOString()})); await render();
}
async function postponeTask(id,days){
  const t=await getOne('tasks',id); if(!t)return; const d=t.dueAt?new Date(t.dueAt):new Date(); d.setDate(d.getDate()+days);
  await putOne('tasks',stamp({...t,dueAt:d.toISOString()})); await render();
}
function tombstone(item){
  const now=new Date().toISOString();
  return {id:item.id,...(item.clientId?{clientId:item.clientId}:{}),deleted:true,purged:true,deletedAt:now,createdAt:item.createdAt||now,updatedAt:now};
}
async function deleteRecord(storeName,id,label,clientId=''){
  if(!confirm(`Excluir esta ${label} definitivamente? Esta ação não poderá ser desfeita.`))return;
  const item=await getOne(storeName,id);if(!item)return;
  await putOne(storeName,tombstone(item));await render();
  if(clientId&&$('#clientDetailDialog').open)await showClient(clientId);
}
async function archiveClient(id){
  const c=await getOne('clients',id);if(!c)return;
  if(!confirm(`Arquivar ${c.name}? O cliente sairá das listas, mas poderá ser restaurado depois.`))return;
  await putOne('clients',stamp({...c,deleted:true,archived:true,archivedAt:new Date().toISOString()}));
  if($('#clientDetailDialog').open)closeDlg('clientDetailDialog');
  await fillClientSelect();await render();
}
async function renderArchivedClients(){
  const list=(await getAll('clients')).filter(c=>c.deleted&&!c.purged).sort((a,b)=>a.name.localeCompare(b.name));
  $('#archivedClientsList').innerHTML=list.length?list.map(c=>`<div class="card"><div class="row"><div class="grow"><b>${esc(c.name)}</b><div class="muted">${esc(c.phone||'Sem WhatsApp')} · Arquivado em ${fmtFullDate(c.archivedAt)}</div></div></div><div class="actions"><button class="mini primary" onclick="restoreClient('${c.id}')">Restaurar</button><button class="mini danger" onclick="purgeClient('${c.id}')">Excluir definitivamente</button></div></div>`).join(''):'<div class="empty">Nenhum cliente arquivado.</div>';
}
async function openArchivedClients(){
  if($('#settingsDialog').open)closeDlg('settingsDialog');
  await renderArchivedClients();
  if(!$('#archivedClientsDialog').open)openDlg('archivedClientsDialog');
}
async function restoreClient(id){
  const c=await getOne('clients',id);if(!c||c.purged)return;
  await putOne('clients',stamp({...c,deleted:false,archived:false,archivedAt:''}));
  await fillClientSelect();await render();await renderArchivedClients();
}
async function purgeClient(id){
  const c=await getOne('clients',id);if(!c)return;
  if(!confirm(`Excluir definitivamente ${c.name} e todo o histórico relacionado? Esta ação não poderá ser desfeita.`))return;
  for(const storeName of ['interactions','tasks','visits','proposals','properties']){
    const related=(await getAll(storeName)).filter(x=>x.clientId===id&&!x.purged);
    for(const item of related)await putOne(storeName,tombstone(item));
  }
  await putOne('clients',tombstone(c));
  await fillClientSelect();await render();await renderArchivedClients();
}
async function openClientForm(id=''){
  $('#clientForm').reset(); $('#clientId').value=id; $('#clientDialogTitle').textContent=id?'Editar cliente':'Novo cliente';
  if(id){const c=await getOne('clients',id); for(const [k,v] of Object.entries({
    clientName:c.name,clientPhone:c.phone,clientStage:c.stage,clientSource:c.source,clientProfile:c.profile,
    clientBudget:c.budget,clientRegions:c.regions,clientPrefs:c.preferences,clientObjections:c.objections
  })) if(document.getElementById(k)) document.getElementById(k).value=v||'';
    $('#clientPhone').value=formatWhatsApp($('#clientPhone').value);
  }
  openDlg('clientDialog');
}
async function saveClient(e){
  e.preventDefault(); const id=$('#clientId').value||uid(), old=await getOne('clients',id);
  const c=stamp({...old,id,name:$('#clientName').value.trim(),phone:$('#clientPhone').value.trim(),stage:$('#clientStage').value,
    source:$('#clientSource').value,profile:$('#clientProfile').value.trim(),budget:$('#clientBudget').value.trim(),
    regions:$('#clientRegions').value.trim(),preferences:$('#clientPrefs').value.trim(),objections:$('#clientObjections').value.trim()});
  await putOne('clients',c); closeDlg('clientDialog'); await fillClientSelect(); await render();
}
async function showClient(id){
  const c=await getOne('clients',id); if(!c)return;
  const ints=(await getAll('interactions')).filter(x=>x.clientId===id&&!x.deleted);
  const vs=(await getAll('visits')).filter(x=>x.clientId===id&&!x.deleted);
  const ps=(await getAll('proposals')).filter(x=>x.clientId===id&&!x.deleted);
  const ts=(await getAll('tasks')).filter(x=>x.clientId===id&&!x.deleted&&!x.done);
  const hist=[
    ...ints.map(x=>({d:x.createdAt,t:x.type||'Contato',x:x.notes,store:'interactions',id:x.id,label:'contato'})),
    ...vs.map(x=>({d:x.when,t:'Visita',x:(x.property||'')+(x.feedbackInterest?' · Interesse '+x.feedbackInterest:''),store:'visits',id:x.id,label:'visita'})),
    ...ps.map(x=>({d:x.createdAt,t:'Proposta',x:(x.value||'')+' '+(x.property||''),store:'proposals',id:x.id,label:'proposta'}))
  ].sort((a,b)=>new Date(b.d)-new Date(a.d)).slice(0,12);
  $('#detailName').textContent=c.name;
  $('#detailBody').innerHTML=`
    <div class="card"><div class="row"><div class="grow"><b>${esc(c.stage||'Novo')}</b><div class="muted">${esc(c.profile||'Perfil não preenchido')}</div></div></div>
    <div class="muted" style="margin-top:8px">${esc(c.budget||'')} ${c.regions?'· '+esc(c.regions):''}</div></div>
    <div class="actions">
      ${c.phone?`<a class="mini primary" href="${waLink(c.phone,'Olá, '+c.name+'.')}">WhatsApp</a><a class="mini" href="${telLink(c.phone)}">Ligar</a>`:''}
      <button class="mini" onclick="openClientForm('${c.id}')">Editar</button>
      <button class="mini" onclick="generateClientPDF('${c.id}')">Ficha PDF</button>
      <button class="mini" onclick="prefillAction('contact','${c.id}')">Registrar contato</button>
      <button class="mini" onclick="prefillAction('visit','${c.id}')">Agendar visita</button>
      <button class="mini danger" onclick="archiveClient('${c.id}')">Arquivar cliente</button>
    </div>
    <h4>Busca</h4><div class="card"><div><b>Preferências</b><div class="muted">${esc(c.preferences||'—')}</div></div>
    <div style="margin-top:8px"><b>Não aceita / objeções</b><div class="muted">${esc(c.objections||'—')}</div></div></div>
    <h4>Próximas ações</h4>${ts.length?ts.map(t=>`<div class="card"><b>${esc(t.title)}</b><div class="muted">${fmtDateTime(t.dueAt)}</div><div class="actions"><button class="mini danger" onclick="deleteRecord('tasks','${t.id}','tarefa','${c.id}')">Excluir</button></div></div>`).join(''):'<div class="empty">Nenhuma pendência.</div>'}
    <h4>Histórico</h4><div class="timeline">${hist.length?hist.map(h=>`<div class="timeline-item"><b>${esc(h.t)} · ${fmtDateTime(h.d)}</b><div class="muted">${esc(h.x||'')}</div><div class="actions"><button class="mini danger" onclick="deleteRecord('${h.store}','${h.id}','${h.label}','${c.id}')">Excluir registro</button></div></div>`).join(''):'<div class="muted">Sem histórico.</div>'}</div>`;
  if(!$('#clientDetailDialog').open) openDlg('clientDetailDialog');
}
async function prefillAction(type,clientId){
  closeDlg('clientDetailDialog'); await openAction(type); $('#clientSelect').value=clientId;
}
async function openAction(type){
  $('#entryForm').reset(); $('#entryType').value=type; await fillClientSelect(); $('#nextWhen').value=nowLocal();
  const titles={lead:'Novo lead',contact:'Registrar contato',visit:'Agendar visita',proposal:'Registrar proposta',task:'Criar retorno',note:'Nota rápida'};
  $('#entryTitle').textContent=titles[type]; let h='';
  if(type==='lead'){closeDlg('entryDialog'); await openClientForm(); return;}
  if(type==='contact') h=`<div class="two-col"><div><label>Canal</label><select id="f1"><option>WhatsApp</option><option>Ligação</option><option>Presencial</option><option>E-mail</option></select></div><div><label>Resultado</label><select id="f2"><option>Falou</option><option>Não respondeu</option><option>Pediu retorno</option><option>Sem interesse</option></select></div></div>`;
  if(type==='visit') h=`<label>Imóvel</label><input id="f1" placeholder="Nome, código ou referência"><label>Endereço</label><input id="f2" placeholder="Endereço para abrir no Maps"><label>Data e hora da visita</label><input id="f3" type="datetime-local" value="${nowLocal()}">`;
  if(type==='proposal') h=`<div class="two-col"><div><label>Imóvel</label><input id="f1"></div><div><label>Valor</label><input id="f2" class="currency-input" inputmode="numeric" placeholder="R$ 0,00"></div></div>`;
  if(type==='task') h=`<label>O que precisa ser feito?</label><input id="f1" placeholder="Ex.: retornar proposta">`;
  $('#dynamicFields').innerHTML=h; bindCurrencyInputs($('#dynamicFields')); openDlg('entryDialog');
}
async function saveEntry(e){
  e.preventDefault(); const type=$('#entryType').value, clientId=$('#clientSelect').value, notes=$('#notes').value.trim(), next=$('#nextAction').value.trim(), due=$('#nextWhen').value;
  const f=id=>document.getElementById(id)?.value?.trim()||'';
  if(type==='visit'){
    const v=stamp({id:uid(),clientId,property:f('f1'),address:f('f2'),when:f('f3')||due,status:'Agendada',notes});
    await putOne('visits',v);
    await putOne('interactions',stamp({id:uid(),clientId,type:'Visita agendada',notes:notes||v.property}));
  }else if(type==='proposal'){
    await putOne('proposals',stamp({id:uid(),clientId,property:f('f1'),value:f('f2'),notes,status:'Aberta'}));
    await putOne('interactions',stamp({id:uid(),clientId,type:'Proposta',notes:`${f('f2')} ${notes}`.trim()}));
  }else if(type==='task'){
    await putOne('tasks',stamp({id:uid(),clientId,title:f('f1')||next||notes||'Retorno',dueAt:due,done:false}));
  }else{
    await putOne('interactions',stamp({id:uid(),clientId,type:type==='note'?'Nota rápida':'Contato',channel:f('f1'),result:f('f2'),notes}));
  }
  if(next && type!=='task') await putOne('tasks',stamp({id:uid(),clientId,title:next,dueAt:due,done:false}));
  closeDlg('entryDialog'); await render();
}
async function openFeedback(id){
  $('#visitFeedbackForm').reset(); $('#feedbackVisitId').value=id; $('#feedbackWhen').value=nowLocal(); openDlg('visitFeedbackDialog');
}
async function saveFeedback(e){
  e.preventDefault(); const id=$('#feedbackVisitId').value, v=await getOne('visits',id); if(!v)return;
  const interest=document.querySelector('input[name="interest"]:checked')?.value||'';
  const next=$('#feedbackNext').value.trim(), when=$('#feedbackWhen').value;
  const updated=stamp({...v,status:'Realizada',feedbackInterest:interest,feedbackPositive:$('#feedbackPositive').value.trim(),
    feedbackObjections:$('#feedbackObjections').value.trim(),feedbackProposal:$('#feedbackProposal').value,
    feedbackValue:$('#feedbackValue').value.trim()});
  await putOne('visits',updated);
  await putOne('interactions',stamp({id:uid(),clientId:v.clientId,type:'Pós-visita',notes:[
    interest&&`Interesse: ${interest}`,$('#feedbackPositive').value.trim()&&`Gostou: ${$('#feedbackPositive').value.trim()}`,
    $('#feedbackObjections').value.trim()&&`Objeções: ${$('#feedbackObjections').value.trim()}`,
    `Proposta: ${$('#feedbackProposal').value}`,$('#feedbackValue').value.trim()
  ].filter(Boolean).join(' | ')}));
  if(next) await putOne('tasks',stamp({id:uid(),clientId:v.clientId,title:next,dueAt:when,done:false}));
  const c=await getOne('clients',v.clientId); if(c && ['Novo','Qualificando','Imóveis enviados'].includes(c.stage)) await putOne('clients',stamp({...c,stage:'Visita'}));
  closeDlg('visitFeedbackDialog'); await render();
}
async function exportJson(){
  const data=await exportAllData(), blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`corretor-pocket-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);
}
function csvCell(value){return `"${String(value??'').replace(/"/g,'""')}"`}
async function exportClientsCsv(){
  const cs=(await clients()).sort((a,b)=>a.name.localeCompare(b.name));
  const [ints,visits,proposals,tasks]=(await Promise.all(['interactions','visits','proposals','tasks'].map(getAll))).map(rows=>rows.filter(x=>!x.deleted));
  const headers=['Nome','WhatsApp','Status','Origem','Perfil procurado','Faixa de valor','Regiões','Preferências','Objeções','Último contato','Última observação','Visitas','Propostas','Pendências abertas','Criado em','Atualizado em'];
  const rows=cs.map(c=>{
    const clientInts=ints.filter(x=>x.clientId===c.id).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
    const last=clientInts[0];
    return [c.name,c.phone,c.stage,c.source,c.profile,c.budget,c.regions,c.preferences,c.objections,
      last?fmtFullDate(last.createdAt):'',last?.notes||'',visits.filter(x=>x.clientId===c.id).length,
      proposals.filter(x=>x.clientId===c.id).length,tasks.filter(x=>x.clientId===c.id&&!x.done).length,
      fmtFullDate(c.createdAt),fmtFullDate(c.updatedAt)];
  });
  const csv='\uFEFF'+[headers,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=`corretor-pocket-clientes-${new Date().toISOString().slice(0,10)}.csv`;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),500);
}
function reportValue(value){return esc(String(value??'').trim()||'—')}
function reportItems(title,items,render){
  return `<section><h2>${title}</h2>${items.length?items.map(render).join(''):'<p class="empty">Nenhum registro.</p>'}</section>`;
}
async function generateClientPDF(id){
  const reportWindow=window.open('','_blank');
  if(!reportWindow){alert('Permita a abertura de pop-ups para gerar a ficha em PDF.');return;}
  reportWindow.document.write('<p style="font-family:sans-serif;padding:24px">Preparando ficha...</p>');
  const c=await getOne('clients',id);
  if(!c){reportWindow.close();return;}
  const [allInts,allVisits,allProposals,allTasks]=await Promise.all(['interactions','visits','proposals','tasks'].map(getAll));
  const ints=allInts.filter(x=>x.clientId===id&&!x.deleted).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  const visits=allVisits.filter(x=>x.clientId===id&&!x.deleted).sort((a,b)=>new Date(b.when)-new Date(a.when));
  const proposals=allProposals.filter(x=>x.clientId===id&&!x.deleted).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  const tasks=allTasks.filter(x=>x.clientId===id&&!x.deleted).sort((a,b)=>new Date(b.dueAt||b.createdAt)-new Date(a.dueAt||a.createdAt));
  const generatedAt=new Date().toLocaleString('pt-BR');
  const title=`Ficha de ${String(c.name||'cliente').replace(/[^a-zA-ZÀ-ÿ0-9 -]/g,'').trim()}`;
  const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${reportValue(title)}</title><style>
    @page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;color:#211925;font:12px Arial,sans-serif;line-height:1.45}header{border-bottom:3px solid #370056;padding-bottom:12px;margin-bottom:16px}h1{margin:0;color:#370056;font:700 25px Georgia,serif}header p{margin:4px 0 0;color:#6f6872}.status{display:inline-block;margin-top:8px;padding:5px 9px;border-radius:999px;background:#f1ecf5;color:#370056;font-weight:700}.grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}.field{border:1px solid #e7dfe9;border-radius:8px;padding:9px;break-inside:avoid}.field b{display:block;color:#6f6872;font-size:10px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:3px}section{margin:18px 0;break-inside:auto}h2{font:700 16px Georgia,serif;color:#370056;border-bottom:1px solid #e7dfe9;padding-bottom:5px;margin:0 0 9px}.entry{border-left:3px solid #c4a24c;padding:7px 10px;margin:0 0 8px;break-inside:avoid}.entry b{color:#370056}.entry p{margin:3px 0}.muted,.empty{color:#6f6872}.signature{margin-top:24px;padding-top:12px;border-top:1px solid #e7dfe9;text-align:center;color:#6f6872}.signature strong{display:block;color:#370056;font:700 14px Georgia,serif}@media print{.no-print{display:none}}@media(max-width:600px){.grid{grid-template-columns:1fr}}
  </style></head><body><header><h1>Corretor Pocket</h1><p>Ficha completa do cliente</p><span class="status">${reportValue(c.stage||'Novo')}</span></header>
  <div class="grid"><div class="field"><b>Cliente</b>${reportValue(c.name)}</div><div class="field"><b>WhatsApp</b>${reportValue(c.phone)}</div><div class="field"><b>Origem</b>${reportValue(c.source)}</div><div class="field"><b>Faixa de valor</b>${reportValue(c.budget)}</div><div class="field"><b>Perfil procurado</b>${reportValue(c.profile)}</div><div class="field"><b>Regiões</b>${reportValue(c.regions)}</div><div class="field"><b>Preferências</b>${reportValue(c.preferences)}</div><div class="field"><b>Objeções / não aceita</b>${reportValue(c.objections)}</div></div>
  ${reportItems('Histórico de contatos',ints,x=>`<div class="entry"><b>${reportValue(x.type||'Contato')} - ${fmtFullDate(x.createdAt)}</b><p>${reportValue([x.channel,x.result].filter(Boolean).join(' / '))}</p><p>${reportValue(x.notes)}</p></div>`)}
  ${reportItems('Visitas',visits,x=>`<div class="entry"><b>${fmtFullDate(x.when)} - ${reportValue(x.status||'Agendada')}</b><p><strong>Imóvel:</strong> ${reportValue(x.property)}</p><p><strong>Endereço:</strong> ${reportValue(x.address)}</p><p><strong>Interesse:</strong> ${reportValue(x.feedbackInterest)} | <strong>Valor mencionado:</strong> ${reportValue(x.feedbackValue)}</p><p><strong>Pontos positivos:</strong> ${reportValue(x.feedbackPositive)}</p><p><strong>Objeções:</strong> ${reportValue(x.feedbackObjections)}</p></div>`)}
  ${reportItems('Propostas',proposals,x=>`<div class="entry"><b>${fmtFullDate(x.createdAt)} - ${reportValue(x.status||'Aberta')}</b><p><strong>Imóvel:</strong> ${reportValue(x.property)} | <strong>Valor:</strong> ${reportValue(x.value)}</p><p>${reportValue(x.notes)}</p></div>`)}
  ${reportItems('Pendências e próximas ações',tasks,x=>`<div class="entry"><b>${reportValue(x.done?'Concluída':'Pendente')} - ${reportValue(x.title)}</b><p>Prazo: ${fmtFullDate(x.dueAt)}</p></div>`)}
  <div class="signature"><span>Gerado em ${generatedAt}</span><strong>Criação de André Barros Costa</strong></div></body></html>`;
  reportWindow.document.open();reportWindow.document.write(html);reportWindow.document.close();reportWindow.focus();
  setTimeout(()=>reportWindow.print(),500);
}
async function importJson(file){
  const text=await file.text(), data=JSON.parse(text); await importAllData(data); await render(); alert('Backup restaurado.');
}
async function cloudLogin(){
  const msg=$('#cloudMessage'); msg.style.display='block'; msg.textContent='Conectando...';
  try{
    await Cloud.login($('#cloudUrl').value.trim(),$('#cloudKey').value.trim(),$('#cloudEmail').value.trim(),$('#cloudPassword').value);
    msg.textContent='Login realizado. Sincronizando...'; await Cloud.sync(); msg.textContent='Sincronização concluída.'; await render();
  }catch(e){msg.textContent=e.message}
}
async function syncNow(){
  const msg=$('#cloudMessage'); msg.style.display='block'; msg.textContent='Sincronizando...';
  try{await Cloud.sync();msg.textContent='Sincronização concluída.';await render()}catch(e){msg.textContent=e.message}
}
async function loadSettings(){
  $('#cloudUrl').value=await getSetting('cloudUrl',''); $('#cloudKey').value=await getSetting('cloudKey',''); $('#cloudEmail').value=await getSetting('cloudEmail','');
}
document.addEventListener('DOMContentLoaded',async()=>{
  await openDB();
  bindCurrencyInputs();
  bindPhoneInputs();
  $('#dateLabel').textContent=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'});
  $$('.tab').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  $$('[data-action]').forEach(b=>b.addEventListener('click',()=>openAction(b.dataset.action)));
  $$('[data-close]').forEach(b=>b.addEventListener('click',()=>closeDlg(b.dataset.close)));
  $$('[data-taskfilter]').forEach(b=>b.addEventListener('click',()=>{taskFilter=b.dataset.taskfilter;$$('[data-taskfilter]').forEach(x=>x.classList.toggle('active',x===b));renderTasks()}));
  $('#entryForm').addEventListener('submit',saveEntry); $('#clientForm').addEventListener('submit',saveClient); $('#visitFeedbackForm').addEventListener('submit',saveFeedback);
  $('#newClientInline').addEventListener('click',()=>{closeDlg('entryDialog');openClientForm()});
  $('#clientSearch').addEventListener('input',renderClients);
  $('#settingsBtn').addEventListener('click',async()=>{await loadSettings();openDlg('settingsDialog')});
  $('#exportJsonBtn').addEventListener('click',exportJson);
  $('#exportCsvBtn').addEventListener('click',exportClientsCsv);
  $('#manageArchivedBtn').addEventListener('click',openArchivedClients);
  $('#importJsonInput').addEventListener('change',e=>e.target.files[0]&&importJson(e.target.files[0]));
  $('#cloudLoginBtn').addEventListener('click',cloudLogin); $('#syncNowBtn').addEventListener('click',syncNow);
  await fillClientSelect(); await render();
  if('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js?v=2.5');
  window.addEventListener('online',async()=>{if(await Cloud.enabled()) try{await Cloud.sync();await render()}catch{}});
});
