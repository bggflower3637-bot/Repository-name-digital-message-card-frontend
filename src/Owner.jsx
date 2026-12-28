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
const reviewNeeded=r=>(r.review||r.supportRequestedAt)&&r.payment==='paid'&&['error','interrupted'].includes(r.production);
function Orders({rows,reload,busy,decide}){
 const [query,setQuery]=useState(''),[buyer,setBuyer]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[page,setPage]=useState(0);
 const filtered=filterOrders(rows,{query,buyer,from,to});
 const requests=filtered.filter(reviewNeeded);
 const matches=[...requests,...filtered.filter(r=>!reviewNeeded(r))];
 const last=Math.max(0,Math.ceil(matches.length/20)-1),current=Math.min(last,page);
 function select(email=''){setBuyer(email);setQuery('');setFrom('');setTo('');setPage(0);}
 return <>
  <div className="own-heading"><h1>고객 주문 <small>{matches.length}건</small></h1>
   <div><button disabled={busy} onClick={reload}>{busy?'조회 중…':'새로고침'}</button>
   <button className="own-primary" disabled={!matches.length} onClick={()=>{if(window.confirm('현재 조회한 '+matches.length+'건의 개인정보가 엑셀에 포함됩니다. 개인 기기에 저장하시겠습니까?'))downloadOrders(matches);}}>엑셀 다운로드</button></div>
  </div>
  <div className="own-filters">
   <label>주문 검색<input type="search" placeholder="이메일, 전화번호, 주문번호" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
   <label>시작일<input type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}}/></label>
   <label>종료일<input type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(0);}}/></label>
   <button onClick={()=>select()}>전체 보기</button>
  </div>
  {buyer&&<p className="own-history">구매 이력 · {buyer}</p>}
 {requests.length>0&&<p className="own-history">고객 검토 요청 {requests.length}건 · 제작 및 결제 내역을 확인한 뒤 구매자에게 안내해 주세요.</p>}
  <p>기기 현지 시간 기준입니다. 전화번호는 각 저장 목적에 한해 사용하세요. 링크 준비는 문자 전송 완료를 의미하지 않습니다.</p>
  {!matches.length&&<div className="own-empty">{from&&to&&from>to?'종료일을 시작일 이후로 설정해 주세요.':'표시할 주문이 없습니다.'}</div>}
  {matches.slice(current*20,current*20+20).map((r,i)=><article key={r.reference+i}>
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
 async function decide(order,decision){
  if(busy||!session.current)return;
  const id=++version.current;
  setBusy(true);setError('');
  try{
   const result=await api('orders/'+encodeURIComponent(order)+'/decision',decision);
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
