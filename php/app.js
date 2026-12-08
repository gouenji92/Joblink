const cvFields={name:'Họ và tên',contact:'Email hoặc số điện thoại',target:'Vị trí mong muốn',education:'Học vấn',experience:'Kinh nghiệm, thực tập hoặc đồ án',skills:'Kỹ năng'};
function evaluation(answers){
 const areas=['Chuyên môn và kỹ năng','Kinh nghiệm thực tế','Phương pháp và chất lượng','Khả năng nhận việc'];
 const checks=['Đối chiếu kỹ năng với yêu cầu của vị trí.','Trao đổi về vai trò cá nhân và sản phẩm đã bàn giao.','Đề nghị một ví dụ về cách kiểm tra chất lượng.','Xác nhận lịch làm việc và ngày có thể bắt đầu.'];
 return areas.map((area,i)=>area+'\nỨng viên trình bày: '+answers[i]+'\nNội dung doanh nghiệp cần làm rõ: '+checks[i]).join('\n\n');
}
function dossierPanel(){
 return `<section class="card"><h3>Phiếu nhận xét phỏng vấn</h3><details><summary>Xem nội dung phiếu</summary><blockquote>${esc(evaluation(data.profile))}</blockquote></details><button data-report>Tải phiếu nhận xét</button></section><form data-form="cv"><h3>CV và tài liệu gửi doanh nghiệp</h3>${Object.entries(cvFields).map(([k,label])=>`<label>${label}<textarea name="${k}" required maxlength="1500">${esc(data.cv?.[k]||'')}</textarea></label>`).join('')}<label>Tài liệu cá nhân (PDF, JPG, PNG · tổng tối đa 1 MB)<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" id="dossier-files"></label><p class="meta">${data.attachments.length?'Đang lưu: '+esc(data.attachments.join(', '))+'. Chọn tệp mới để thay bộ tài liệu.':'Có thể đính kèm bằng cấp, chứng chỉ hoặc sản phẩm mẫu.'}</p><button class="primary">Lưu bộ hồ sơ</button> ${data.cv?'<button type="button" data-download="">Tải bộ hồ sơ ZIP</button>':''}</form>`;
}
function downloadFile(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
}
async function saveDossier(form){
 const selected=[...form.querySelector('input[type=file]').files];
 if(selected.length>5||selected.reduce((n,f)=>n+f.size,0)>1048576){notice.textContent='Chọn tối đa 5 tệp với tổng dung lượng 1 MB.';return}
 const cv=Object.fromEntries(Object.keys(cvFields).map(k=>[k,form.elements[k].value.trim()]));
 try{
  const files=selected.length?await Promise.all(selected.map(file=>new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve({name:file.name,bytes:reader.result.split(',')[1]});reader.readAsDataURL(file);
  }))):null;
  await update('dossier',{cv,files},'Đã lưu bộ hồ sơ. Chọn một tin tuyển dụng để gửi cho doanh nghiệp.');
 }catch{notice.textContent='Chưa đọc được tệp. Hãy chọn lại.'}
}
function makeZip(entries){
 const encoder=new TextEncoder(),parts=[],directory=[];let offset=0;
 function header(length,fields){
  const bytes=new Uint8Array(length),view=new DataView(bytes.buffer);
  for(const [position,size,value] of fields)view[size===4?'setUint32':'setUint16'](position,value,true);
  return bytes;
 }
 for(const [path,bytes] of entries){
  const name=encoder.encode('Ho_so_ung_vien/'+path);
  let crc=0xffffffff;
  for(const byte of bytes){crc^=byte;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  crc=(crc^0xffffffff)>>>0;
  const size=bytes.length,local=header(30,[[0,4,0x04034b50],[4,2,20],[6,2,2048],[12,2,33],[14,4,crc],[18,4,size],[22,4,size],[26,2,name.length]]);
  parts.push(local,name,bytes);
  directory.push(header(46,[[0,4,0x02014b50],[4,2,20],[6,2,20],[8,2,2048],[14,2,33],[16,4,crc],[20,4,size],[24,4,size],[28,2,name.length],[42,4,offset]]),name);
  offset+=local.length+name.length+size;
 }
 const length=directory.reduce((n,item)=>n+item.length,0);
 return new Blob([...parts,...directory,header(22,[[0,4,0x06054b50],[8,2,entries.length],[10,2,entries.length],[12,4,length],[16,4,offset]])],{type:'application/zip'});
}
async function downloadDossier(id){
 try{
  const response=await fetch('/api/dossier.php'+(id?'?application='+encodeURIComponent(id):''));
  if(!response.ok)throw Error();
  const bundle=await response.json(),encoder=new TextEncoder();
  const entries=[['CV.txt',encoder.encode('\uFEFF'+Object.entries(cvFields).map(([k,label])=>label+'\n'+bundle.cv[k]).join('\n\n'))],['Phieu_nhan_xet.txt',encoder.encode('\uFEFF'+evaluation(bundle.answers))]];
  bundle.files.forEach((file,i)=>entries.push(['Tai_lieu/'+(i+1)+'-'+file.name.replace(/[^\p{L}\p{N}._ -]/gu,'_'),Uint8Array.from(atob(file.bytes),c=>c.charCodeAt(0))]));
  downloadFile(makeZip(entries),'JobLink_Ho_so_ung_vien.zip');
 }catch{notice.textContent='Chưa tải được bộ hồ sơ.'}
}

function field(k,label,v={},max=100,t='text'){
 return `<label>${label}<input required name="${k}" type="${t}" maxlength="${max}" value="${esc(v[k]||'')}"></label>`
}
function identityBox(v={}){
 const co=v.type==='Công ty';
 return `<fieldset class="identity"><legend>Thông tin người đăng</legend><label>Tư cách đăng tin<select name="type" data-kind>${['Cá nhân','Công ty'].map(t=>'<option '+(t===v.type?'selected':'')+'>'+t+'</option>').join('')}</select></label>${field('person','Họ và tên người liên hệ',v)}${field('phone','Số điện thoại Việt Nam',v,25,'tel')}${field('email','Email',v,150,'email')}${field('address','Địa chỉ liên hệ hoặc trụ sở',v,250)}
 <fieldset data-companyfields ${co?'':'hidden disabled'}>${field('company','Tên công ty theo đăng ký',v,150)}${field('tax','Mã số thuế',v,20)}${field('position','Chức vụ người liên hệ',v)}</fieldset></fieldset>
 <p>Trên tin chỉ hiện tên gọi hoặc tên công ty cùng nội dung bạn đăng. Không ghi thông tin riêng trong mô tả. Quản trị viên có thể xem thông tin liên hệ.</p>
 <label class="cons"><input required type="checkbox" name="confirmed" value="yes"> Tôi xác nhận thông tin chính xác, có quyền đăng tin và đồng ý chia sẻ số điện thoại, email với bên còn lại khi hai bên được kết nối qua việc chọn báo giá.</label>`
}
document.addEventListener('change',e=>{if(e.target.matches('[data-kind]')){const c=e.target.form.querySelector('[data-companyfields]');c.hidden=c.disabled=e.target.value!=='Công ty'}});
function workerForm(){
 const v=data.own.find(x=>x.role==='worker')||{};
 return `<h2>Hồ sơ nhận việc tự do</h2><form data-form="worker">${identityBox(v)}${field('title','Dịch vụ hoặc chuyên môn',v)}${field('place','Khu vực nhận việc hoặc từ xa',v)}${field('skills','Kỹ năng chính',v,600)}${field('experience','Kinh nghiệm và sản phẩm đã làm',v,600)}${field('availability','Thời gian có thể làm việc',v)}<label>Đơn giá mong muốn (đồng)<input required type="number" min="1" max="1000000000000" name="price" value="${v.price||''}"></label><label>Đơn vị<select name="unit">${units.map(u=>'<option '+(v.unit===u?'selected':'')+'>'+u+'</option>').join('')}</select></label><button class="primary">${v.id?'Cập nhật hồ sơ':'Đăng hồ sơ nhận việc'}</button>${v.id?'<button type="button" data-remove-worker>Gỡ hồ sơ</button>':''}</form>`
}
function contactLine(id){
 const c=data.contacts.find(x=>x.id===id);
 return c?.phone?`<p>Liên hệ sau khi chọn · ${esc(c.phone)} · ${esc(c.email)}</p>`:''
}
function bidBox(j){
 if(!j.display)return `<button data-apply="${j.id}">Gửi hồ sơ</button>`;
 const label=JSON.parse(j.display),mine=data.own.some(x=>x.id===j.id),sent=data.deals.find(x=>x.jobId===j.id);
 return `<div class="quote"><p>${esc(label.type)} · ${esc(label.label)} · ${j.bids||0} báo giá</p>${mine?'<button data-view="quotes">Xem báo giá</button>':sent?'<button data-view="quotes">Đã chào giá · '+money(sent.price)+'</button>':j.assigned?'Đã giao việc':!data.own.some(x=>x.role==='worker')?'<button data-view="worker">Tạo hồ sơ để chào giá</button>':`<details><summary>Chào giá</summary><form data-form="bid"><input type="hidden" name="job" value="${j.id}"><label>Giá đề nghị (đồng / ${esc(j.unit)})<input name="price" type="number" min="1" max="1000000000000" required value="${j.price}"></label><label>Thời gian hoàn thành (ngày)<input type="number" name="days" required min="1" max="3650"></label><label>Phương án thực hiện<textarea name="proposal" required maxlength="1000"></textarea></label><button class="primary">Gửi báo giá</button></form></details>`}</div>`
}
function market(){
 const hire=page==='hire',quotes=page==='quotes',own=data.own.filter(x=>x.role==='job'&&(!hire||!data.incoming.some(a=>a.jobId===x.id&&a.stage>0)));
 const menu=`<div class="actions">${[['market','Tìm dự án'],['hire','Thuê người làm'],['worker','Hồ sơ nhận việc'],['quotes','Báo giá & lời mời'],['post','Đăng dự án']].map(([k,t])=>`<button class="${page===k?'primary':''}" data-view="${k}">${t}</button>`).join('')}</div>`;
 if(page==='worker'){screen.innerHTML=menu+workerForm();return}
 if(quotes){
 screen.innerHTML=menu+'<h2>Dự án của tôi</h2>'+(own.map(o=>`<article class="card"><h3>${esc(o.title)}</h3>${data.incoming.filter(a=>a.jobId===o.id).map(a=>`<div class="offerline"><strong>${money(a.price)} / ${esc(a.unit)} · ${esc(a.profile[2])}</strong><p>${esc(a.profile[0])} · ${esc(a.profile[1])}</p><p>${esc(a.profile[3])}</p>${contactLine(a.id)}${a.stage===0&&data.incoming.some(b=>b.jobId===o.id&&b.stage>0)?'Đã chọn báo giá khác':a.stage===0?`<button class="primary" data-incoming="${a.id}" data-stage="0">Chọn người làm</button>`:esc(stages[a.stage])}${[2,3].includes(a.stage)?`<button data-incoming="${a.id}" data-stage="${a.stage}">${buttons[a.stage]}</button>`:''}</div>`).join('')||'Chưa có báo giá.'}</article>`).join('')||'<p>Bạn chưa đăng dự án.</p>')+'<h2>Lời mời nhận việc</h2>'+ (data.invites.map(x=>{const j=data.jobs.find(y=>y.id===x.id)||x;return `<article class="card"><h3>${esc(x.title)}</h3><p>${esc(x.details)} · ${money(x.price)} / ${esc(x.unit)}</p>${bidBox(j)}</article>`}).join('')||'<p>Chưa có lời mời.</p>')+'<h2>Báo giá đã gửi</h2>'+ (data.deals.filter(x=>x.freelance).map(x=>`<article class="card"><b>${esc(x.title)} · ${money(x.price)}</b><p>${x.stage?stages[x.stage]:x.closed?'Đã chọn người khác':'Đang chờ chủ việc chọn'}</p>${contactLine(x.id)}</article>`).join('')||'<p>Chưa gửi báo giá.</p>')+'<button data-view="deals">Theo dõi giao việc</button><p>Giữ tiền và giải ngân đang được mô phỏng.</p>';return}
 screen.innerHTML=menu+`<section class="hero"><h1>${hire?'Tìm người có kỹ năng phù hợp':'Việc làm ngay'}</h1><p>${hire?'Xem hồ sơ, so sánh đơn giá và mời người làm chào giá cho dự án.':'Tìm việc theo chuyên môn, đề xuất mức giá và thời gian hoàn thành.'}</p><button class="primary" data-view="${hire?'post':'worker'}">${hire?'Đăng dự án kèm ngân sách':'Đăng hồ sơ nhận việc'}</button></section>
 <div class="market"><aside><h3>Bộ lọc</h3><label>Từ khóa hoặc kỹ năng<input id="keyword" type="search"></label><label>Khu vực<input id="region"></label><label>Đơn vị giá<select id="period"><option value="">Tất cả</option>${options(units)}</select></label><label>Giá từ (đ)<input type="number" min="0" id="low"></label><label>Đến (đ)<input type="number" min="0" id="high"></label><button data-view="${page}">Xóa bộ lọc</button></aside><section><div class="marketbar"><strong id="count"></strong><select aria-label="Sắp xếp" id="order"><option>Mới nhất</option><option>Giá thấp trước</option><option>Giá cao trước</option></select></div><div id="offers"></div></section></div>`;
 function filter(){
 const el=id=>document.getElementById(id),val=id=>el(id).value.trim().toLowerCase(),order=el('order').selectedIndex;
 const list=(hire?data.workers:data.jobs.filter(x=>x.display&&!x.assigned)).filter(x=>[x.title,x.skills,x.trade,x.desc,x.experience].join(' ').toLowerCase().includes(val('keyword'))&&x.place.toLowerCase().includes(val('region'))&&(!val('period')||x.unit===val('period'))&&x.price>=Number(val('low'))&&(!val('high')||x.price<=Number(val('high'))));
 if(order)list.sort((a,b)=>(a.price-b.price)*(order===1?1:-1));
 el('count').textContent=list.length+(hire?' hồ sơ':' dự án đang mở');
 el('offers').innerHTML=list.map(x=>`<article class="card"><span class="tag">${esc(hire?x.label:x.trade)} · ${esc(x.place)}</span><h3>${esc(x.title)}</h3><strong class="money">${money(x.price)} / ${esc(x.unit)}</strong><p>${esc(hire?[x.skills,x.experience,x.availability].join(' · '):x.desc)}</p>${hire?(own.length?`<form data-form="invite"><input type="hidden" name="worker" value="${x.id}"><label>Chọn dự án<select name="job">${own.map(o=>`<option value="${o.id}">${esc(o.title)}</option>`).join('')}</select></label><button>Mời chào giá</button></form>`:'<button data-view="post">Đăng việc để mời</button>'):bidBox(x)}</article>`).join('')||'<p>Chưa có kết quả phù hợp. Thử đổi bộ lọc hoặc đăng tin mới.</p>'
 }
 screen.querySelectorAll('.market aside input,.market aside select,#order').forEach(x=>x.oninput=filter);filter()
}

const modes=['Từ xa','Kết hợp','Tại chỗ'];
const units=['giờ','ngày','tháng','dự án'];
const questions=['Anh/chị muốn nhận việc trong ngành nào? Liệt kê kỹ năng chính.','Anh/chị có bao nhiêu năm kinh nghiệm? Hãy kể về một dự án và phần việc mình trực tiếp đảm nhiệm.','Anh/chị thường dùng công cụ gì và đánh giá kết quả công việc ra sao?','Anh/chị có thể làm theo dự án hay bán thời gian? Cho biết khu vực, lịch rảnh và thời điểm có thể bắt đầu.'];
const stages=['Chờ xác nhận giao việc','Xác nhận giữ tiền (mô phỏng)','Người nhận việc báo hoàn thành','Bên giao việc đã nghiệm thu','Đã giải ngân (mô phỏng)'];
const buttons=['Chủ việc xác nhận giao việc và nạp tiền mẫu','Người nhận việc báo hoàn thành','Chủ việc xác nhận nghiệm thu','Giải ngân mẫu'];
let data={profile:[],jobs:[],posts:[],deals:[]};
let ready=false, busy=false;
const screen=document.querySelector('#screen'),notice=document.querySelector('#notice');
let expiryTimer, catalog=[], interview=null, recognition;
const educationLevels=['Sơ cấp','Trung học nghề','Trung cấp','Cao đẳng','Đại học','Thạc sĩ','Tiến sĩ'];
const fold=value=>String(value).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
const catalogReady=fetch('/education.json').then(response=>{
 if(!response.ok)throw Error('Chưa tải được danh mục ngành đào tạo.');
 return response.json();
}).then(rows=>{catalog=rows.map(row=>[...row,fold(row[0]+' '+row[1])]);return true}).catch(()=>false);

const referralLink=new URLSearchParams(location.search);
const invitedRole=referralLink.get('role');
const invitedCode=(referralLink.get('ref')||'').slice(0,20);
let page=location.hash==='#viec-lam-ngay'?'market':invitedRole==='candidate'?'profile':invitedRole==='business'?'business':'jobs', pending= '', search='', trade='', mode='', savedOnly=false;
const money=x=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(x);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options=items=>items.map(t=>'<option>'+esc(t)+'</option>').join('');
async function request(action,payload){
 const init=action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,payload})}:{};
 const response=await fetch('/api/state.php',init);
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||'Không kết nối được máy chủ.');
 return result;
}
async function loadState(){
 try{data=await request();ready=true;notice.textContent='';render();scheduleExpiry()}
 catch(error){notice.textContent=error.message;screen.innerHTML='<button data-retry>Thử tải lại</button>'}
}
async function update(action,payload,message,next){
 if(busy)return;
 busy=true;
 screen.querySelectorAll('button').forEach(button=>button.disabled=true);
 try{
  data=await request(action,payload);
  scheduleExpiry();
  if(action==='profile')interview=null;
  if(action==='plan')chosenPlan='';
  if(next)go(next);else render();
  notice.textContent=message;
  if(action==='business'&&chosenPlan)screen.querySelector('#checkout')?.scrollIntoView({block:'start'});
  if(action==='comment')screen.querySelector('[data-post="'+payload.postId+'"]').open=true;
 }catch(error){notice.textContent=error.message}
 finally{busy=false;screen.querySelectorAll('button').forEach(button=>button.disabled=false)}
}
function scheduleExpiry(){
 clearTimeout(expiryTimer);
 const held=data.deposits.find(deposit=>deposit.status==='held');
 if(held)expiryTimer=setTimeout(async()=>{
  if(busy){scheduleExpiry();return}
  try{data=await request();render();scheduleExpiry()}catch(error){notice.textContent=error.message}
 },Math.max(500,held.expires-Date.now()+500));
}
function go(next){if(next==='market'||location.hash==='#viec-lam-ngay')history.replaceState(null,'',location.pathname+location.search+(next==='market'?'#viec-lam-ngay':''));recognition?.abort();window.speechSynthesis?.cancel();page=next;notice.textContent='';render();window.scrollTo(0,0)}
function jobs(){
 const found=data.jobs.filter(j=>(!trade||j.trade===trade)&&(!mode||j.mode===mode)&&(!savedOnly||data.saved.includes(j.id))&&[j.title,j.place,j.desc,j.trade].map(fold).join(' ').includes(fold(search)));
 document.querySelector('#results').innerHTML=found.length?found.map(j=>`<article class="card"><span class="tag">${esc(j.trade)}</span><h3>${esc(j.title)}</h3><div class="meta">${esc(j.place)} · ${esc(j.mode)}</div><p class="money">${money(j.price)} / ${esc(j.unit)}</p><p>${esc(j.desc)}</p><div class="actions">${bidBox(j)}<button data-save="${j.id}" aria-pressed="${data.saved.includes(j.id)}">${data.saved.includes(j.id)?'Đã lưu':'Lưu việc'}</button></div></article>`).join(''):(data.jobs.length?'<p>Chưa có việc phù hợp với bộ lọc.</p>':'<div class="box"><p>Chưa có tin tuyển dụng nào trong hệ thống.</p><button class="primary" data-view="post">Đăng việc đầu tiên</button></div>');
}
function referralForm(){return ""}
function showCatalog(){
 const input=screen.querySelector('[data-catalog-query]');
 if(!input)return;
 const level=screen.querySelector('#education-level')?.value;
 const text=fold(input.value.trim());
 const rows=catalog.filter(row=>(!level||row[2].includes(level))&&row[3].includes(text));
 const results=screen.querySelector('#education-results');
 if(results)results.innerHTML=`<p class="meta">${rows.length.toLocaleString('vi-VN')} kết quả${rows.length>60?' · Hiển thị 60 mục đầu':''}</p><div class="catalog-list">${rows.slice(0,60).map(row=>`<article><strong>${esc(row[1])}</strong><span>${row[0]} · ${esc(row[2].join(', '))}</span></article>`).join('')}</div>`;
 const list=screen.querySelector('#industry-list');
 if(list)list.innerHTML=options(rows.slice(0,35).map(row=>row[0]+' · '+row[1]));
}
function prepareCatalog(){
 const view=page;
 catalogReady.then(ok=>{
  if(page!==view)return;
  if(ok)showCatalog();
  else if(view==='education')screen.querySelector('#education-results').textContent='Chưa tải được danh mục. Anh/chị có thể tải lại trang để thử lại.';
 });
}
function speak(question){
 if(!window.speechSynthesis){notice.textContent='Trình duyệt chưa hỗ trợ đọc câu hỏi. Anh/chị vẫn có thể đọc trên màn hình.';return}
 window.speechSynthesis.cancel();
 const speech=new SpeechSynthesisUtterance(question);
 speech.lang='vi-VN';
 const voice=window.speechSynthesis.getVoices().find(item=>item.lang.toLowerCase().startsWith('vi'));
 if(voice)speech.voice=voice;
 window.speechSynthesis.speak(speech);
}
function listen(){
 const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SpeechRecognition){notice.textContent='Trình duyệt chưa hỗ trợ nhận giọng nói. Anh/chị có thể nhập câu trả lời.';return}
 recognition?.abort();
 window.speechSynthesis?.cancel();
 const input=screen.querySelector('#voice-answer');
 const mic=screen.querySelector('[data-mic]');
 const instance=new SpeechRecognition();
 recognition=instance;
 instance.lang='vi-VN';
 instance.onstart=()=>{mic.disabled=true;notice.textContent='Đang nghe. Anh/chị hãy nói câu trả lời.'};
 instance.onresult=event=>{input.value=(input.value+' '+event.results[0][0].transcript).trim().slice(0,1000);if(interview)interview.draft=input.value;notice.textContent='Anh/chị có thể sửa phần ghi lại trước khi gửi.'};
 instance.onerror=event=>{if(event.error!=='aborted')notice.textContent='Chưa nhận được giọng nói. Kiểm tra quyền micro hoặc nhập câu trả lời.'};
 instance.onend=()=>{mic.disabled=false;if(recognition===instance)recognition=null};
 instance.start();
}
async function nextQuestion(answers,depositId,draft=''){
 busy=true;
 notice.textContent=data.aiEnabled?'AI đang chuẩn bị câu hỏi…':'';
 screen.querySelectorAll('button').forEach(button=>button.disabled=true);
 try{
  const question=data.aiEnabled?(await request('interviewQuestion',{answers,depositId})).question:questions[answers.length];
  interview={answers,depositId,question,draft};
  notice.textContent='';
  if(page==='profile'){render();speak(question)}
 }catch(error){notice.textContent=error.message}
 finally{busy=false;screen.querySelectorAll('button').forEach(button=>button.disabled=false)}
}
let chosenPlan='';
function pricing(){
 const current=data.business?.plan==='Trải nghiệm'?'Miễn phí':data.business?.plan;
 return `<section class="pricing"><h2>Gói tuyển dụng cho doanh nghiệp</h2>
<p><strong>Đăng tin miễn phí, không giới hạn số tin.</strong> Mọi gói đều cho phép nhận CV và quản lý hồ sơ. Từ 99.000 đ/tháng, doanh nghiệp có thể dùng AI để phỏng vấn, so sánh và tổng hợp hồ sơ ứng viên.</p>
<div class="offers">${data.plans.map(plan=>`<article class="card"><h3>${esc(plan.name)}</h3><p class="money">${money(plan.price)} <small>/ tháng</small></p>
<ul><li>${plan.ai} lượt phỏng vấn AI bằng giọng nói${plan.price?' mỗi tháng':' dùng thử'}</li><li>Phiếu đánh giá sau mỗi lượt</li><li>${plan.seats} tài khoản quản lý</li>${plan.price?`<li>${plan.boost} lượt đẩy tin/tháng</li><li>AI so sánh ứng viên</li><li>Xuất bộ hồ sơ ứng viên</li><li>Thống kê ${plan.seats===2?'cơ bản':'đầy đủ'}</li>`:''}</ul>
<button data-choose="${esc(plan.name)}" ${current===plan.name?'disabled':''}>${current===plan.name?'Đang sử dụng':'Chọn gói '+esc(plan.name)}</button></article>`).join('')}</div>
<p>Mỗi lượt phỏng vấn kéo dài 10–15 phút. Doanh nghiệp cần xác minh để nhận lượt AI miễn phí.</p>
<article class="card"><h3>Dịch vụ mua lẻ</h3><p>Chỉ tuyển vài lần trong năm? Chọn từng dịch vụ mà không cần đăng ký gói tháng.</p>
${[['Phỏng vấn AI kèm báo cáo','20.000 đ/lượt'],['10 lượt phỏng vấn AI','159.000 đ'],['Đẩy tin lên đầu','10.000 đ/lần'],['Tin nổi bật trong 7 ngày','49.000 đ'],['Quảng cáo doanh nghiệp trong 30 ngày','199.000 đ']].map(([label,price])=>`<div class="rate"><span>${label}</span><strong>${price}</strong></div>`).join('')}</article>
<p>Bảng giá và quyền lợi dự kiến. Chọn gói để trải nghiệm, không thu tiền hay tự động gia hạn.</p></section>`;
}
function render(){
 if(!ready)return;
 document.querySelectorAll('nav [data-view]').forEach(b=>b.dataset.view===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 if(['market','hire','quotes','worker'].includes(page)){market();return}
 if(page==='jobs'){
 const heroAuthCta=typeof isSignedIn==='function'?(isSignedIn()?'<button type="button" class="jl-hero-btn jl-hero-btn--mint" data-open-account><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Trang cá nhân</button>':'<button type="button" class="jl-hero-btn jl-hero-btn--mint" data-open-auth="register"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>Đăng ký miễn phí</button>'):'<button type="button" class="jl-hero-btn jl-hero-btn--mint" data-view="profile"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>Tạo hồ sơ miễn phí</button>';
 screen.innerHTML=`<section class="jl-hero" aria-label="Giới thiệu JobLink"><div class="jl-hero-grid"><div class="jl-hero-content"><div class="jl-hero-eyebrow"><span class="jl-hero-dot" aria-hidden="true"></span><span>JobLink · BPE — Nền tảng việc làm tự do đa ngành</span></div><h1 class="jl-hero-title">Kết nối đúng chuyên gia.<br><span class="jl-hero-accent">Chốt việc nhanh, minh bạch.</span></h1><p class="jl-hero-desc">Tuyển dụng dự án, bán thời gian hoặc tư vấn chuyên sâu cùng phỏng vấn AI tiếng Việt và quy trình nghiệm thu 5 bước rõ ràng.</p><form id="hero-search-form" class="jl-hero-search" role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input id="hero-search" type="search" placeholder="Tìm theo tên việc, kỹ năng hoặc khu vực…" value="${esc(search)}" aria-label="Tìm việc nhanh"><button type="submit">Tìm việc ngay</button></form><div class="jl-hero-actions"><button type="button" class="jl-hero-btn jl-hero-btn--ghost" data-view="post"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>Đăng tin tuyển dụng miễn phí</button>${heroAuthCta}</div><div class="jl-hero-stats"><div class="jl-hero-stat"><strong>0 đ</strong><span>Đăng tin tuyển dụng</span></div><div class="jl-hero-stat"><strong>4 lượt</strong><span>Phỏng vấn AI tiếng Việt</span></div><div class="jl-hero-stat"><strong>5 bước</strong><span>Nghiệm thu rõ ràng</span></div></div></div><div class="jl-showcase" aria-hidden="true"><div class="jl-sc-pill"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg><span>Xác thực tài khoản · Minh bạch ngân sách</span></div><div class="jl-sc-card"><div class="jl-sc-top"><span class="jl-sc-tag">Tự động hóa · Dự án</span><span class="jl-sc-verified"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>BPE Verified</span></div><p class="jl-sc-title">Thiết kế hệ thống giám sát PLC &amp; giao diện SCADA nhà máy</p><div class="jl-sc-loc">TP. Hồ Chí Minh · Làm việc kết hợp · Bàn giao theo giai đoạn</div><div class="jl-sc-meta"><span class="jl-sc-budget">28.000.000 đ / dự án</span><span class="jl-sc-tag">Đang nhận báo giá</span></div></div><div class="jl-sc-pro"><div class="jl-sc-avatar">NM</div><div class="jl-sc-pro-info"><strong>Nguyễn Minh · Kỹ sư Tự động hóa</strong><span>7 năm kinh nghiệm · Đã hoàn thành phỏng vấn AI</span></div><span class="jl-sc-ready">Sẵn sàng</span></div></div></div></section><details class="guide"><summary>Cách sử dụng JobLink</summary><ol><li>Chọn <strong>Việc làm ngay</strong> để tìm dự án hoặc đăng việc kèm ngân sách.</li><li>Hoàn thành phỏng vấn AI và CV để gửi bộ hồ sơ cho doanh nghiệp.</li><li>Mở mục <strong>Giao việc</strong> để theo dõi từng bước nghiệm thu minh bạch.</li><li>Vào <strong>Cộng đồng</strong> để trao đổi kinh nghiệm nghề nghiệp.</li></ol></details><h2>Cơ hội việc làm</h2><div class="toolbar"><label>Tìm việc<input id="search" placeholder="Tên việc hoặc khu vực" value="${esc(search)}"></label><label>Nhóm nghề<select id="trade"><option value="">Tất cả</option>${options([...new Set(data.jobs.map(j=>j.trade))].sort())}</select></label><label>Cách làm việc<select id="mode"><option value="">Tất cả</option>${options(modes)}</select></label><button id="saved-toggle" aria-pressed="${savedOnly}">${savedOnly?'Đang xem việc đã lưu':'Việc đã lưu'}</button></div><div class="grid" id="results"></div>${pricing()}`;
 document.querySelector('#trade').value=trade;document.querySelector('#mode').value=mode;jobs();
 const hsf=document.querySelector('#hero-search-form');if(hsf)hsf.onsubmit=ev=>{ev.preventDefault();const q=document.querySelector('#hero-search')?.value||'';search=q;const si=document.querySelector('#search');if(si)si.value=q;jobs();document.querySelector('#results')?.scrollIntoView({behavior:'smooth',block:'start'})};
 }else if(page==='education'){
 screen.innerHTML=`<h2>Danh mục ngành, nghề đào tạo</h2><div class="toolbar"><label>Tên hoặc mã ngành<input data-catalog-query placeholder="Ví dụ kế toán, 7340301"></label><label>Trình độ<select id="education-level"><option value="">Tất cả</option>${options(educationLevels)}</select></label></div><section id="education-results" aria-live="polite">Đang tải danh mục…</section><p class="meta">Nguồn Bộ Giáo dục và Đào tạo · Thông tư 09/2022, 77/2026 và nhóm an ninh, quốc phòng tại Thông tư 26/2020.</p>`;
 prepareCatalog();
 }else if(page==='profile'){
 const held=data.deposits.find(d=>d.status==='held');
 const depositStatus={held:'Đang giữ cọc',refund:'Đã tự động hoàn cọc mẫu',fee:'Đã chuyển thành phí giới thiệu việc làm mẫu'};
 const history=data.deposits.length?'<h3>Lịch sử đặt cọc</h3>'+data.deposits.map(d=>`<article class="card"><span class="tag">${depositStatus[d.status]}</span><p class="money">${money(d.amount)}</p><p class="meta">Hạn xác nhận nhận việc ${new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'medium'}).format(d.expires)}</p>${d.status==='held'&&d.interviewed&&data.deals.length?'<button type="button" data-hire="'+d.id+'">Xác nhận đã nhận việc</button>':''}</article>`).join(''):'';
 const depositForm=`<form data-form="deposit"><h3>Tiền cọc phỏng vấn mẫu</h3><p class="money">${money(data.depositAmount)}</p><p>Hoàn toàn bộ khi hết hạn mà chưa xác nhận nhận việc. Khi anh/chị xác nhận nhận việc, khoản cọc mẫu được chuyển thành phí giới thiệu.</p><label>Thời hạn thử<select name="duration"><option value="48">48 giờ để thực hiện phỏng vấn</option><option value="15">15 giây để kiểm tra tự hoàn cọc</option></select></label><button class="primary">Đặt cọc mẫu ${money(data.depositAmount)}</button></form>`;
 const active=held&&interview?.depositId===held.id;
 const profileForm=active?`<form data-form="voice" data-deposit-id="${held.id}"><span class="tag">Câu ${interview.answers.length+1} / ${questions.length}</span><h3>${esc(interview.question)}</h3><div class="actions"><button type="button" data-speak>Nghe lại câu hỏi</button><button type="button" data-mic>Trả lời bằng giọng nói</button></div><label>Câu trả lời<textarea id="voice-answer" name="answer" maxlength="1000" required>${esc(interview.draft||'')}</textarea></label><button class="primary">${interview.answers.length===questions.length-1?'Hoàn thành và lưu hồ sơ':'Gửi câu trả lời'}</button></form>`:`<div class="card"><h3>${data.aiEnabled?'Phỏng vấn với AI':'Phỏng vấn thử bằng giọng nói'}</h3><p>${data.aiEnabled?'AI hỏi từng câu bằng tiếng Việt và đặt câu hỏi tiếp theo dựa trên câu trả lời. Nội dung trả lời được gửi tới dịch vụ AI khi anh/chị bấm gửi.':'Bản thử đọc câu hỏi có sẵn và ghi lại câu trả lời từ micro. Phần đặt câu hỏi tiếp theo bằng AI đang chờ kết nối dịch vụ.'}</p><button class="primary" data-interview="${held?.id||''}">${held?.interviewed?'Phỏng vấn lại':'Bắt đầu phỏng vấn'}</button> ${pending&&held?.interviewed?'<button type="button" data-apply="'+pending+'">Gửi hồ sơ cho việc đã chọn</button>':''}</div>`;
 const listing=data.profile.length===4?`<form data-form="candidatePost"><h3>${data.ownPost?'Tin tìm việc đang hiển thị':'Đăng tin tìm việc'}</h3><label>Vị trí mong muốn<input name="title" required maxlength="120" placeholder="Ví dụ: Thực tập sinh kế toán bán thời gian" value="${esc(data.ownPost?.title||'')}"></label><label>Email hoặc số điện thoại để doanh nghiệp liên hệ<input name="contact" required maxlength="160" value="${esc(data.ownPost?.contact||'')}"></label><details><summary>Xem lại hồ sơ sẽ đăng</summary>${data.profile.map(a=>'<blockquote>'+esc(a)+'</blockquote>').join('')}</details><p>Khi đăng, doanh nghiệp đã kích hoạt gói tuyển dụng có thể xem vị trí, thông tin liên hệ và bốn câu trả lời của bạn.</p><button class="primary">${data.ownPost?'Cập nhật tin tìm việc':'Đăng tin tìm việc'}</button> ${data.ownPost?'<button type="button" data-withdraw>Gỡ tin</button>':''}</form>`:'';
 screen.innerHTML=`<h2>Ứng viên / Sinh viên</h2><p>Hoàn thành phỏng vấn, xem lại hồ sơ rồi đăng tin tìm việc. Sinh viên có thể kể về đồ án, kỳ thực tập hoặc dự án ở trường.</p><p>Buổi phỏng vấn có 4 lượt trao đổi về ngành nghề, kinh nghiệm, cách làm việc và lịch rảnh. Anh/chị có thể nói hoặc gõ câu trả lời.</p>`+(data.profile.length===4?dossierPanel():'')+listing+referralForm('candidate')+(held?profileForm:depositForm)+history;
 }else if(page==='post'){
 screen.innerHTML=`<h2>Đăng dự án kèm ngân sách</h2><p>Cá nhân và công ty đều có thể đăng miễn phí. Người nhận việc có thể đề xuất giá khác.</p><form data-form="job">${identityBox(data.own.find(x=>x.role==='job'))}<label>Tên gói việc<input required maxlength="100" name="title"></label><label>Ngành nghề<input name="trade" data-catalog-query list="industry-list" placeholder="Gõ tên hoặc mã ngành" required maxlength="180"><datalist id="industry-list"></datalist></label><label>Cách làm việc<select name="mode">${options(modes)}</select></label><label>Địa điểm hoặc phạm vi tuyển<input required maxlength="100" name="place"></label><label>Ngân sách đề xuất (đồng)<input required name="price" type="number" min="1" max="1000000000000" step="1"></label><label>Đơn vị tính giá<select name="unit">${options(units)}</select></label><label>Phạm vi công việc và điều kiện bàn giao<textarea required name="desc" maxlength="1500"></textarea></label><button class="primary">Đăng việc</button></form>`;
 prepareCatalog();
 }else if(page==='business'){
 const plan=data.plans.find(item=>item.name===chosenPlan);
 const companyForm=`<form data-form="business"><label>Tên doanh nghiệp<input name="name" required maxlength="100" value="${esc(data.business?.name||'')}"></label><button class="primary">Lưu thông tin doanh nghiệp</button></form>`;
 const checkout=plan?`<section id="checkout" class="card"><h2>Xác nhận gói ${esc(plan.name)}</h2><p>Giá mẫu <strong>${money(plan.price)}</strong> · Mỗi tháng · Đăng tin không giới hạn · ${plan.ai} lượt phỏng vấn AI${plan.price?"":" dùng thử"}.</p>${referralForm('business')}${data.business?`<p>Doanh nghiệp: <strong>${esc(data.business.name)}</strong></p><button class="primary" data-plan="${esc(plan.name)}">Xác nhận kích hoạt thử</button>`:companyForm}<button data-cancel>Quay lại chọn gói</button></section>`:'';
 const directory=data.business?.plan?`<h2>Ứng viên đăng tin tìm việc</h2>${data.candidates.map(c=>`<article class="card"><h3>${esc(c.title)}</h3><p>Liên hệ: ${esc(c.contact)}</p><details><summary>Hồ sơ phỏng vấn</summary>${c.answers.map(a=>'<blockquote>'+esc(a)+'</blockquote>').join('')}</details></article>`).join('')||'<p>Chưa có ứng viên đăng tin.</p>'}`:'';
 screen.innerHTML=pricing()+checkout+directory+(data.business&&!checkout?companyForm+referralForm('business'):'')+`<button data-view="quotes">Xem báo giá dự án tự do</button><h3>Hồ sơ gửi vào tin của doanh nghiệp</h3>`+(data.incoming.some(x=>!x.freelance)?data.incoming.filter(x=>!x.freelance).map(item=>`<article class="card"><h3>${esc(item.title)}</h3>${item.bundled?'<button data-download="'+item.id+'">Tải bộ hồ sơ ứng viên (ZIP)</button>':''}${item.profile.map((answer,index)=>'<p><strong>'+questions[index]+'</strong></p><blockquote>'+esc(answer)+'</blockquote>').join('')}<p class="meta">${stages[item.stage]}</p>${[0,2,3].includes(item.stage)?'<button data-incoming="'+item.id+'" data-stage="'+item.stage+'">'+buttons[item.stage]+'</button>':''}</article>`).join(''):'<p>Chưa có hồ sơ gửi vào tin của doanh nghiệp.</p>');
 }else if(page==='community'){
 screen.innerHTML=`<h2>Cộng đồng nghề nghiệp</h2><form data-form="post"><label>Chủ đề<input name="title" required maxlength="120"></label><label>Nội dung<textarea name="body" required maxlength="1200"></textarea></label><button class="primary">Đăng bài</button></form>`+data.posts.map(p=>`<article class="card"><h3>${esc(p.title)}</h3><blockquote>${esc(p.body)}</blockquote><details data-post="${p.id}"><summary>${p.comments.length} bình luận</summary>${p.comments.map(c=>'<blockquote>'+esc(c)+'</blockquote>').join('')}<form data-form="comment" data-post-id="${p.id}"><label>Bình luận<textarea name="comment" required maxlength="600"></textarea></label><button>Gửi bình luận</button></form></details></article>`).join('');
 }else{
 screen.innerHTML=`<h2>Theo dõi giao việc</h2><p>Thử quy trình từ gửi hồ sơ, giữ tiền, nghiệm thu đến giải ngân. Với việc mẫu, anh/chị có thể thử từng vai trò. Với tin của doanh nghiệp khác, mỗi bên thao tác từ tài khoản của mình.</p>`+(data.deals.length?data.deals.map((d,i)=>`<article class="card"><span class="tag">${d.freelance&&d.closed&&!d.stage?"Đã chọn người khác":stages[d.stage]}</span><h3>${esc(d.title)}</h3><p class="money">${money(d.price)}</p><details><summary>Xem hồ sơ đã gửi</summary>${d.profile.map((a,i)=>'<p><strong>'+(d.freelance?['Người làm','Kỹ năng','Thời gian','Đề xuất'][i]:questions[i])+'</strong></p><blockquote>'+esc(a)+'</blockquote>').join('')}</details><ol class="timeline" aria-label="Tiến độ giao việc">${stages.map((label,step)=>`<li ${step<d.stage?'class="done"':step===d.stage?'aria-current="step"':''}>${esc(label)}</li>`).join('')}</ol>${buttons[d.stage]&&(d.demo||d.stage===1)?'<button class="primary" data-step="'+i+'">'+buttons[d.stage]+'</button>':''}</article>`).join(''):'<div class="card"><p>Chưa có hồ sơ nhận việc.</p><button data-view="jobs">Xem cơ hội việc làm</button></div>');
 }
}
document.addEventListener('input',e=>{if(e.target.id==='search'){search=e.target.value;jobs()}if(e.target.hasAttribute('data-catalog-query'))showCatalog();if(e.target.id==='voice-answer'&&interview)interview.draft=e.target.value;});
document.addEventListener('change',e=>{if(e.target.id==='trade'){trade=e.target.value;jobs()}if(e.target.id==='mode'){mode=e.target.value;jobs()}if(e.target.id==='education-level')showCatalog();});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||busy)return;
 if(b.hasAttribute('data-retry')){loadState();return}
 if(!ready)return;
 if(b.hasAttribute('data-remove-worker')&&confirm('Gỡ hồ sơ và lời mời hiện tại?'))update('removeWorker',{},'Đã gỡ hồ sơ.');
 if(b.dataset.incoming&&b.dataset.stage==='0'&&page==='quotes'&&!confirm('Chọn báo giá này và chia sẻ số điện thoại, email giữa hai bên? Các báo giá khác sẽ đóng.'))return;
 if(b.dataset.view)go(b.dataset.view);
 if(b.hasAttribute('data-report'))downloadFile(new Blob(['\uFEFF'+evaluation(data.profile)],{type:'text/plain;charset=utf-8'}),'Phieu_nhan_xet.txt');
 if(b.hasAttribute('data-download'))downloadDossier(b.dataset.download);
 if(b.hasAttribute('data-withdraw'))update('withdrawPost',{},'Đã gỡ tin tìm việc.');
 if(b.dataset.interview)nextQuestion([],b.dataset.interview);
 if(b.hasAttribute('data-speak')&&interview)speak(interview.question);
 if(b.hasAttribute('data-mic'))listen();
 if(b.id==='saved-toggle'){savedOnly=!savedOnly;render()}
 if(b.dataset.save){const saved=!data.saved.includes(b.dataset.save);update('save',{jobId:b.dataset.save,saved},saved?'Đã lưu việc.':'Đã bỏ lưu việc.')}
 if(b.dataset.choose){chosenPlan=b.dataset.choose;go('business');screen.querySelector('#checkout')?.scrollIntoView({block:'start'});}
 if(b.hasAttribute('data-cancel')){chosenPlan='';render()}
 if(b.dataset.plan)update('plan',{name:b.dataset.plan},'Đã kích hoạt gói mẫu. Doanh nghiệp có thể đăng tin.');
 if(b.dataset.hire){
  if(window.confirm('Xác nhận anh/chị đã nhận việc và đồng ý chuyển khoản cọc mẫu thành phí giới thiệu?'))
   update('hire',{id:b.dataset.hire},'Đã xác nhận nhận việc và ghi nhận phí mẫu.');
 }
 if(b.dataset.apply){
  const job=data.jobs.find(item=>item.id===b.dataset.apply);
  if(!data.deposits.some(d=>d.status==='held'&&d.interviewed)){pending=job.id;go('profile');notice.textContent='Hoàn thành hồ sơ phỏng vấn để gửi cho chủ việc.';return}
  if(data.deals.some(deal=>deal.jobId===job.id)){go('deals');notice.textContent='Hồ sơ cho gói việc này đã được gửi.';return}
  if(!data.cv){go('profile');notice.textContent='Hãy điền và lưu CV trước khi gửi bộ hồ sơ.';return}
  if(!window.confirm('Gửi CV, phiếu nhận xét và tài liệu cá nhân cho gói việc “'+job.title+'”?'))return;
  pending='';
  update('apply',{jobId:job.id},'Đã gửi hồ sơ nhận việc mẫu.','deals');
 }
 if(b.dataset.incoming)update('step',{id:b.dataset.incoming,stage:Number(b.dataset.stage)},stages[Number(b.dataset.stage)+1]+'.');
 if(b.dataset.step!==undefined){
  const deal=data.deals[Number(b.dataset.step)];
  update('step',{id:deal.id,stage:deal.stage},stages[deal.stage+1]+'.');
 }
});
document.addEventListener('submit',e=>{
 const f=e.target;if(!f.dataset.form)return;e.preventDefault();
 if(f.dataset.form==='cv'){saveDossier(f);return}
 const values=Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,v.trim()]));
 if(Object.values(values).some(v=>!v)){notice.textContent='Vui lòng điền đầy đủ nội dung.';return}
 if(f.dataset.form==='candidatePost')update('candidatePost',values,'Đã đăng tin tìm việc cho doanh nghiệp xem.');
 if(f.dataset.form==='business')update('business',values,'Đã lưu hồ sơ doanh nghiệp.');
 if(f.dataset.form==='deposit')update('deposit',{duration:Number(values.duration)},'Đã ghi nhận đặt cọc mẫu.');
 if(f.dataset.form==='voice'&&interview){
  const answers=[...interview.answers,values.answer];
  const depositId=interview.depositId;
  if(answers.length===questions.length){
   update('profile',{depositId,answers},'Đã hoàn thành phỏng vấn và lưu hồ sơ.');
  }else nextQuestion(answers,depositId);
 }
 if(f.dataset.form==='worker')update('worker',{...values,price:Number(values.price)},'Đã lưu hồ sơ nhận việc.','worker');
 if(f.dataset.form==='invite')update('invite',values,'Đã gửi lời mời trong JobLink.');
 if(f.dataset.form==='bid')update('bid',{...values,price:Number(values.price),days:Number(values.days)},'Đã gửi báo giá.','quotes');
 if(f.dataset.form==='job'){
  search='';trade='';mode='';savedOnly=false;
  update('job',{...values,price:Number(values.price)},'Đã đăng dự án.','market');
 }
 if(f.dataset.form==='post')update('post',values,'Đã đăng bài.');
 if(f.dataset.form==='comment')update('comment',{postId:f.dataset.postId,body:values.body},'Đã gửi bình luận.');
});
notice.textContent='Đang tải dữ liệu JobLink…';

