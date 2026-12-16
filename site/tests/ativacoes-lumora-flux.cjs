/* Testes de regressão de integração (Node.js, DOM simulado). */
// Automated behavioral harness: executes actual browser script in a Node VM
// with a minimal DOM/storage mock. It does not validate real DOM, visual layout,
// browser security or file:// localStorage compatibility.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/pages/ativacoes/lumora-flux/index.html'),'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const results=[];const mark=s=>{results.push(s);console.log('PASS',s)};
function makeEnv(persistentStorage=new Map(),fail=false,hash=''){
 const els=new Map(),listeners={},body={querySelector:()=>element('header'),appendChild(){}},checked=[],download=[],opened=[],blobs=[];let focused='',prints=0;
 function element(k){if(!els.has(k))els.set(k,{innerHTML:'',textContent:'',disabled:false,hidden:false,inert:false,value:'',checked:false,id:k.replace('#',''),dataset:{},classList:{toggle(){}},focus(){focused=k},remove(){},click(){if(k==='a')download.push(this.href)}});return els.get(k)}
 const doc={querySelector:element,querySelectorAll:s=>s==='[data-transfer]:checked'?checked:checked,activeElement:element('#title'),body,addEventListener:(n,fn)=>listeners[n]=fn,createElement:element};
 const storage={getItem(k){if(fail)throw Error('failed');return persistentStorage.get(k)||null},setItem(k,v){if(fail)throw Error('failed');persistentStorage.set(k,v)},removeItem(k){if(fail)throw Error('failed');persistentStorage.delete(k)}};
 const ctx=vm.createContext({document:doc,location:{hash},window:{scrollTo(){},print(){prints++},open(...args){opened.push(args)}},localStorage:storage,console,crypto:require('node:crypto').webcrypto,structuredClone,Date,Math,URL:{createObjectURL(b){blobs.push(b);return 'blob:test-'+blobs.length},revokeObjectURL(){}},Blob,setTimeout:()=>0,JSON,globalThis:null});
 // Ensure globalThis points to VM global (not a fake object).
 vm.runInContext('globalThis = this',ctx);vm.runInContext(src,ctx);
 const run=code=>vm.runInContext(code,ctx);
 function click(act,values={}){listeners.click({target:{closest:()=>({disabled:false,dataset:{act,...values}})}})}
 function input(scope,key,value){const el={dataset:{scope,field:key},value};listeners.input({target:el})}
 function select(...values){checked.length=0;checked.push(...values.map(transfer=>({dataset:{transfer},checked:true})));listeners.input({target:{dataset:{transfer:'reference'}}})}
 function stored(){return JSON.parse(persistentStorage.get('lichtara.ativacoes.lumora-flux.v2')||'{"records":[]}').records}
 function get(code){const result=run(code);return result===undefined?undefined:JSON.parse(JSON.stringify(result))}
 return {run,get,click,input,select,stored,element,html:()=>element('#app').innerHTML,storage:persistentStorage,opened,download,blobs,prints:()=>prints,focused:()=>focused}
}
function checkScreen(e,step){assert.equal(e.get('page'),step);assert.ok(e.html().includes('id="title"'));assert.equal(e.focused(),'#title')}
function lumora(e,initial,revision,skip=false){e.click('lumora');checkScreen(e,'l0');e.input('lumora','initial',initial);e.click(skip?'l-skip':'l-register');for(let i=0;i<3;i++){checkScreen(e,'lcontext');assert.ok(e.html().includes('Círculo dourado'));e.click('l-ctx-next')}checkScreen(e,'lreview');e.input('lumora','revision',revision);e.click(skip?'l-finish-skip':'l-finish-register');e.click('handoff');checkScreen(e,'handoff')}
function essentials(e,{local=true,save=true}={}){e.click('ae-context');checkScreen(e,'ae1');e.click('choose-context',{value:'unspecified'});checkScreen(e,'ae2');assert.equal(e.get('draft.intention'),'');e.click('ae-move');assert.equal(e.get('page'),'ae2');assert.equal(e.focused(),'#f-intention');e.input('draft','intention','Investigar um contexto');e.click('ae-move');checkScreen(e,'ae3');e.click('ae-plan');assert.equal(e.get('page'),'ae3');assert.equal(e.focused(),'#f-nextStep');e.input('draft','nextStep','Observar um exemplo');e.click('ae-plan');checkScreen(e,'ae4');e.click('plan-skip');if(save){e.click(local?'save-local':'save-session');checkScreen(e,'ae5')}}
let e=makeEnv();checkScreen(e,'home');
lumora(e,'<img src=x onerror=alert(1)> primeira','Reflexão escolhida');
assert.ok(e.html().includes('&lt;img src=x onerror=alert(1)&gt;'));assert.ok(!e.html().includes('<img src=x onerror=alert(1)>'));assert.ok(e.html().includes('data-act="accept" disabled'));assert.ok(!e.html().includes('checked'));
e.select('revision','reference');e.click('accept');checkScreen(e,'ae0');assert.equal(e.get('draft.origin.initial'),undefined);assert.equal(e.get('draft.origin.revision'),'Reflexão escolhida');assert.equal(e.get('draft.origin.reference.experienceId'),'lumora-001-05');assert.equal(e.stored().length,0);essentials(e);
assert.equal(e.stored()[0].origin.revision,'Reflexão escolhida');assert.equal(e.stored()[0].origin.initial,undefined);assert.equal(e.stored()[0].intention,'Investigar um contexto');
mark('Transferência seletiva, sem seleção padrão; texto escapado; intenção não preenchida e nada persistido antes de salvar');
for(const status of ['in_progress','paused','completed','discarded','planned']){e.element('#status-select').value=status;e.click('update-status');assert.equal(e.stored()[0].status,status)}
mark('Cinco estados definidos voluntariamente pelo usuário, com histórico');
e.click('review');checkScreen(e,'ae6');e.input('review','observedResult','Resultado inconclusivo');e.input('review','learning','Ainda não sei');e.click('save-review');checkScreen(e,'ae7');e.click('track');e.click('review');e.input('review','observedResult','Resultado posterior');e.click('save-review');assert.equal(e.stored()[0].reviews.length,2);assert.equal(e.stored()[0].reviews[0].observedResult,'Resultado inconclusivo');
mark('Duas revisitas preservadas; resultado inconclusivo aceito; síntese e continuidade');
e.click('close-cycle');checkScreen(e,'closed');assert.ok(e.stored()[0].closedAt);const mem=e.storage;e=makeEnv(mem);e.click('list');e.click('resume',{id:e.stored()[0].id});checkScreen(e,'ae5');assert.ok(e.html().includes('Ciclo encerrado'));assert.equal(e.get('active.reviews.length'),2);
mark('Recuperação após nova instância com armazenamento simulado');
e.click('reopen-cycle');assert.equal(e.stored()[0].closedAt,null);assert.equal(e.stored()[0].status,'planned');assert.ok(e.stored()[0].history.some(x=>x.type==='cycle.reopened'));mark('Reabertura explícita de ciclo preserva o estado da ação');
e.click('edit-action');e.click('choose-context',{value:'project'});e.input('draft','intention','Outra intenção');e.click('ae-move');e.input('draft','nextStep','Ação ajustada');e.click('ae-plan');
e.input('draft','resources','Papel');e.click('plan-next');e.input('draft','requirements','Uma decisão');e.click('plan-next');e.input('draft','plannedDate','2027-01-01');e.click('plan-next');e.input('draft','reviewDate','2027-01-08');e.click('plan-next');e.click('save-local');assert.equal(e.stored()[0].initialIntention,'Investigar um contexto');assert.equal(e.stored()[0].intention,'Outra intenção');assert.equal(e.stored()[0].resources,'Papel');assert.equal(e.stored()[0].requirements,'Uma decisão');assert.equal(e.stored()[0].plannedDate,'2027-01-01');assert.equal(e.stored()[0].reviewDate,'2027-01-08');assert.equal(e.stored()[0].reviews.length,2);
mark('Reformulação preserva formulação inicial e revisitas; todos os campos do plano funcionam');
e.click('remove-origin');e.element('#cancel-dialog').onclick();assert.ok(e.stored()[0].origin);e.click('remove-origin');e.element('#confirm-dialog').onclick();assert.equal(e.stored()[0].origin,null);assert.equal(e.stored()[0].reviews.length,2);
mark('Remoção individual de origem, cancelamento e confirmação, sem alterar outros dados');
e.click('explore-again');checkScreen(e,'l0');assert.equal(e.get('lumora.initial'),'');e.click('l-exit');checkScreen(e,'ae5');
mark('Flux → Lumora → Flux sem copiar automaticamente o movimento');
e.click('summary');e.click('acervo');assert.deepEqual(e.opened[0],['https://acervo.lichtara.com/','_blank','noopener,noreferrer']);mark('Acervo abre apenas URL pública e sem referrer');
e.click('track');e.click('record');checkScreen(e,'record');e.click('export-one');e.click('record-back');assert.equal(e.download.length,1);assert.ok(e.download[0].startsWith('blob:'));
mark('Exportador gera Blob JSON e solicita download');
e.click('delete-one');e.element('#cancel-dialog').onclick();assert.equal(e.stored().length,1);e.click('delete-one');e.element('#confirm-dialog').onclick();assert.equal(e.stored().length,0);checkScreen(e,'list');
mark('Exclusão individual com cancelamento e confirmação');
e.click('home');lumora(e,'Rascunho privado','Rascunho revisto',true);assert.ok(!e.html().includes('Rascunho privado'));assert.ok(!e.html().includes('Rascunho revisto'));assert.ok(!e.html().includes('data-transfer="initial"'));e.click('decline');assert.equal(e.get('draft.origin'),null);essentials(e,{local:false});assert.equal(e.stored().length,0);
mark('Rascunhos omitidos não aparecem na transferência; recusa total e ação só na aba');
e=makeEnv(e.storage);e.click('list');assert.ok(e.html().includes('Nenhum movimento guardado'));e.click('direct');essentials(e,{save:false});e.click('plan-draft');e.element('#confirm-dialog').onclick();assert.equal(e.stored()[0].isDraft,true);e=makeEnv(e.storage);e.click('list');e.click('resume',{id:e.stored()[0].id});checkScreen(e,'ae2');assert.equal(e.get('draft.intention'),'Investigar um contexto');e.click('ae-move');e.click('ae-plan');e.click('plan-skip');e.click('save-local');assert.equal(e.stored()[0].origin,null);assert.equal(e.stored()[0].isDraft,false);
mark('Entrada direta, rascunho persistido e retomado sem ativação');
e.click('privacy');e.click('delete-all');e.element('#confirm-dialog').onclick();assert.equal(e.stored().length,0);assert.equal(e.get('records.length'),0);assert.equal(e.get('lumora'),null);mark('Exclusão total remove memória e chave local do protótipo');
e=makeEnv(new Map(),true);e.click('direct');essentials(e);assert.equal(e.get('active.persistent'),false);assert.ok(e.html().includes('Não foi possível gravar'));mark('Falha simulada de armazenamento é comunicada e ação permanece na aba');
e=makeEnv();e.click('direct');e.click('ae-context');e.click('choose-context',{value:'work'});e.input('draft','intention','Intenção que pode ficar inacabada');e.click('leave-draft');e.element('#cancel-dialog').onclick();checkScreen(e,'ae2');e.click('leave-draft');e.element('#confirm-dialog').onclick();checkScreen(e,'home');assert.equal(e.get('draft'),null);mark('Desistência sem criar ação, confirmação preserva liberdade de voltar');

