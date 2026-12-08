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
 const response=await fetch('/api/state',init);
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
loadState();