let authMode = 'login';
let authReturnPage = '';
let pendingResetToken = '';

const roleLabels = {
  candidate: 'Ứng viên / Freelancer',
  employer: 'Nhà tuyển dụng',
  both: 'Ứng viên & Nhà tuyển dụng',
  admin: 'Quản trị BPE',
};

const googleSvg = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.96 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A8.96 8.96 0 0 0 9 0 9 9 0 0 0 .96 4.95l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"/></svg>';

const authIcons = {
  logo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>',
  briefcase: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>',
  building: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-5h4v5"/></svg>',
  layers: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>',
  shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  check: '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3.5 8.5 6.5 11.5 12.5 4.5"/></svg>',
  eye: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.9 10.9 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A10.6 10.6 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="2" y1="2" x2="22" y2="22"/></svg>',
  arrowLeft: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
  alert: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
};

function isSignedIn() {
  return Boolean(data && data.authenticated && data.user);
}

function userPerms() {
  if (!isSignedIn()) return { candidate: true, employer: true, admin: false };
  return data.user.permissions || { candidate: true, employer: true, admin: Boolean(data.isAdmin) };
}

function syncRoleNav() {
  const perms = userPerms();
  const signed = isSignedIn();
  document.body.classList.toggle('is-authed', signed);
  const navLinks = document.getElementById('nav-links');
  if (navLinks) {
    navLinks.hidden = !signed;
    if (!signed) navLinks.classList.remove('is-open');
  }
  const navBurger = document.querySelector('header .nav-burger');
  if (navBurger) {
    navBurger.hidden = !signed;
    if (!signed) navBurger.setAttribute('aria-expanded', 'false');
  }
  const postBtn = document.querySelector('header nav button[data-view="post"]');
  const bizBtn = document.querySelector('header nav button[data-view="business"]');
  if (postBtn) postBtn.hidden = !signed || !perms.employer;
  if (bizBtn) bizBtn.hidden = !signed || !perms.employer;
}

