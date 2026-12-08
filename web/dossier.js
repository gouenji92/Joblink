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
  const response=await fetch('/api/dossier'+(id?'?application='+encodeURIComponent(id):''));
  if(!response.ok)throw Error();
  const bundle=await response.json(),encoder=new TextEncoder();
  const entries=[['CV.txt',encoder.encode('\uFEFF'+Object.entries(cvFields).map(([k,label])=>label+'\n'+bundle.cv[k]).join('\n\n'))],['Phieu_nhan_xet.txt',encoder.encode('\uFEFF'+evaluation(bundle.answers))]];
  bundle.files.forEach((file,i)=>entries.push(['Tai_lieu/'+(i+1)+'-'+file.name.replace(/[^\p{L}\p{N}._ -]/gu,'_'),Uint8Array.from(atob(file.bytes),c=>c.charCodeAt(0))]));
  downloadFile(makeZip(entries),'JobLink_Ho_so_ung_vien.zip');
 }catch{notice.textContent='Chưa tải được bộ hồ sơ.'}
}
