import React,{useEffect,useRef,useState} from 'react';
import {dateKey,downloadOrders,filterOrders,money,statuses} from './ownerOrders';
import './Owner.css';

function Contact({record,label}){
 return <div className="own-contact"><small>{label}</small><strong>{record?.phone||'저장 안 함'}</strong>
  {record&&<small>{record.consent==='buyer_opt_in'?'본인 동의 · 주문 문의':'구매자가 허락 확인 · 전달 지원'} · {dateKey(record.savedAt)}</small>}
 </div>;
}
export function Decision({row,busy,decide}){
 const [note,setNote]=useState('');
 const r=row.review,p=r.proposal;
 const [confirm,setConfirm]=useState(false);
 const choose=action=>{setConfirm(false);decide(row.reference,{action,note:note.trim(),version:r.version,proposalId:p?.id})};
 const disabled=busy||!note.trim();
 return <details className="own-review">
  <summary>제작 복구 및 환불 검토 · {r.state}</summary>
  <p>제작 단계 {r.step} · 공급사 {r.provider}</p>
  <p>검토 사유 {r.reason} · 상태 버전 {r.version}</p>
  {r.decision&&<p>최근 결정 {r.decision.action} · {r.decision.note}</p>}
  {r.refund&&<p>환불 상태 {r.refund}</p>}
  {p&&<p>원 결제 전액 환불 제안 · {p.currency.toUpperCase()} {(p.amount/100).toFixed(2)}</p>}
  {!r.locked&&['error','interrupted'].includes(row.production)&&<>
   <label>결정 근거<input value={note} maxLength={400} onChange={e=>{setNote(e.target.value);setConfirm(false)}}/></label>
   <button disabled={disabled} onClick={()=>choose('resume')}>제작 재개</button>
   <button disabled={disabled} onClick={()=>choose('hold')}>검토 유지</button>
   <button disabled={disabled} onClick={()=>choose('decline')}>환불 반려</button>
   {p&&(confirm?<><p>이 주문의 제작과 전달을 중지하고 전액 환불을 승인하시겠습니까?</p>
     <button disabled={disabled} onClick={()=>choose('approve')}>전액 환불 최종 승인</button>
     <button disabled={busy} onClick={()=>setConfirm(false)}>취소</button></>:
    <button disabled={disabled} onClick={()=>setConfirm(true)}>환불 승인</button>)}
  </>}
 </details>;
}
const attentionLabels={email:'이메일 발송 결과 확인 필요',production:'제작 중단 확인 필요',late:'결제 후 15분 경과 · 제작 상태 확인',refund:'환불 상태 확인 필요'};
function Costs({row:r,busy,decide}){
 const c=r.costs;
 const total=c?c.provider+c.fees+c.other:null;
 const revenue=r.payment==='refunded'?0:r.amount;
 return <details>
  <summary>{c?'비용 $'+(total/100).toFixed(2)+' · 차액 $'+((revenue-total)/100).toFixed(2)+(total>revenue/2?' · 비용 50% 초과':''):'비용 미입력'}</summary>
  <form key={c?.version||0} onSubmit={e=>{
   e.preventDefault();
   const data=new FormData(e.currentTarget);
   const cents=name=>Math.round(Number(data.get(name))*100);
   decide(r.recordId,{action:'record_costs',version:c?.version||0,provider:cents('provider'),fees:cents('fees'),other:cents('other')});
  }}>
  <p>청구 내역 기준으로 직접 입력하세요. 재시도 비용도 포함합니다.</p>
  {Object.entries({provider:'제작·AI',fees:'결제 수수료',other:'보관·전송·기타'}).map(([name,label])=><label key={name}>{label} USD <input type="number" name={name} min="0" max="10000" step="0.01" required defaultValue={c?(c[name]/100).toFixed(2):''}/></label>)}
  <button disabled={busy}>비용 저장</button></form>
 </details>;
}
const reviewNeeded=r=>!!r.attention||(r.review||r.supportRequestedAt)&&r.payment==='paid'&&['error','interrupted'].includes(r.production);
function Orders({rows,reload,busy,decide}){
 const [query,setQuery]=useState(''),[buyer,setBuyer]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[page,setPage]=useState(0);
 const filtered=filterOrders(rows,{query,buyer,from,to});
 const requests=filtered.filter(reviewNeeded);
 const support=filtered.filter(r=>r.supportRequestedAt&&reviewNeeded(r));
 const totals=new Map();
 for(const row of filtered){
  if(!row.recordId||row.currency!=='usd'||!Number.isSafeInteger(row.amount))continue;
  const item=totals.get(row.product)||{entered:0,count:0,cost:0,net:0};
  item.count++;
  if(row.costs){
   item.entered++;
   item.cost+=row.costs.provider+row.costs.fees+row.costs.other;
   item.net+=row.payment==='refunded'?0:row.amount;
  }
  totals.set(row.product,item);
 }
 const matches=[...requests,...filtered.filter(r=>!reviewNeeded(r))];
 const last=Math.max(0,Math.ceil(matches.length/20)-1),current=Math.min(last,page);
 function select(email=''){setBuyer(email);setQuery('');setFrom('');setTo('');setPage(0);}
 return <>
  <div className="own-heading"><h1>고객 주문 <small>{matches.length}건</small></h1>
   <div><button disabled={busy} onClick={reload}>{busy?'조회 중…':'새로고침'}</button>
   <button className="own-primary" disabled={!matches.length} onClick={()=>{if(window.confirm('현재 조회한 '+matches.length+'건의 개인정보가 엑셀에 포함됩니다. 개인 기기에 저장하시겠습니까?'))downloadOrders(matches);}}>엑셀 다운로드</button></div>
  </div>
  {rows.some(r=>r.attention)&&<p role="alert">확인할 주문 {rows.filter(r=>r.attention).length}건 · 전체 목록 기준 <button onClick={()=>select()}>필터 해제</button></p>}
  <div className="own-filters">
   <label>주문 검색<input type="search" placeholder="이메일, 전화번호, 주문번호" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
   <label>시작일<input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}}/></label>
   <label>종료일<input type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(0);}}/></label>
   <button onClick={()=>select()}>전체 보기</button>
  </div>
  {buyer&&<p className="own-history">구매 이력 · {buyer}</p>}
 {totals.size>0&&<details><summary>상품별 비용 및 차액 · 조회 기준</summary>
  <p>비용을 입력한 주문만 합산합니다. 미입력 주문은 비용 0으로 계산하지 않습니다.</p>
  {[...totals].map(([product,v])=><p key={product}>{product} · 입력 {v.entered}/{v.count}건 {v.entered>0&&<>· 매출 ${(v.net/100).toFixed(2)} · 비용 ${(v.cost/100).toFixed(2)} · 차액 ${((v.net-v.cost)/100).toFixed(2)}</>}</p>)}
 </details>}
 {support.length>0&&<p className="own-history">고객 검토 요청 {support.length}건 · 제작 및 결제 내역을 확인한 뒤 구매자에게 안내해 주세요.</p>}
  <p>기기 현지 시간 기준입니다. 전화번호는 각 저장 목적에 한해 사용하세요. 링크 준비는 문자 전송 완료를 의미하지 않습니다.</p>
  {!matches.length&&<div className="own-empty">{from&&to&&from>to?'종료일을 시작일 이후로 설정해 주세요.':'표시할 주문이 없습니다.'}</div>}
  {matches.slice(current*20,current*20+20).map(r=><article key={r.recordId||r.reference}>
   {r.attention&&<strong>{attentionLabels[r.attention]}</strong>}
   {r.deliveryJob&&<button disabled={busy} onClick={()=>{if(window.confirm('메일 공급자 발송 기록에서 이 주문의 정상 발송을 확인했습니까? 확인한 경우에만 발송 완료로 기록합니다. 새 이메일은 보내지 않습니다.'))decide(r.recordId,{action:'confirm_receipt',jobId:r.deliveryJob,verified:true})}}>발송 증빙 확인 후 완료 처리</button>}
   {r.review&&<Decision key={r.reference+'-'+r.review.version} row={r} busy={busy} decide={decide}/>}
   {reviewNeeded(r)&&r.supportRequestedAt&&<strong>제작 중단 확인 필요 · {new Date(r.supportRequestedAt).toLocaleString('ko-KR')}</strong>}
   <header><strong>{r.product} · {money(r)}</strong><span>{statuses[r.payment]||r.payment}</span>
    <small>{new Date(r.createdAt).toLocaleString('ko-KR')} · {r.channel} · {r.reference}</small></header>
   <div className="own-grid">
    <div><small>구매자 이메일</small><strong>{r.email||'등록 안 함'}</strong>
     {r.email&&<button onClick={()=>select(r.email)}>이 고객의 구매 이력</button>}</div>
    <Contact label="구매자 전화번호" record={r.buyer}/>
    <Contact label="받는 분 전화번호" record={r.recipient}/>
   </div>
   {r.recordId&&<Costs row={r} busy={busy} decide={decide}/>}
   <footer>{statuses[r.production]||r.production} · {statuses[r.delivery]||r.delivery}</footer>
  </article>)}
  {last>0&&<nav><button disabled={!current} onClick={()=>setPage(current-1)}>이전</button> {current+1} / {last+1} <button disabled={current===last} onClick={()=>setPage(current+1)}>다음</button></nav>}
 </>;
}
export default function Owner({apiBase}){
 const [email,setEmail]=useState(''),[code,setCode]=useState(''),[challenge,setChallenge]=useState('');
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const session=useRef(''),timer=useRef(),version=useRef(0);
 async function api(path,body,token=session.current){
  const r=await fetch(apiBase+'/owner/'+path,{method:body?'POST':'GET',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',
   headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
   body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error(String(r.status));
  return r.status===204?null:r.json();
 }
 function logout(message=''){
  const key=session.current;session.current='';version.current++;clearTimeout(timer.current);
  setRows(null);setChallenge('');setEmail('');setCode('');setBusy(false);setError(message);
  if(key)api('logout',{},key).catch(()=>{});
 }
 useEffect(()=>{
  const leave=()=>logout();
  const title=document.title;document.title='DMC · 고객 관리';
  window.addEventListener('pagehide',leave);
  return ()=>{window.removeEventListener('pagehide',leave);document.title=title;clearTimeout(timer.current);version.current++;};
 },[]);
 async function run(event){
  event?.preventDefault();
  if(busy)return;
  const id=++version.current;
  setBusy(true);setError('');
  try{
   if(!session.current&&!challenge){
    const result=await api('code',{email});
    if(id===version.current)setChallenge(result.challenge);
    return;
   }
   if(!session.current){
    const result=await api('login',{challenge,code});
    if(id!==version.current)return;
    session.current=result.token;setCode('');setChallenge('');setEmail('');
    timer.current=setTimeout(()=>logout('세션이 만료되었습니다. 다시 로그인해 주세요.'),result.expiresIn);
   }
   const result=await api('orders');
   if(id===version.current)setRows(result.orders);
  }catch(e){
   if(id!==version.current)return;
   if(session.current)logout('주문을 불러올 수 없습니다. 다시 로그인해 주세요.');
   else setError(e.message==='401'?'인증번호가 잘못되었거나 만료됐습니다.':'지금 로그인할 수 없습니다. 잠시 후 다시 시도하세요.');
  }finally{if(id===version.current)setBusy(false);}
 }
 useEffect(()=>{
  if(!rows||busy)return;
  const id=version.current;
  const timer=setInterval(async()=>{
   try{
    const updated=await api('orders');
    if(id===version.current){setRows(updated.orders);setError(previous=>previous.startsWith('자동 조회 실패')?'':previous);}
   }catch(e){
    if(id!==version.current)return;
    if(e.message==='401')logout('다시 로그인해 주세요.');
    else setError('자동 조회 실패 · 새로고침해 주세요.');
   }
  },60000);
  return()=>clearInterval(timer);
 },[rows,busy]);
 async function decide(order,decision){
  if(busy||!session.current)return;
  const id=++version.current;
  setBusy(true);setError('');
  try{
   const result=await api('orders/'+encodeURIComponent(order)+(['confirm_receipt','record_costs'].includes(decision.action)?'/operations':'/decision'),decision);
   if(id===version.current)setRows(result.orders);
  }catch(e){
   if(id!==version.current)return;
   if(e.message==='401')return logout('다시 로그인해 주세요.');
   setError(e.message==='409'?'주문 상태가 바뀌었습니다. 최신 기록을 다시 확인하세요.':'결정 결과를 확인할 수 없습니다. 새로고침 후 확인하세요.');
   try{const latest=await api('orders');if(id===version.current)setRows(latest.orders)}catch{}
  }finally{if(id===version.current)setBusy(false)}
 }
 return <main className="own" lang="ko"><div className="own-wrap">
  <header className="own-bar"><b>DMC <span>OWNER</span></b>{rows&&<button onClick={()=>logout()}>로그아웃</button>}</header>
  {rows&&error&&<p role="alert">{error}</p>}
  {rows?<Orders decide={decide} rows={rows} reload={run} busy={busy}/>:<form onSubmit={run}>
   <h1>고객 관리</h1>
   {challenge?<><p>등록된 주소로 받은 인증번호를 5분 안에 입력하세요. 재요청은 1분 후 가능합니다.</p>
    <label>인증번호<input required autoFocus type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} value={code} onChange={e=>setCode(e.target.value)}/></label></>:
    <><p>사장님 전용 페이지입니다. 등록된 이메일로만 인증번호를 보냅니다.</p>
    <label>이메일<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label></>}
   <button className="own-primary" disabled={busy}>{busy?'확인 중…':challenge?'로그인':'인증번호 받기'}</button>
   {challenge&&<button type="button" disabled={busy} onClick={()=>{setChallenge('');setCode('');setError('');}}>이메일 입력으로 돌아가기</button>}
   {error&&<p role="alert">{error}</p>}
   <small>로그인 후 15분이 지나면 자동으로 로그아웃됩니다.</small>
  </form>}
 </div></main>;
}