function renderAuthNav() {
  const nav = document.querySelector('#auth-nav');
  if (!nav) return;
  syncRoleNav();
  if (isSignedIn()) {
    const u = data.user;
    nav.innerHTML =
      '<button type="button" class="auth-user" data-open-account title="Mở trang cá nhân">' +
        esc(u.name || u.email) + ' <span class="role-pill">' + esc(roleLabels[u.role] || u.role) + '</span>' +
      '</button>' +
      (data.isAdmin ? '<a class="auth-link" href="/admin/">Quản trị</a>' : '') +
      '<button type="button" data-logout>Đăng xuất</button>';
  } else {
    nav.innerHTML =
      '<button type="button" data-open-auth="login">Đăng nhập</button>' +
      '<button type="button" class="primary" data-open-auth="register">Đăng ký</button>';
  }
}

function googleButtonHtml() {
  if (!data || !data.googleAuthEnabled) return '';
  return '<a class="google-btn" href="/api/oauth/google.php">' + googleSvg + '<span>Tiếp tục với Google (Gmail)</span></a><div class="auth-sep"><span>hoặc dùng Email</span></div>';
}

function authBrandPanelHtml() {
  return (
    '<aside class="auth-brand-panel" aria-label="Giới thiệu JobLink">' +
      '<div>' +
        '<div class="auth-brand-mark">' +
          '<span class="auth-brand-logo">' + authIcons.logo + '</span>' +
          '<span class="auth-brand-name">JobLink</span>' +
          '<span class="auth-bpe-tag">BPE</span>' +
        '</div>' +
        '<h2>Kết nối nhân lực chuyên môn và dự án thực tế</h2>' +
        '<p class="auth-brand-lead">Nền tảng việc làm tự do đa ngành giúp ứng viên và doanh nghiệp làm việc minh bạch, nhanh chóng.</p>' +
        '<ul class="auth-highlights">' +
          '<li class="auth-highlight">' +
            '<span class="auth-hl-icon">' + authIcons.briefcase + '</span>' +
            '<div class="auth-hl-text"><strong>Dự án &amp; báo giá minh bạch</strong><span>Tiếp cận việc làm theo dự án, bán thời gian hoặc tư vấn chuyên môn.</span></div>' +
          '</li>' +
          '<li class="auth-highlight">' +
            '<span class="auth-hl-icon">' + authIcons.layers + '</span>' +
            '<div class="auth-hl-text"><strong>Linh hoạt hai vai trò</strong><span>Chuyển đổi dễ dàng giữa Ứng viên / Freelancer và Nhà tuyển dụng.</span></div>' +
          '</li>' +
          '<li class="auth-highlight">' +
            '<span class="auth-hl-icon">' + authIcons.shield + '</span>' +
            '<div class="auth-hl-text"><strong>Bảo mật tài khoản chuẩn mực</strong><span>Hỗ trợ đăng nhập Google, xác thực email và kiểm soát phiên thiết bị.</span></div>' +
          '</li>' +
        '</ul>' +
      '</div>' +
      '<div class="auth-brand-foot">' + authIcons.shield + '<span>Hệ sinh thái BPE · Giao diện 100% tiếng Việt</span></div>' +
    '</aside>'
  );
}

