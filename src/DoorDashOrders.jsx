import React,{useEffect,useState} from "react";
import BrandLogo from "./BrandLogo";
import "./SimpleStudio.css";
import "./WatercolorTheme.css";

function RequestDetails({item,apiBase,accessKey,onChanged}){
 const [remakeCostConfirmed,setRemakeCostConfirmed]=useState(false);
 const [reference,setReference]=useState(""),[confirmed,setConfirmed]=useState(false),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[photo,setPhoto]=useState("");
 useEffect(()=>{if(!item.hasPhoto)return;let cancelled=false,url;const controller=new AbortController();fetch(apiBase+"/admin/doordash-submissions/"+item.orderId+"/photo",{headers:{Authorization:"Bearer "+accessKey},signal:controller.signal,cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.blob();}).then(blob=>{if(!cancelled){url=URL.createObjectURL(blob);setPhoto(url);}}).catch(()=>{if(!cancelled)setError("사진을 불러오지 못했습니다. 새로고침 후 다시 확인해 주세요.");});return()=>{cancelled=true;controller.abort();if(url)URL.revokeObjectURL(url);};},[apiBase,accessKey,item.orderId,item.hasPhoto]);
 async function act(action){
  setBusy(true);setError("");try{const r=await fetch(apiBase+"/admin/doordash-submissions/"+item.orderId+"/"+action,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+accessKey},body:JSON.stringify(action==="approve"?{verifiedReference:reference,orderConfirmed:confirmed,authorizeGeneration:confirmed,additionalCostConfirmed:remakeCostConfirmed}:{reason})});const data=await r.json();if(!r.ok)throw Error(data.error||"처리하지 못했습니다.");onChanged();}catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <section className="simple-review" aria-label="접수 상세">
  <h2>{item.orderReference}</h2><p>{item.customerName} · {item.mode==="photo"?"말하는 사진":"일반 메시지"} · {item.intakeStatus}</p>
  {item.duplicateReference&&<p role="alert">같은 주문번호의 다른 접수가 있습니다. 중복 제작하지 않도록 확인해 주세요.</p>}
  <p>보내는 분: {item.senderName} / 받는 분: {item.recipientName}</p><p>전달 이메일: {item.email}</p>{item.contactPhone&&<p>연락용 전화번호: {item.contactPhone} · 문자 발송 없음</p>}
  <h3>사연</h3><p style={{whiteSpace:"pre-wrap"}}>{item.story||"별도 사연 없음"}</p>
  <h3>카드 안쪽 문구</h3><blockquote style={{whiteSpace:"pre-wrap"}}>{item.card?.message}</blockquote><h3>영상에서 읽을 문구</h3><p style={{whiteSpace:"pre-wrap"}}>{item.script}</p>
  <p>표지: {item.card?.id} · 제목: {item.card?.title}</p><p>음악: {item.musicEnabled?item.tone:"없음"} · 배경: {item.backgroundId} · 목소리: {item.voiceStyle}</p>
  {photo&&<img src={photo} alt="고객이 제출한 비공개 사진" style={{maxWidth:240,maxHeight:300,objectFit:"contain"}}/>}
  {item.intakeStatus==="pending"?<><p>주문을 받은 플랫폼의 관리자 화면에서 주문번호, 고객 이름, 구매한 카드 종류와 결제·취소 상태를 직접 대조해 주세요. 승인하면 유료 제작이 시작됩니다.</p>
   <label className="field">확인한 주문번호<input value={reference} onChange={e=>setReference(e.target.value)} maxLength={100}/></label>
   <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>실제 주문과 제출 내용을 확인했으며 이 카드의 제작을 승인합니다.</label>
   {!item.productionApproved&&<p role="alert">고객의 최종 제작 승인이 필요합니다. 승인된 내용으로 다시 접수해 주세요.</p>}{item.additionalCostRequired&&<label><input type="checkbox" checked={remakeCostConfirmed} onChange={e=>setRemakeCostConfirmed(e.target.checked)}/>고객과 재제작 추가 비용을 확인했습니다.</label>}
   <p><button className="primary-button" disabled={busy||!item.productionApproved||item.additionalCostRequired&&!remakeCostConfirmed||!confirmed||!reference.trim()||(item.hasPhoto&&!photo)} onClick={()=>act("approve")}>주문 확인 완료 · 카드 제작 시작</button></p>
   <label className="field">접수 반려 사유 (고객에게 표시)<textarea value={reason} maxLength={300} onChange={e=>setReason(e.target.value)}/></label>
   <button type="button" disabled={busy||!reason.trim()} onClick={()=>act("reject")}>제작하지 않고 반려</button>
  </>:<p>제작 상태: {item.productionStatus||"없음"} · 이메일 {item.emailSent?"전달 완료":"아직 전달 전"}</p>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
export default function DoorDashOrders({apiBase}){
 const [keyInput,setKeyInput]=useState(""),[accessKey,setAccessKey]=useState(""),[items,setItems]=useState([]),[selected,setSelected]=useState(null),[status,setStatus]=useState("pending"),[error,setError]=useState(""),[loading,setLoading]=useState(false),[version,setVersion]=useState(0);
 useEffect(()=>{if(!accessKey)return;let cancelled=false;const controller=new AbortController();setLoading(true);setError("");fetch(apiBase+"/admin/doordash-submissions?status="+status,{headers:{Authorization:"Bearer "+accessKey},cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok)throw Error(r.status===404?"관리자 접속키를 확인해 주세요.":"접수 목록을 불러오지 못했습니다.");return r.json();}).then(data=>{if(!cancelled)setItems(data.items);}).catch(e=>{if(!cancelled)setError(e.message);}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;controller.abort();};},[apiBase,accessKey,status,version]);
 return <div className="simple-app"><header className="simple-header"><BrandLogo/><span>카드 접수 관리</span></header><main className="simple-main"><section className="simple-create"><h1>주문 확인 후 카드 제작</h1><p>앱 결제는 받지 않습니다. 접수된 주문을 직접 확인한 뒤 제작을 승인해 주세요.</p>
  {!accessKey?<form onSubmit={e=>{e.preventDefault();setAccessKey(keyInput.trim());setKeyInput("");}}><label className="field">관리자 접속키<input type="password" value={keyInput} onChange={e=>setKeyInput(e.target.value)} autoComplete="off" required/></label><button className="primary-button">접수 목록 열기</button></form>:<><button onClick={()=>{setAccessKey("");setItems([]);setSelected(null);}}>관리 종료</button><label className="field">접수 상태<select value={status} onChange={e=>{setStatus(e.target.value);setSelected(null);}}><option value="pending">주문 확인 대기</option><option value="approved">제작 승인</option><option value="rejected">반려</option></select></label><button onClick={()=>{setVersion(v=>v+1);setSelected(null);}}>새로고침</button>{loading?<p>접수 목록을 확인하고 있습니다…</p>:<><p>{items.length}건</p><div className="simple-paths">{items.map(item=><button key={item.orderId} onClick={()=>setSelected(item)}><h3>{item.orderReference}</h3><p>{item.customerName} · {item.mode==="photo"?"말하는 사진":"일반 메시지"}</p><p>{new Date(item.createdAt).toLocaleString()}</p></button>)}</div></>}{selected&&<RequestDetails key={selected.orderId} item={selected} apiBase={apiBase} accessKey={accessKey} onChanged={()=>{setSelected(null);setVersion(v=>v+1);}}/>}</>}
  {error&&<p role="alert">{error}</p>}
 </section></main></div>;
}
