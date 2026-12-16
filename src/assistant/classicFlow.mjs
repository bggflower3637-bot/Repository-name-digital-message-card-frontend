// The Classic app is the authority for stages and legal navigation.
// These actions only focus existing UI. They never approve or generate anything.
export function classicFlow({choosing=false,editing=false,draft=false,complete=false,detailsReady=false,submitted=false}={}) {
 const stage=submitted?'order_status':choosing?'choose':complete?'production_review':draft&&!editing?'message_review':'story';
 const targets=stage==='story'?{message:'.card-concierge'}:stage==='message_review'?{message:'#message-review-content',music:'.simple-atmosphere',review:detailsReady?'#production-review-action':'#card-request-details'}:stage==='production_review'?{message:'#message-review-content',music:'.simple-atmosphere',review:'#message-preview'}:{};
 const nextTarget=stage==='story'?'message':['message_review','production_review'].includes(stage)?'review':'';
 const nextControl=stage==='story'?'story':stage==='message_review'?(detailsReady?'production_details_review':'contacts'):stage==='production_review'?'message_preview':'';
 return {stage,targets,nextTarget,nextControl};
}
export function createClassicMover({getFlow,find,move,wait=ms=>new Promise(r=>setTimeout(r,ms))}) {
 let sequence=0;
 return async target=>{
  const id=++sequence,flow=getFlow(),selector=flow.targets[target];if(!selector)return false;
  const node=find(selector);if(!node||!node.isConnected||node.closest('[hidden]'))return false;
  const rect=node.getBoundingClientRect();if(!rect.width||!rect.height)return false;
  move(node);await wait(950);
  if(id!==sequence||getFlow().stage!==flow.stage||getFlow().targets[target]!==selector||!node.isConnected)return false;
  const arrived=node.getBoundingClientRect();return arrived.width>0&&arrived.height>0&&arrived.bottom>0&&arrived.top<window.innerHeight;
 };
}