function roleSelectorHtml(selectedRole) {
  const current = selectedRole || 'candidate';
  const items = [
    { value: 'candidate', icon: authIcons.briefcase, title: 'Ứng viên / Freelancer', desc: 'Tìm việc, gửi hồ sơ và chào giá' },
    { value: 'employer', icon: authIcons.building, title: 'Nhà tuyển dụng / Doanh nghiệp', desc: 'Đăng việc, tuyển dụng nhân sự' },
    { value: 'both', icon: authIcons.layers, title: 'Cả hai', desc: 'Vừa nhận việc vừa thuê người' },
  ];
  return (
    '<fieldset class="role-fieldset">' +
      '<legend>Vai trò sử dụng</legend>' +
      '<div class="role-grid">' +
        items.map(item => {
          const checked = item.value === current;
          return (
            '<label class="role-card' + (checked ? ' is-selected' : '') + '">' +
              '<input type="radio" name="role" value="' + item.value + '"' + (checked ? ' checked' : '') + '>' +
              '<span class="role-card-icon">' + item.icon + '</span>' +
              '<span class="role-card-body">' +
                '<span class="role-card-title">' + item.title + '</span>' +
                '<span class="role-card-desc">' + item.desc + '</span>' +
              '</span>' +
              '<span class="role-card-check" aria-hidden="true">' + authIcons.check + '</span>' +
            '</label>'
          );
        }).join('') +
      '</div>' +
    '</fieldset>'
  );
}