(async()=>{
 let e=makeEnv();e.click('direct');essentials(e);
 assert.ok(e.html().indexOf('Ver registro e exportar')<e.html().indexOf('Alterar estado voluntariamente'));
 assert.deepEqual(e.get('active.reminders'),{start:false,review:false});
 e.click('record');checkScreen(e,'record');assert.ok(e.html().includes('Registro de movimento'));assert.ok(e.html().includes('Investigar um contexto'));assert.ok(e.html().includes('Ainda não há revisitas registradas'));
 e.click('print-record');assert.equal(e.prints(),1);
 e.click('export-one');const exported=JSON.parse(await e.blobs.at(-1).text());assert.equal(exported.schemaVersion,2);assert.equal(exported.records.length,1);assert.equal(exported.records[0].intention,'Investigar um contexto');
 e.click('record-back');checkScreen(e,'ae5');mark('Registro visível antes do encerramento, acionamento de impressão e JSON v2 íntegro');
 // Schedule without opt-in, and enable optional reminders via explicit controls.
 e.click('schedule');checkScreen(e,'schedule');
 assert.ok(!e.html().includes('id="reminder-review" checked'));
 const today=e.get('localDay()'),yesterday='2000-01-01',future='2099-12-31';
 e.element('#f-plannedDate').value=yesterday;e.element('#f-reviewDate').value=today;e.element('#reminder-start').checked=false;e.element('#reminder-review').checked=false;e.click('save-schedule');
 assert.equal(e.get('reminderCount()'),0);assert.equal(e.get('reviewState(active)'),'today');
 e.element('#reminder-start').checked=true;e.element('#reminder-review').checked=true;e.click('save-schedule');assert.equal(e.get('reminderCount()'),2);assert.equal(e.stored()[0].reviewDate,today);
 e.click('schedule-back');e.click('list');assert.ok(e.html().includes('Lembretes que você escolheu'));assert.ok(e.html().includes('Para revisitar (1)'));assert.ok(e.html().includes('Revisita hoje'));
 e.click('filter',{value:'closed'});assert.ok(e.html().includes('Nenhum movimento nesta seleção.'));
 e.click('filter',{value:'due'});assert.ok(e.html().includes('Investigar um contexto'));mark('Acompanhamento com filtros e lembretes só após consentimento');
 // Pausing silences reminders; resuming does not change chosen date.
 e.click('resume',{id:exported.records[0].id});e.element('#status-select').value='paused';e.click('update-status');assert.equal(e.get('reminderCount()'),0);assert.equal(e.get('reviewState(active)'),'paused');e.element('#status-select').value='in_progress';e.click('update-status');assert.equal(e.get('reminderCount()'),1);assert.equal(e.get('active.reviewDate'),today);mark('Pausa suspende os lembretes e início em andamento não cobra nova ação');
 e.click('list');e.click('review-from-list',{id:exported.records[0].id});checkScreen(e,'ae6');e.input('review','observedResult','Não consegui, quero observar mais.');e.click('save-review');assert.equal(e.get('reviewState(active)'),'reviewed');assert.equal(e.get('reminderCount()'),0);
 e.click('record');assert.ok(e.html().includes('Não consegui, quero observar mais.'));e.click('record-back');e.click('schedule');
 e.element('#f-plannedDate').value=yesterday;e.element('#f-reviewDate').value=future;e.element('#reminder-start').checked=true;e.element('#reminder-review').checked=true;e.click('save-schedule');
 assert.equal(e.get('reviewState(active)'),'upcoming');assert.equal(e.stored()[0].reviews.length,1);assert.ok(e.stored()[0].history.some(h=>h.type==='schedule.changed'));
 mark('Registro de revisita satisfaz aviso da data e reagendamento mantém histórico');
 // calendar: neutral nonpersonal text, explicit selections and correct event date/time.
 e.click('calendar');checkScreen(e,'calendar');assert.ok(!e.html().includes('id="cal-review" checked'));
 e.element('#cal-start').checked=false;e.element('#cal-review').checked=false;e.element('#cal-time').value='08:30';const count=e.blobs.length;e.click('download-calendar');assert.equal(e.blobs.length,count);e.element('#cal-review').checked=true;e.click('download-calendar');
 const ics=await e.blobs.at(-1).text();assert.ok(ics.includes('BEGIN:VCALENDAR\r\n'));assert.ok(ics.includes('DTSTART:20991231T083000'));assert.ok(ics.includes('BEGIN:VALARM\r\nACTION:DISPLAY'));assert.ok(!ics.includes('Investigar um contexto'));assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,1);assert.ok(ics.split('\r\n').every(s=>s.length<=75));mark('Calendário opcional exporta somente data escolhida, alarme e título neutro');
 e.click('calendar-back');e.click('schedule-back');checkScreen(e,'ae7');e.click('close-cycle');checkScreen(e,'closed');assert.ok(e.html().includes('Ver registro e exportar'));e.click('record');assert.ok(e.html().includes('Ciclo encerrado em'));assert.ok(e.html().includes('Não consegui, quero observar mais.'));e.click('record-back');assert.equal(e.get('reminderCount()'),0);mark('Registro completo permanece disponível após fechar o ciclo');
 e.click('list');e.click('export-all');const latest=JSON.parse(await e.blobs.at(-1).text());assert.equal(latest.records[0].reviewDate,future);
 // Import previous version JSON, backup v2 separately and confirm no overwrite.
 const older=structuredClone(exported);older.schemaVersion=1;older.records[0].id='legacy-1';older.records[0].reminders={start:true,review:true};older.records[0].intention='<script>privado</script>';older.records[0].nextStep='Um passo antigo';
 const other=makeEnv();other.click('list');other.click('import');other.run('prepareImport('+JSON.stringify(JSON.stringify(older))+')');assert.equal(other.get('importPreview.fresh.length'),1);assert.equal(other.get('records.length'),0);assert.ok(other.html().includes('&lt;script&gt;privado&lt;/script&gt;'));other.click('confirm-import-local');assert.equal(other.stored()[0].id,'legacy-1');assert.deepEqual(other.stored()[0].reminders,{start:false,review:false});assert.equal(other.stored()[0].intention,'<script>privado</script>');
 other.click('import');other.run('prepareImport('+JSON.stringify(JSON.stringify(older))+')');assert.equal(other.get('importPreview.duplicates'),1);assert.equal(other.get('importPreview.fresh.length'),0);other.click('confirm-import-local');assert.equal(other.stored().length,1);
 other.run('prepareImport('+JSON.stringify(JSON.stringify(latest))+')');other.click('confirm-import-session');assert.equal(other.get('records.length'),2);assert.equal(other.stored().length,1);
 mark('Importação compatível v1/v2, prévia, dados escapados, lembretes desativados, duplicatas ignoradas e escolha de armazenamento');
 other.click('import');other.run("prepareImport('{invalid}')");assert.equal(other.get('importPreview'),null);assert.ok(other.html().includes('Importação não realizada'));
 const bad=structuredClone(latest);bad.records[0].intention='X'.repeat(3001);other.run('prepareImport('+JSON.stringify(JSON.stringify(bad))+')');assert.equal(other.get('importPreview'),null);assert.equal(other.get('records.length'),2);
 mark('Importação inválida ou acima do limite não altera registros existentes');
 // Old storage key stays untouched.
 const oldStorage=new Map([['lichtara.lumora-flux.prototype.v1',JSON.stringify({version:1,records:older.records})]]);
 const fresh=makeEnv(oldStorage);assert.equal(fresh.get('records.length'),0);fresh.click('direct');essentials(fresh);assert.ok(oldStorage.has('lichtara.lumora-flux.prototype.v1'));assert.ok(oldStorage.has('lichtara.ativacoes.lumora-flux.v2'));
 mark('Armazenamento separado: v0.1 não é lida, alterada ou apagada automaticamente');
 // Dates: calendar arithmetic and invalid calendar values.
 assert.equal(fresh.get("validDay('2026-02-30')"),false);assert.equal(fresh.get("dayDistance('2027-01-01','2026-12-31')"),1);assert.equal(fresh.get("dayDistance('2026-12-31','2027-01-01')"),-1);
 fresh.click('schedule');fresh.element('#f-plannedDate').value='';fresh.element('#f-reviewDate').value='';fresh.element('#reminder-review').checked=true;fresh.click('save-schedule');assert.ok(fresh.element('#notice').textContent.includes('Informe uma data'));assert.equal(fresh.get('active.reminders.review'),false);
 mark('Datas civis e validação: não ativa aviso sem data válida');
 for(const [hash,step] of [['#lumora','l0'],['#flux','ae0'],['#movimentos','list'],['#private-input','home']])checkScreen(makeEnv(new Map(),false,hash),step);
 mark('Acessos diretos por fragmentos fixos; qualquer outro fragmento neutro');
 const shared=new Map(), tab1=makeEnv(shared),tab2=makeEnv(shared);
 tab1.click('direct');essentials(tab1);const first=shared.get('lichtara.ativacoes.lumora-flux.v2');
 tab2.click('direct');essentials(tab2);assert.equal(shared.get('lichtara.ativacoes.lumora-flux.v2'),first);assert.equal(tab2.get('active.persistent'),false);assert.match(tab2.get('storageWarning'),/outra aba/);
 mark('Aba desatualizada não sobrescreve registros locais existentes');
 const previous=JSON.stringify({version:2,records:[]}), old=new Map([['lichtara.lumora-flux.prototype.v2',previous]]);const installed=makeEnv(old);installed.click('direct');essentials(installed);assert.equal(old.get('lichtara.lumora-flux.prototype.v2'),previous);
 mark('Instalação Ativações preserva namespace da v0.2 independente');
 console.log(results.length+' grupos aprovados');
})().catch(err=>{console.error(err);process.exitCode=1});

