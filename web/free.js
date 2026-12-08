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