function passwordRulesHtml(rulesId) {
  return (
    '<ul class="pw-rules" id="' + rulesId + '" data-pw-rules aria-live="polite">' +
      '<li class="pw-rule" data-rule="len"><span class="pw-rule-dot" aria-hidden="true">' + authIcons.check + '</span><span>Tối thiểu 8 ký tự</span></li>' +
      '<li class="pw-rule" data-rule="mix"><span class="pw-rule-dot" aria-hidden="true">' + authIcons.check + '</span><span>Gồm cả chữ cái và chữ số</span></li>' +
    '</ul>'
  );
}

function passwordFieldHtml(opts) {
  const rulesId = opts.showRules ? 'pw-rules-' + opts.name : '';
  return (
    '<label>' + esc(opts.label) +
      '<div class="pw-wrap">' +
        '<input name="' + esc(opts.name) + '" type="password" required' +
          (opts.minlength ? ' minlength="' + opts.minlength + '"' : '') +
          ' maxlength="128" autocomplete="' + esc(opts.autocomplete || 'current-password') + '"' +
          (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') +
          (opts.showRules ? ' data-pw-input aria-describedby="' + rulesId + '"' : '') +
        '>' +
        '<button type="button" class="pw-toggle" data-pw-toggle aria-label="Hiện mật khẩu" aria-pressed="false">' + authIcons.eye + '</button>' +
      '</div>' +
    '</label>' +
    (opts.showRules ? passwordRulesHtml(rulesId) : '')
  );
}

function isStrongPassword(val) {
  return typeof val === 'string' && val.length >= 8 && val.length <= 128 && /[A-Za-z]/.test(val) && /\d/.test(val);
}

function updatePasswordRules(input) {
  const form = input.closest('form');
  if (!form) return;
  const rulesBox = form.querySelector('[data-pw-rules]');
  if (!rulesBox) return;
  const val = input.value || '';
  const hasLen = val.length >= 8 && val.length <= 128;
  const hasMix = /[A-Za-z]/.test(val) && /\d/.test(val);
  const lenEl = rulesBox.querySelector('[data-rule="len"]');
  const mixEl = rulesBox.querySelector('[data-rule="mix"]');
  if (lenEl) {
    lenEl.classList.toggle('is-valid', hasLen);
    lenEl.classList.toggle('is-invalid', val.length > 0 && !hasLen);
  }
  if (mixEl) {
    mixEl.classList.toggle('is-valid', hasMix);
    mixEl.classList.toggle('is-invalid', val.length > 0 && !hasMix);
  }
}

function showAuthAlert(scope, message, isSuccess) {
  const alertEl = (scope && scope.querySelector('[data-auth-alert]')) || document.querySelector('[data-auth-alert]');
  if (!alertEl) return;
  if (!message) {
    alertEl.innerHTML = '';
    alertEl.classList.remove('is-success');
    return;
  }
  alertEl.classList.toggle('is-success', Boolean(isSuccess));
  alertEl.innerHTML = (isSuccess ? authIcons.shield : authIcons.alert) + '<span>' + esc(message) + '</span>';
}

function authFormPanelHtml() {
  if (authMode === 'forgot') {
    return (
      '<div class="auth-form-panel">' +
        '<div class="auth-head">' +
          '<h1>Quên mật khẩu</h1>' +
          '<p>Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu (hiệu lực 15 phút).</p>' +
        '</div>' +
        '<div class="auth-alert" data-auth-alert role="alert" aria-live="polite"></div>' +
        '<form class="auth-form" data-auth-form="forgotPassword">' +
          '<label>Email<input name="email" type="email" required maxlength="150" autocomplete="email" placeholder="ten@congty.vn"></label>' +
          '<button class="auth-submit primary" type="submit">Gửi liên kết đặt lại</button>' +
        '</form>' +
        '<div class="auth-foot">' +
          '<button type="button" class="auth-text-btn" data-auth-tab="login">' + authIcons.arrowLeft + '<span>Quay lại đăng nhập</span></button>' +
        '</div>' +
      '</div>'
    );
  }
  if (authMode === 'reset') {
    return (
      '<div class="auth-form-panel">' +
        '<div class="auth-head">' +
          '<h1>Đặt lại mật khẩu mới</h1>' +
          '<p>Tạo mật khẩu mới an toàn cho tài khoản JobLink của bạn.</p>' +
        '</div>' +
        '<div class="auth-alert" data-auth-alert role="alert" aria-live="polite"></div>' +
        '<form class="auth-form" data-auth-form="resetPassword">' +
          '<input type="hidden" name="token" value="' + esc(pendingResetToken) + '">' +
          passwordFieldHtml({ label: 'Mật khẩu mới', name: 'password', minlength: 8, autocomplete: 'new-password', placeholder: 'Tối thiểu 8 ký tự (chữ và số)', showRules: true }) +
          passwordFieldHtml({ label: 'Nhập lại mật khẩu mới', name: 'passwordConfirm', minlength: 8, autocomplete: 'new-password', placeholder: 'Nhập lại mật khẩu mới' }) +
          '<button class="auth-submit primary" type="submit">Lưu mật khẩu mới</button>' +
        '</form>' +
        '<div class="auth-foot">' +
          '<button type="button" class="auth-text-btn" data-auth-tab="login">' + authIcons.arrowLeft + '<span>Quay lại đăng nhập</span></button>' +
        '</div>' +
      '</div>'
    );
  }
  const isReg = authMode === 'register';
  return (
    '<div class="auth-form-panel">' +
      '<div class="auth-head">' +
        '<h1>' + (isReg ? 'Đăng ký tài khoản JobLink' : 'Đăng nhập JobLink') + '</h1>' +
        '<p>Xem công khai việc làm, hồ sơ và cộng đồng. Đăng nhập để đăng tin, lưu việc, chào giá hoặc gửi hồ sơ.</p>' +
      '</div>' +
      '<div class="auth-tabs" role="tablist" aria-label="Chọn chế độ xác thực">' +
        '<button type="button" role="tab" aria-selected="' + (!isReg) + '" data-auth-tab="login">Đăng nhập</button>' +
        '<button type="button" role="tab" aria-selected="' + isReg + '" data-auth-tab="register">Đăng ký mới</button>' +
      '</div>' +
      '<div class="auth-alert" data-auth-alert role="alert" aria-live="polite"></div>' +
      googleButtonHtml() +
      '<form class="auth-form" data-auth-form="' + authMode + '">' +
        (isReg ? '<label>Họ và tên<input name="name" required maxlength="100" autocomplete="name" placeholder="Nguyễn Văn A"></label>' : '') +
        (isReg ? roleSelectorHtml('candidate') : '') +
        '<label>Email<input name="email" type="email" required maxlength="150" autocomplete="email" placeholder="ten@congty.vn"></label>' +
        passwordFieldHtml({
          label: 'Mật khẩu',
          name: 'password',
          minlength: 8,
          autocomplete: isReg ? 'new-password' : 'current-password',
          placeholder: isReg ? 'Tối thiểu 8 ký tự (chữ và số)' : 'Nhập mật khẩu',
          showRules: isReg,
        }) +
        (isReg ? passwordFieldHtml({ label: 'Nhập lại mật khẩu', name: 'passwordConfirm', minlength: 8, autocomplete: 'new-password', placeholder: 'Nhập lại mật khẩu' }) : '') +
        '<button class="auth-submit primary" type="submit">' + (isReg ? 'Tạo tài khoản' : 'Đăng nhập') + '</button>' +
      '</form>' +
      '<div class="auth-foot">' +
        (!isReg ? '<button type="button" class="auth-text-btn" data-auth-tab="forgot">Quên mật khẩu?</button>' : '') +
        '<button type="button" class="auth-text-btn is-muted" data-auth-back>' + authIcons.arrowLeft + '<span>Quay lại xem công khai</span></button>' +
      '</div>' +
    '</div>'
  );
}

function renderAuthScreen(msg) {
  if (msg !== undefined) notice.textContent = msg;
  screen.innerHTML = '<section class="auth-shell">' + authBrandPanelHtml() + authFormPanelHtml() + '</section>';
  if (msg) {
    const isSuccess = /thành công|đã gửi|đã đặt lại/i.test(msg);
    showAuthAlert(screen, msg, isSuccess);
  }
}

function renderAccountScreen(msg) {
  if (!isSignedIn()) { renderAuthScreen('Vui lòng đăng nhập để xem trang cá nhân.'); return; }
  if (msg !== undefined) notice.textContent = msg;
  const u = data.user;
  const perms = userPerms();
  const initial = (u.name || u.email || 'U').trim().charAt(0).toUpperCase();
  const savedCount = (data.saved || []).length;
  const dealsCount = (data.deals || []).length;
  const ownJobsCount = (data.own || []).filter(x => x.role === 'job').length;
  const incomingCount = (data.incoming || []).length;

  screen.innerHTML =
    '<section class="profile-wrap">' +
      '<div class="box profile-head">' +
        '<div class="avatar-circle" aria-hidden="true">' + esc(initial) + '</div>' +
        '<div class="profile-meta">' +
          '<h1>' + esc(u.name) + '</h1>' +
          '<p class="muted">' + esc(u.headline || 'Chưa cập nhật chức danh / chuyên môn') + (u.location ? ' · ' + esc(u.location) : '') + '</p>' +
          '<div class="profile-badges">' +
            '<span class="role-pill">' + esc(roleLabels[u.role] || u.role) + '</span>' +
            (u.emailVerified ? '<span class="badge-ok">Email đã xác thực</span>' : '<span class="badge-warn">Email chưa xác thực</span>') +
            (u.hasGoogle ? '<span class="badge-ok">Đã liên kết Google</span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="profile-head-actions">' +
          (data.isAdmin ? '<a class="auth-link" href="/admin/">Bảng quản trị</a>' : '') +
          '<button type="button" data-auth-back>Quay lại trang chính</button>' +
        '</div>' +
      '</div>' +
      '<div class="stat-row">' +
        '<div class="box stat-card"><span>Việc đã lưu</span><strong>' + savedCount + '</strong></div>' +
        '<div class="box stat-card"><span>Hồ sơ / Báo giá đã gửi</span><strong>' + dealsCount + '</strong></div>' +
        '<div class="box stat-card"><span>Dự án đã đăng</span><strong>' + ownJobsCount + '</strong></div>' +
        '<div class="box stat-card"><span>Ứng viên nộp vào việc của bạn</span><strong>' + incomingCount + '</strong></div>' +
      '</div>' +
      '<div class="profile-grid">' +
        '<section class="box">' +
          '<h2>Thông tin cá nhân &amp; Vai trò</h2>' +
          '<p class="muted">Quyền hiện tại: ' +
            (perms.candidate ? 'Ứng tuyển / Chào giá' : '') +
            (perms.candidate && perms.employer ? ' · ' : '') +
            (perms.employer ? 'Đăng việc / Tuyển dụng' : '') +
            (perms.admin ? ' · Quản trị hệ thống' : '') +
          '</p>' +
          '<form data-auth-form="updateProfile">' +
            '<label>Họ và tên<input name="name" required maxlength="100" value="' + esc(u.name || '') + '"></label>' +
            '<label>Chức danh / Chuyên môn<input name="headline" maxlength="150" placeholder="VD: Kỹ sư tự động hóa / Kế toán tổng hợp" value="' + esc(u.headline || '') + '"></label>' +
            (u.role === 'admin'
              ? '<label>Vai trò<input disabled value="Quản trị BPE (toàn quyền)"></label>'
              : '<label>Vai trò hoạt động<select name="role">' +
                  '<option value="candidate"' + (u.role === 'candidate' ? ' selected' : '') + '>Ứng viên / Freelancer</option>' +
                  '<option value="employer"' + (u.role === 'employer' ? ' selected' : '') + '>Nhà tuyển dụng / Doanh nghiệp</option>' +
                  '<option value="both"' + (u.role === 'both' ? ' selected' : '') + '>Cả hai (vừa nhận việc vừa tuyển dụng)</option>' +
                '</select></label>') +
            '<label>Số điện thoại<input name="phone" type="tel" maxlength="25" placeholder="09xxxxxxxx" value="' + esc(u.phone || '') + '"></label>' +
            '<label>Khu vực<input name="location" maxlength="120" placeholder="VD: TP. Hồ Chí Minh / Hà Nội / Từ xa" value="' + esc(u.location || '') + '"></label>' +
            '<label>Kỹ năng chính<input name="skills" maxlength="400" placeholder="VD: PLC, SCADA, AutoCAD, Thiết kế web" value="' + esc(u.skills || '') + '"></label>' +
            '<label>Giới thiệu bản thân<textarea name="bio" rows="3" maxlength="1000" placeholder="Tóm tắt kinh nghiệm và thế mạnh của bạn…">' + esc(u.bio || '') + '</textarea></label>' +
            '<label>Portfolio / Website<input name="website" type="url" maxlength="250" placeholder="https://..." value="' + esc(u.website || '') + '"></label>' +
            '<button class="primary" type="submit">Lưu trang cá nhân</button>' +
          '</form>' +
        '</section>' +
        '<section class="box">' +
          '<h2>Bảo mật &amp; Tài khoản</h2>' +
          '<div class="acct-info">' +
            '<p><strong>Email đăng nhập:</strong> ' + esc(u.email) + '</p>' +
            (!u.emailVerified ? '<p><button type="button" data-resend-verify>Gửi lại email xác thực</button></p>' : '') +
            '<p><strong>Google (Gmail):</strong> ' +
              (u.hasGoogle
                ? '<span class="badge-ok">Đã liên kết</span>'
                : (data.googleAuthEnabled ? '<a class="auth-link" href="/api/oauth/google.php">Liên kết Google</a>' : '<span class="muted">Chưa kích hoạt</span>')) +
            '</p>' +
          '</div>' +
          '<hr class="acct-divider">' +
          '<h3>' + (u.hasPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu đăng nhập') + '</h3>' +
          '<div class="auth-alert" data-auth-alert role="alert" aria-live="polite"></div>' +
          '<form data-auth-form="changePassword">' +
            (u.hasPassword ? passwordFieldHtml({ label: 'Mật khẩu hiện tại', name: 'currentPassword', autocomplete: 'current-password' }) : '') +
            passwordFieldHtml({ label: 'Mật khẩu mới', name: 'newPassword', minlength: 8, autocomplete: 'new-password', placeholder: 'Tối thiểu 8 ký tự (chữ và số)', showRules: true }) +
            passwordFieldHtml({ label: 'Nhập lại mật khẩu mới', name: 'confirmPassword', minlength: 8, autocomplete: 'new-password', placeholder: 'Nhập lại mật khẩu mới' }) +
            '<button class="primary" type="submit">Cập nhật mật khẩu</button>' +
          '</form>' +
          '<hr class="acct-divider">' +
          '<div class="auth-foot">' +
            '<button type="button" data-logout-all>Đăng xuất tất cả thiết bị</button>' +
            '<button type="button" data-logout>Đăng xuất</button>' +
          '</div>' +
        '</section>' +
      '</div>' +
    '</section>';
}

request = async function(action, payload) {
  const init = action
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, payload }) }
    : {};
  const response = await fetch('/api/state.php', init);
  let result = {};
  try { result = await response.json(); } catch {}
  if (!response.ok) {
    if (response.status === 401 && action) {
      authReturnPage = page;
      authMode = 'login';
      renderAuthScreen(result.error || 'Vui lòng đăng nhập để tiếp tục.');
    }
    const err = new Error(result.error || 'Không kết nối được máy chủ.');
    err.status = response.status;
    throw err;
  }
  return result;
};

