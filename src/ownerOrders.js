import {zipSync,strToU8} from 'fflate';

// Normalize TextEncoder output to the same realm as the ZIP writer.
const bytes=text=>new Uint8Array(strToU8(text));
export const statuses={paid:'결제 완료',refunded:'환불',external_verified:'매장 확인',external_pending:'매장 확인 대기',
 pending:'대기',completed:'제작 완료',queued:'제작 대기',processing:'제작 중',error:'오류',interrupted:'중단',rejected:'반려',approved:'승인',
 confirmation_needed:'이메일 발송 확인 필요',emailed:'이메일 발송',email_pending:'이메일 대기',link_ready:'공유 링크 준비',none:'전달 기록 없음'};
export function dateKey(value){
 const d=new Date(value);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function money(row){
 return row.amount==null?'매장 결제':new Intl.NumberFormat('en-US',{style:'currency',currency:row.currency}).format(row.amount/100);
}
export function filterOrders(rows,{query='',buyer='',from='',to=''}){
 const text=query.toLowerCase().trim(),number=text.replace(/\D/g,'');
 return rows.filter(r=>{
  const date=dateKey(r.createdAt);
  if(buyer&&r.email.toLowerCase()!==buyer.toLowerCase()||from&&date<from||to&&date>to)return false;
  return !text||r.email.toLowerCase().includes(text)||r.reference.toLowerCase().includes(text)||
   (number&&/^[+\d\s().-]+$/.test(text)&&[r.buyer,r.recipient].some(c=>c?.phone.includes(number)));
 });
}
const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export function workbook(orders){
 const rows=[['주문일 (현지)','주문번호','채널','상품','구매자 이메일','구매자 번호','주문 지원 동의','저장일','받는 분 번호','전달 지원 허락','저장일','금액','결제','제작','전달'],
  ...orders.map(r=>[dateKey(r.createdAt),r.reference,r.channel,r.product,r.email,r.buyer?.phone,r.buyer?'본인 동의':'저장 안 함',r.buyer&&dateKey(r.buyer.savedAt),
   r.recipient?.phone,r.recipient?'구매자가 허락 확인':'저장 안 함',r.recipient&&dateKey(r.recipient.savedAt),money(r),...[r.payment,r.production,r.delivery].map(s=>statuses[s]||s)])];
 // Only string cells, including phone numbers and untrusted order references.
 const sheet=rows.map(row=>'<row>'+row.map(v=>'<c t="inlineStr"><is><t>'+xml(v)+'</t></is></c>').join('')+'</row>').join('');
 const ns='http://schemas.openxmlformats.org/',main=ns+'spreadsheetml/2006/main',rel=ns+'officeDocument/2006/relationships';
 const relationships=(type,target)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
 return zipSync({
  '[Content_Types].xml':bytes('<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
  '_rels/.rels':bytes(relationships('officeDocument','xl/workbook.xml')),
  'xl/workbook.xml':bytes('<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="DMC" sheetId="1" r:id="rId1"/></sheets></workbook>'),
  'xl/_rels/workbook.xml.rels':bytes(relationships('worksheet','worksheets/sheet1.xml')),
  'xl/worksheets/sheet1.xml':bytes('<worksheet xmlns="'+main+'"><cols><col min="1" max="15" width="23" customWidth="1"/></cols><sheetData>'+sheet+'</sheetData></worksheet>')
 });
}
export function downloadOrders(rows){
 const url=URL.createObjectURL(new Blob([workbook(rows)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const a=document.createElement('a');a.href=url;a.download='DMC-orders-'+dateKey(Date.now())+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