;(()=>{
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../src/pages/ativacoes/index.html'),'utf8');
const src=html.match(/<script>([\s\S]*)<\/script>/)[1];
const nodes=new Map();
function node(name){if(!nodes.has(name))nodes.set(name,{innerHTML:'',textContent:'',value:'',disabled:false,focus(){},addEventListener(){},querySelector:node,querySelectorAll(){return []},getContext(){return {beginPath(){},arc(){},fill(){}}}});return nodes.get(name)}
const main=node('main');
const ctx=vm.createContext({document:{querySelector:node},matchMedia:()=>({matches:true}),window:{addEventListener(){}},innerWidth:1440,innerHeight:900,scrollTo(){},setTimeout(){},clearTimeout(){},console,navigator:{}});
vm.runInContext(src,ctx);
const run=s=>vm.runInContext(s,ctx);
const rendered=()=>main.innerHTML;
assert.equal((rendered().match(/class="key"/g)||[]).length,3);
for(const mode of ['lumora','flux','movimentos'])assert.ok(rendered().includes('/ativacoes/lumora-flux/#'+mode));
console.log('PASS Entrada preservada com três chaves e acessos diretos');
for (const [id,expected] of [[0,null],[1,'lumora'],[2,'flux']]){
 run('path='+id+';record="Reflexão privada de teste";render(5)');
 assert.equal(node('article').textContent,'Reflexão privada de teste');
 assert.ok(rendered().includes('Copiar meu registro'));
 if(expected){assert.ok(rendered().includes('href="/ativacoes/lumora-flux/#'+expected+'" target="_blank" rel="noopener noreferrer"'));assert.ok(!rendered().includes('Reflexão privada de teste'));}else assert.ok(!rendered().includes('integration-path'));
}
console.log('PASS Observar preservado; Compreender e Experimentar abrem nova aba sem encaminhar registro');
run('render(3)');assert.ok(rendered().includes('Continuar sem registrar'));
run('render(4)');for(const s of ['Observar','Compreender','Experimentar'])assert.ok(rendered().includes(s));
console.log('PASS Registro opcional e os três caminhos continuam disponíveis');
assert.match(html,/connect-src 'none'/);assert.match(html,/name="robots" content="noindex,nofollow"/);
console.log('PASS Política sem conexões e noindex');

})();