loadState = async function() {
  const qs = new URLSearchParams(location.search);
  const urlNotice = qs.get('auth_notice') || qs.get('auth_error') || '';
  const urlReset = qs.get('reset') || '';
  if (urlNotice || urlReset) {
    qs.delete('auth_notice');
    qs.delete('auth_error');
    qs.delete('reset');
    const clean = location.pathname + (qs.toString() ? '?' + qs.toString() : '') + location.hash;
    history.replaceState(null, '', clean);
  }
  try {
    data = await request();
    ready = true;
    renderAuthNav();
    if (urlReset) {
      pendingResetToken = urlReset;
      authMode = 'reset';
      renderAuthScreen('');
    } else if (authReturnPage) {
      const target = authReturnPage;
      authReturnPage = '';
      go(target);
      if (urlNotice) notice.textContent = urlNotice;
    } else {
      render();
      notice.textContent = urlNotice;
    }
    scheduleExpiry();
  } catch (error) {
    ready = false;
    renderAuthNav();
    notice.textContent = error.message;
    screen.innerHTML = '<button data-retry>Thử tải lại</button>';
  }
};

document.addEventListener('click', async e => {
  const navItem = e.target.closest('#nav-links [data-view]');
  if (navItem) {
    const m = document.getElementById('nav-links');
    const burger = document.querySelector('header .nav-burger');
    if (m) m.classList.remove('is-open');
    if (burger) burger.setAttribute('aria-expanded', 'false');
  }
  const pwBtn = e.target.closest('[data-pw-toggle]');
  if (pwBtn) {
    const wrap = pwBtn.closest('.pw-wrap');
    const input = wrap && wrap.querySelector('input');
    if (input) {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      pwBtn.setAttribute('aria-pressed', String(show));
      pwBtn.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
      pwBtn.innerHTML = show ? authIcons.eyeOff : authIcons.eye;
    }
    return;
  }
  const tab = e.target.closest('[data-auth-tab]');
  if (tab) { authMode = tab.dataset.authTab; renderAuthScreen(''); return; }
  const openBtn = e.target.closest('[data-open-auth]');
  if (openBtn) { authReturnPage = page; authMode = openBtn.dataset.openAuth || 'login'; renderAuthScreen(''); return; }
  if (e.target.closest('[data-open-account]')) { renderAccountScreen(''); return; }
  if (e.target.closest('[data-auth-back]')) { notice.textContent = ''; render(); return; }
  if (e.target.closest('[data-logout]')) {
    await fetch('/api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
    await loadState();
    notice.textContent = 'Đã đăng xuất.';
    return;
  }
  if (e.target.closest('[data-logout-all]')) {
    if (!window.confirm('Đăng xuất khỏi tất cả trình duyệt và thiết bị?')) return;
    await fetch('/api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logoutAll' }) });
    await loadState();
    notice.textContent = 'Đã đăng xuất khỏi tất cả thiết bị.';
    return;
  }
  if (e.target.closest('[data-resend-verify]')) {
    notice.textContent = 'Đang gửi email xác thực…';
    const r = await fetch('/api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'resendVerify' }) });
    const res = await r.json();
    notice.textContent = res.message || res.error || '';
  }
});

