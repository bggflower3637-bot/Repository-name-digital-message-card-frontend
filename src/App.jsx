import {ClassicReturn} from './ClassicPurchase';
import React from "react";
import SimpleStudio from "./SimpleStudio";
import RecipientCard from "./GiftCard";
import CheckoutReturn from "./CheckoutReturn";
import DoorDashOrders from "./DoorDashOrders";
const Owner=React.lazy(()=>import("./Owner"));
const API_BASE=process.env.REACT_APP_API_BASE||process.env.REACT_APP_API_URL||(process.env.NODE_ENV==="development"?"/api":"https://digital-message-card-server.onrender.com");
export default function App(){
 const path=window.location.pathname;
 if(path==="/owner"||path==="/owner/")return <React.Suspense fallback={<p>Loading…</p>}><Owner apiBase={API_BASE}/></React.Suspense>;
 if(path==="/doordash-orders")return <DoorDashOrders apiBase={API_BASE}/>;
 if(["/card","/sample-card"].includes(path))return <RecipientCard apiBase={API_BASE}/>;
 if(["/success","/cancel"].includes(path))return ["classic","photo","singing"].includes(new URLSearchParams(window.location.search).get("flow"))?<ClassicReturn apiBase={API_BASE}/>:<CheckoutReturn apiBase={API_BASE} enabled={false}/>;
 return <SimpleStudio allowKpopCheckout apiBase={API_BASE} assistantV1={new URLSearchParams(window.location.search).get("assistant")!=="control"}/>;
}
