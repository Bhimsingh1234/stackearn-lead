import React, {useState} from "react";
import {createRoot} from "react-dom/client";
import {Search, ExternalLink, Save, CheckCircle2, AlertCircle} from "lucide-react";
import "./style.css";

const API="https://stackearn-leads.onrender.com/api/v1";
function App(){
 const [tab,setTab]=useState(null),[industry,setIndustry]=useState("Real Estate"),[city,setCity]=useState("Jaipur"),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 async function capture(){
  setMessage("");
  const [active]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!active){setMessage("No active browser tab found.");return;}
  setTab({title:active.title||"",url:active.url||""});
 }
 async function save(){
  if(!tab?.title){setMessage("Capture the current tab first.");return;}
  setBusy(true);
  try{
   const response=await fetch(`${API}/leads/manual`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({businessName:tab.title.slice(0,180),capturedFromUrl:tab.url,website:tab.url.startsWith("http")?tab.url:undefined,industry,city,state:"Rajasthan"})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.message||"Could not save lead");
   setMessage("Lead captured successfully. Open dashboard to review it.");
  }catch(e){setMessage(`${e.message}. Confirm the API is running on port 5001.`);}
  finally{setBusy(false);}
 }
 return <div className="wrap">
  <header><b>S</b><div><strong>StackEarn Lead Finder</strong><small>Rajasthan · Research assistant</small></div></header>
  <main>
   <div className="status"><i/> Dashboard + manual capture</div>
   <h2>Research and capture a business</h2>
   <p>Use this extension while viewing a business website or public business page. Capture is user-triggered; it does not scrape pages in the background.</p>
   <button className="button secondary" onClick={capture}><Search size={15}/> Capture current tab</button>
   {tab&&<div className="captured"><b>{tab.title}</b><small>{tab.url}</small></div>}
   <label>Industry<select value={industry} onChange={e=>setIndustry(e.target.value)}><option>Real Estate</option><option>Healthcare</option><option>Education</option></select></label>
   <label>City<select value={city} onChange={e=>setCity(e.target.value)}>{["Jaipur","Ajmer","Alwar","Bharatpur","Bhilwara","Bikaner","Jodhpur","Kota","Sikar","Udaipur","Tonk"].map(c=><option key={c}>{c}</option>)}</select></label>
   <button className="button" disabled={!tab||busy} onClick={save}><Save size={15}/>{busy?"Saving...":"Save lead to dashboard"}</button>
   {message&&<div className="message"><AlertCircle size={14}/>{message}</div>}
   <a className="dashboard" href="http://localhost:5173" target="_blank">Open Lead Dashboard <ExternalLink size={13}/></a>
   <p className="foot">No API keys or database credentials are stored in this extension. Keep the local backend running to capture leads.</p>
  </main>
 </div>;
}
createRoot(document.getElementById("root")).render(<App/>);