document.addEventListener('change', e => {
  const radio = e.target.closest('.role-card input[type="radio"]');
  if (!radio) return;
  const grid = radio.closest('.role-grid');
  if (!grid) return;
  grid.querySelectorAll('.role-card').forEach(card => {
    const input = card.querySelector('input[type="radio"]');
    card.classList.toggle('is-selected', Boolean(input && input.checked));
  });
});

document.addEventListener('input', e => {
  if (e.target.matches('[data-pw-input]')) {
    updatePasswordRules(e.target);
  }
  const form = e.target.closest('form[data-auth-form]');
  if (form) {
    const panel = form.closest('.auth-form-panel, .box');
    const alertEl = panel && panel.querySelector('[data-auth-alert]');
    if (alertEl && !alertEl.classList.contains('is-success') && alertEl.textContent) {
      showAuthAlert(panel, '', false);
    }
  }
});

document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-auth-form]');
  if (!f) return;
  e.preventDefault();
  const panel = f.closest('.auth-form-panel, .box') || screen;
  const action = f.dataset.authForm;
  const fd = new FormData(f);
  const body = { action };
  for (const [k, v] of fd.entries()) body[k] = typeof v === 'string' ? (k.toLowerCase().includes('password') ? v : v.trim()) : v;

  if (action === 'register' || action === 'resetPassword') {
    if (!isStrongPassword(body.password)) {
      const msg = 'Mật khẩu cần tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.';
      notice.textContent = msg;
      showAuthAlert(panel, msg, false);
      return;
    }
    if (body.password !== body.passwordConfirm) {
      const msg = 'Mật khẩu nhập lại không khớp.';
      notice.textContent = msg;
      showAuthAlert(panel, msg, false);
      return;
    }
  }
  if (action === 'changePassword') {
    if (!isStrongPassword(body.newPassword)) {
      const msg = 'Mật khẩu mới cần tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số.';
      notice.textContent = msg;
      showAuthAlert(panel, msg, false);
      return;
    }
    if (body.newPassword !== body.confirmPassword) {
      const msg = 'Mật khẩu nhập lại không khớp.';
      notice.textContent = msg;
      showAuthAlert(panel, msg, false);
      return;
    }
  }

  const btn = f.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  showAuthAlert(panel, '', false);
  notice.textContent = 'Đang xử lý…';
  try {
    const r = await fetch('/api/auth.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const res = await r.json();
    if (!r.ok) {
      const errMsg = res.error || 'Xác thực thất bại.';
      notice.textContent = errMsg;
      showAuthAlert(panel, errMsg, false);
      return;
    }
    if (action === 'forgotPassword') {
      const okMsg = res.message || 'Đã gửi hướng dẫn đặt lại mật khẩu.';
      notice.textContent = okMsg;
      showAuthAlert(panel, okMsg, true);
      return;
    }
    if (action === 'resetPassword') {
      pendingResetToken = '';
      authMode = 'login';
      renderAuthScreen(res.message || 'Đã đặt lại mật khẩu thành công.');
      return;
    }
    if (action === 'changePassword' || action === 'updateProfile') {
      await loadState();
      renderAccountScreen(res.message || 'Đã lưu thay đổi.');
      return;
    }
    await loadState();
    if (action === 'register' && res.verifyMailSent) {
      notice.textContent = 'Đăng ký thành công! Vui lòng kiểm tra email để xác thực tài khoản.';
    }
  } catch {
    const netMsg = 'Không kết nối được máy chủ.';
    notice.textContent = netMsg;
    showAuthAlert(panel, netMsg, false);
  } finally {
    if (btn) btn.disabled = false;
  }
});

loadState();
