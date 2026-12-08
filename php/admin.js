const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const panel=document.querySelector('#admin-panel'),notice=document.querySelector('#notice');
const groups=['CSKH','Kinh doanh','Marketing','Nhân sự','Tài chính','Tuyển dụng'];
const tabs=['Hôm nay','Tất cả công việc','Ứng viên','Doanh nghiệp','Tin tuyển dụng','Ứng tuyển',...groups,'Tài khoản & Phân quyền','Gói dịch vụ','Tự động hóa'];
const roleMap={candidate:'Ứng viên / Freelancer',employer:'Nhà tuyển dụng',both:'Cả hai',admin:'Quản trị BPE'};
let tab=tabs[0],d;
const options=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
const cash=n=>n.toLocaleString('vi-VN')+' đ';
const today=()=>new Date(Date.now()+25200000).toISOString().slice(0,10);
const date=x=>x?x.split('-').reverse().join('/'):'Chưa đặt hạn';
async function api(url,body){
 const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const x=await r.json();if(!r.ok)throw Error(x.error||'Không tải được dữ liệu');return x
}
function render(){
 const map=new Map();
 function add(item,title,detail,source,kind){map.set(item,{item,title:title.slice(0,250),detail,source,kind,status:'Mới',staff:'',note:'',due:'',amount:0})}
 d.people.forEach((p,i)=>add('uv:'+p.owner+':'+Number(!!p.name)+p.interviewed,(p.name?(p.interviewed?'Rà soát hồ sơ':'Hẹn phỏng vấn'):'Nhắc hoàn thiện CV')+' · '+(p.name||p.title||'Ứng viên '+(i+1)),[p.contact,p.skills,p.title,p.interviewed?'Đã phỏng vấn':'Chưa phỏng vấn'].filter(Boolean).join(' · '),tabs[2],'Tuyển dụng'));
 d.companies.forEach(c=>add('dn:'+c.owner,'Chăm sóc · '+c.name,c.plan||'Chưa chọn gói',tabs[3],'CSKH'));
 d.jobs.forEach(j=>add('job:'+j.id+':'+j.total,(j.total?'Xem hồ sơ · ':'Tìm ứng viên · ')+j.title,[j.name,j.phone,j.email,j.place,j.trade,j.total+' hồ sơ'].filter(Boolean).join(' · '),tabs[4],'Tuyển dụng'));
 d.deals.forEach(a=>add('deal:'+a.id+':'+a.stage,a.title+' · '+(a.person||'Ứng viên'),[a.company,['Chờ xác nhận','Giữ tiền thử','Đã hoàn thành','Đã nghiệm thu','Đã giải ngân thử'][a.stage]].filter(Boolean).join(' · '),tabs[5],'Tuyển dụng'));
 for(const x of [...d.logs].reverse())if(map.has(x.item)||x.item.startsWith('manual:'))map.set(x.item,{...map.get(x.item),...x});
 const all=[...map.values()].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 const now=all.filter(x=>x.status!=='Đã xong'&&(!x.due||x.due<=today()));
 const list=tab===tabs[0]?now:tab===tabs[1]?all:all.filter(x=>x.source===tab||x.kind===tab);
 function editor(x){
 const h=d.logs.filter(y=>y.item===x.item);
 return `<form class="opform" data-item="${esc(x.item)}"><label>Công việc<input name="title" required maxlength="250" value="${esc(x.title)}"></label><label>Nhóm<select name="kind">${options(groups,x.kind)}</select></label><label>Phụ trách<input name="staff" maxlength="100" value="${esc(x.staff)}"></label><label>Hạn xử lý<input type="date" name="due" value="${esc(x.due)}"></label><label>Trạng thái<select name="status">${options(['Mới','Đang xử lý','Đã xong'],x.status)}</select></label><label>Giá trị theo dõi (đ)<input name="amount" type="number" min="0" value="${x.amount}"></label><label>Ghi chú / lần liên hệ tiếp theo<textarea name="note" maxlength="1200">${esc(x.note)}</textarea></label><button class="primary">Lưu công việc</button></form>${h.map(y=>'<p>'+new Date(y.stamp).toLocaleString('vi-VN')+' · '+esc(y.staff)+' · '+esc(y.status)+' · '+esc(y.note)+'</p>').join('')}`
 }
 let content='';
 if(tab==='Tài khoản & Phân quyền')content=(d.users||[]).map(u=>`<form class="card" data-user="${esc(u.id)}"><strong>${esc(u.name)}</strong> · ${esc(u.email)} (${u.email_verified?'Đã xác thực':'Chưa xác thực'})<div class="meta">${esc(u.headline||'Chưa cập nhật chuyên môn')}${u.location?' · '+esc(u.location):''}</div><label>Vai trò<select name="role">${Object.entries(roleMap).map(([k,l])=>`<option value="${k}" ${u.role===k?'selected':''}>${esc(l)}</option>`).join('')}</select></label><label>Trạng thái<select name="status"><option value="active" ${u.status!=='locked'?'selected':''}>Đang hoạt động</option><option value="locked" ${u.status==='locked'?'selected':''}>Tạm khóa</option></select></label><button class="primary">Lưu phân quyền</button></form>`).join('')||'<p>Chưa có tài khoản nào.</p>';
 else if(tab==='Gói dịch vụ')content=d.companies.map(c=>`<form data-company="${esc(c.owner)}"><label>${esc(c.name)}<select name="plan"><option value="">Chưa có gói</option>${options(d.plans.map(p=>p.name),c.plan==='Trải nghiệm'?'Miễn phí':c.plan)}</select></label><button>Cập nhật gói</button></form>`).join('')+'<h3>Lịch sử điều chỉnh</h3>'+d.events.map(x=>'<p>'+esc(x.company)+' · '+esc(x.previous_plan||'Chưa chọn')+' → '+esc(x.next_plan||'Chưa chọn')+' · '+new Date(x.created).toLocaleString('vi-VN')+'</p>').join('');
 else if(tab==='Tự động hóa')content=`<article class="card"><h3>Quy tắc tạo việc khi tải dữ liệu</h3><p>Ứng viên thiếu CV → nhắc hoàn thiện. Có CV → hẹn phỏng vấn hoặc rà soát hồ sơ.</p><p>Doanh nghiệp đăng ký → chăm sóc. Tin chưa có hồ sơ → tìm ứng viên. Có hồ sơ mới → xem xét.</p><p>Việc đến hạn, quá hạn hoặc chưa đặt hạn xuất hiện trong Hôm nay. Khi đổi giai đoạn ứng tuyển, hệ thống tạo việc mới.</p><p>AI phỏng vấn · ${d.ai?'Đã cấu hình khóa':'Chưa cấu hình khóa'}. Nhân viên chủ động liên hệ khách hàng. Hệ thống chưa tự gửi tin.</p></article>`;
 else content=`<details class="oprow"><summary>＋ Thêm công việc</summary>${editor({item:'manual:'+crypto.randomUUID(),title:'',staff:'',kind:groups.includes(tab)?tab:'CSKH',due:today(),note:'',amount:0})}</details>
 ${tab==='Tài chính'?'<p>Tổng giá trị theo dõi · '+cash(list.reduce((n,x)=>n+x.amount,0))+' (nhập tay, chưa xác nhận thanh toán)</p>':''}
 <input id="lookup" type="search" placeholder="Tìm theo tên, người phụ trách, ghi chú…" aria-label="Tìm công việc">
 ${list.map(x=>`<details class="oprow record"><summary><b>${esc(x.title)}</b><span>${esc(x.status)} · ${esc(x.staff||'Chưa phân công')} · ${date(x.due)}</span></summary><p>${esc(x.detail||x.kind)}</p>${editor(x)}</details>`).join('')}<p id="empty" ${list.length?'hidden':''}>Không có công việc phù hợp.</p>`;
 panel.innerHTML=`<div class="opstats">${[[tabs[0],now.length],[tabs[2],d.people.length],[tabs[3],d.companies.length],[tabs[4],d.jobs.length]].map(([t,n])=>`<button data-tab="${t}">${t}<strong>${n}</strong></button>`).join('')}</div><div class="oplayout"><aside>${tabs.map(t=>`<button data-tab="${t}" class="${t===tab?'primary':''}">${t}</button>`).join('')}</aside><section><h2>${tab}</h2>${content}</section></div>`;
 const q=panel.querySelector('#lookup');if(q)q.oninput=()=>{let n=0;panel.querySelectorAll('.record').forEach((r,i)=>{r.hidden=!JSON.stringify(list[i]).toLowerCase().includes(q.value.trim().toLowerCase());if(!r.hidden)n++});panel.querySelector('#empty').hidden=!!n}
}
panel.onclick=e=>{const b=e.target.closest('[data-tab]');if(b){tab=b.dataset.tab;notice.textContent='';render()}};
async function refresh(){d=await api('/api/admin.php');render()}
panel.onsubmit=async e=>{
 e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f)),b=f.querySelector('button');b.disabled=true;
 try{
 if(f.dataset.user){if(!confirm('Xác nhận cập nhật vai trò / trạng thái tài khoản?'))return;await api('/api/state.php',{action:'adminUser',payload:{userId:f.dataset.user,role:v.role,status:v.status}})}
 else if(f.dataset.company){if(!confirm('Xác nhận điều chỉnh gói?'))return;await api('/api/state.php',{action:'adminPlan',payload:{company:f.dataset.company,plan:v.plan||null}})}
 else await api('/api/admin.php',{...v,item:f.dataset.item,amount:Number(v.amount)});
 await refresh();notice.textContent='Đã lưu thay đổi.';
 }catch(err){notice.textContent=err.message}finally{b.disabled=false}
};
refresh().catch(e=>panel.textContent=e.message);
