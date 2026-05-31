import { useState, useEffect, useCallback, useRef } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

// ─── Constants ────────────────────────────────────────────────────────────────
const APP_VERSION = "v2.0";
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MO_IDX = m => MONTHS.indexOf(m);
const fmt = (n,d=2) => Number(n||0).toLocaleString("en",{minimumFractionDigits:d,maximumFractionDigits:d});
const FX_DEFAULT = 3.0;
const USERS_KEY = "mf_users";
const SESSION_KEY = "mf_session";

// ─── Colors ───────────────────────────────────────────────────────────────────
const C = {
  bg:"#0a0c10", card:"#12151c", card2:"#181c26", border:"#1e2330",
  accent:"#6ee7b7", blue:"#38bdf8", purple:"#a78bfa", orange:"#f59e0b",
  red:"#f87171", green:"#34d399", muted:"#4b5563", text:"#f1f5f9", white:"#fff",
};
const CAT_COL = {permanent:"#38bdf8","6m":"#6ee7b7","13m":"#a78bfa",long:"#f59e0b"};
const burdenColor = p => {
  if(p<=25)return{bg:"#14532d",border:"#16a34a",text:"#4ade80",label:"✅ Comfortable"};
  if(p<=50)return{bg:"#713f12",border:"#d97706",text:"#fbbf24",label:"⚠️ Moderate"};
  if(p<=75)return{bg:"#7c2d12",border:"#ea580c",text:"#fb923c",label:"🔶 Heavy"};
  return{bg:"#450a0a",border:"#dc2626",text:"#f87171",label:"🚨 Critical"};
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const calcBal=(from,months,monthly,mo,yr)=>{
  if(!months)return null;
  const[fMo,fYr]=[from.split(" ")[0],parseInt(from.split(" ")[1])];
  const ei=MO_IDX(fMo)+months-1;
  const ey=fYr+Math.floor(ei/12),em=ei%12;
  return Math.max(0,(ey-yr)*12+(em-MO_IDX(mo))+1)*monthly;
};
const calcUntil=(from,months)=>{
  if(!months)return"Ongoing";
  const[fMo,fYr]=[from.split(" ")[0],parseInt(from.split(" ")[1])];
  const ei=MO_IDX(fMo)+months-1;
  return MONTHS[ei%12]+" "+(fYr+Math.floor(ei/12));
};
const isActive=(l,mo,yr)=>{
  if(!l.months)return true;
  const b=calcBal(l.from,l.months,l.monthly,mo,yr);
  return b===null||b>0;
};
const isHidden=(data,id)=>!!(data.hidden||{}).all||!!(data.hidden||{})[id];

// ─── Storage (per-user) ───────────────────────────────────────────────────────
const userKey = uid => `mf_data_${uid}`;
const getUsers = async () => {
  try { const r=await window.storage.get(USERS_KEY); return r?JSON.parse(r.value):[]; } catch{ return []; }
};
const saveUsers = async users => {
  try { await window.storage.set(USERS_KEY, JSON.stringify(users)); } catch{}
};
const getSession = async () => {
  try { const r=await window.storage.get(SESSION_KEY); return r?JSON.parse(r.value):null; } catch{ return null; }
};
const saveSession = async s => {
  try { await window.storage.set(SESSION_KEY, JSON.stringify(s)); } catch{}
};
const getUserData = async uid => {
  try { const r=await window.storage.get(userKey(uid)); return r?JSON.parse(r.value):null; } catch{ return null; }
};
const saveUserData = async (uid,data) => {
  try { await window.storage.set(userKey(uid), JSON.stringify(data)); } catch{}
};

// ─── Default empty data ───────────────────────────────────────────────────────
const emptyData = () => ({
  current_month: MONTHS[new Date().getMonth()],
  current_year: new Date().getFullYear(),
  salary: { sgd:0, myr:0 },
  fx_rate: FX_DEFAULT,
  accounts: { sgd:[], myr:[] },
  loans_sgd: [],
  loans_myr: [],
  transactions: [],
  debts: [],
  hidden: {},
});

// ─── Eye toggle ───────────────────────────────────────────────────────────────
function EyeBtn({id,data,save,style={}}){
  const allH=!!(data.hidden||{}).all;
  const selfH=!!(data.hidden||{})[id];
  const hidden=allH||selfH;
  const toggle=()=>{ if(allH)return; save({...data,hidden:{...(data.hidden||{}),[id]:!selfH}}); };
  return(
    <button onClick={toggle} style={{background:"none",border:"none",cursor:"pointer",fontSize:13,padding:"2px 4px",color:hidden?C.accent:C.muted,flexShrink:0,...style,opacity:allH?.4:1}}>
      {hidden?"🙈":"👁"}
    </button>
  );
}

// ─── Stable input hook ────────────────────────────────────────────────────────
function useStableInput(init=""){
  const[v,setV]=useState(init);
  const ref=useRef(null);
  const onChange=useCallback(e=>{e.stopPropagation();setV(e.target.value);},[]);
  return[v,setV,{value:v,onChange,ref}];
}

// ─── Add Account Form (stable — no keyboard dismiss) ──────────────────────────
function AddAccountForm({pfx,onAdd,onCancel}){
  const labelRef=useRef(null);
  const balRef=useRef(null);
  const photoRef=useRef(null);
  const[type,setType]=useState("savings");
  const[icon,setIcon]=useState("🏦");
  const[color,setColor]=useState("#6ee7b7");
  const[photo,setPhoto]=useState(null);
  const ICONS=["🏦","💳","🔒","💵","🏛","🌟","🏠","💰","📱","✈️"];
  const COLORS=["#6ee7b7","#38bdf8","#a78bfa","#f59e0b","#f87171","#34d399","#e94560","#0066cc"];

  const handlePhoto=e=>{
    const file=e.target.files[0]; if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>{
      // Compress image
      const img=new Image();
      img.onload=()=>{
        const canvas=document.createElement("canvas");
        const MAX=80; let w=img.width,h=img.height;
        if(w>h){if(w>MAX){h=h*MAX/w;w=MAX;}}else{if(h>MAX){w=w*MAX/h;h=MAX;}}
        canvas.width=w;canvas.height=h;
        canvas.getContext("2d").drawImage(img,0,0,w,h);
        setPhoto(canvas.toDataURL("image/jpeg",0.8));
      };
      img.src=ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const submit=()=>{
    const label=labelRef.current?.value||"New Account";
    const balance=parseFloat(balRef.current?.value)||0;
    onAdd({id:`acc_${Date.now()}`,label,icon:photo?null:icon,photo,type,balance,color});
  };

  const inp={width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:14,boxSizing:"border-box",outline:"none"};

  return(
    <div style={{background:C.card2,border:`1px solid ${C.accent}44`,borderRadius:12,padding:14,marginTop:8}}>
      <div style={{fontSize:12,fontWeight:700,color:C.accent,marginBottom:10}}>Add Account</div>
      <div style={{marginBottom:8}}>
        <div style={{fontSize:9,color:C.muted,marginBottom:4}}>ACCOUNT NAME</div>
        <input ref={labelRef} defaultValue="" placeholder="e.g. DBS Savings" style={inp}/>
      </div>
      <div style={{marginBottom:8}}>
        <div style={{fontSize:9,color:C.muted,marginBottom:4}}>BALANCE ({pfx})</div>
        <input ref={balRef} type="number" defaultValue="" placeholder="0.00" style={inp}/>
      </div>
      <div style={{display:"flex",gap:6,marginBottom:8}}>
        {[["savings","💰 Savings"],["credit","💳 Credit"],["cash","💵 Cash"],["loan","🏛 Loan"]].map(([v,l])=>(
          <button key={v} onClick={()=>setType(v)}
            style={{flex:1,padding:"7px 2px",borderRadius:7,border:`1px solid ${type===v?C.accent:C.border}`,background:type===v?C.accent+"18":"transparent",color:type===v?C.accent:C.muted,cursor:"pointer",fontSize:10,fontWeight:type===v?700:400}}>{l}</button>
        ))}
      </div>
      {/* Photo or emoji icon */}
      <div style={{marginBottom:8}}>
        <div style={{fontSize:9,color:C.muted,marginBottom:6}}>ICON</div>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
          {photo
            ?<div style={{position:"relative"}}>
                <img src={photo} style={{width:44,height:44,borderRadius:10,objectFit:"cover",border:`2px solid ${color}`}}/>
                <button onClick={()=>setPhoto(null)} style={{position:"absolute",top:-6,right:-6,background:C.red,border:"none",borderRadius:"50%",width:18,height:18,color:"#fff",cursor:"pointer",fontSize:10,display:"flex",alignItems:"center",justifyContent:"center"}}>×</button>
              </div>
            :<div style={{width:44,height:44,borderRadius:10,background:color+"22",border:`2px solid ${color}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24}}>{icon}</div>
          }
          <button onClick={()=>photoRef.current?.click()}
            style={{flex:1,padding:"8px",borderRadius:8,border:`1px solid ${C.blue}44`,background:C.blue+"11",color:C.blue,cursor:"pointer",fontSize:11,fontWeight:600}}>
            📸 Use Photo
          </button>
          <input ref={photoRef} type="file" accept="image/*" onChange={handlePhoto} style={{display:"none"}}/>
        </div>
        {!photo&&<div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
          {ICONS.map(ic=><button key={ic} onClick={()=>setIcon(ic)} style={{fontSize:18,background:icon===ic?C.accent+"22":"transparent",border:`1px solid ${icon===ic?C.accent:C.border}`,borderRadius:7,width:34,height:34,cursor:"pointer"}}>{ic}</button>)}
        </div>}
      </div>
      <div style={{display:"flex",gap:5,marginBottom:12}}>
        {COLORS.map(c=><button key={c} onClick={()=>setColor(c)} style={{width:24,height:24,borderRadius:"50%",background:c,border:`2px solid ${color===c?C.white:"transparent"}`,cursor:"pointer"}}/>)}
      </div>
      <div style={{display:"flex",gap:7}}>
        <button onClick={onCancel} style={{flex:1,padding:"10px",borderRadius:8,border:`1px solid ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer"}}>Cancel</button>
        <button onClick={submit} style={{flex:1,padding:"10px",borderRadius:8,border:"none",background:C.accent,color:"#000",fontWeight:700,cursor:"pointer",fontSize:14}}>Add</button>
      </div>
    </div>
  );
}

// ─── Account Picker Dropdown ──────────────────────────────────────────────────
function AccountPicker({label,selected,onSelect,accounts,accent=C.accent}){
  const[open,setOpen]=useState(false);
  const allAcc=[...(accounts.sgd||[]).map(a=>({...a,cur:"SGD"})),...(accounts.myr||[]).map(a=>({...a,cur:"MYR"}))];
  const sel=allAcc.find(a=>a.id===selected);
  const AccIcon=({a,size=18})=>a.photo
    ?<img src={a.photo} style={{width:size,height:size,borderRadius:4,objectFit:"cover"}}/>
    :<span style={{fontSize:size}}>{a.icon||"🏦"}</span>;
  return(
    <div style={{marginBottom:10,position:"relative"}}>
      <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:5}}>{label}</div>
      <button onClick={()=>setOpen(!open)}
        style={{width:"100%",background:C.bg,border:`1px solid ${sel?(sel.color||accent):C.border}`,borderRadius:9,padding:"10px 13px",color:sel?(sel.color||accent):C.muted,cursor:"pointer",fontSize:13,fontWeight:sel?600:400,display:"flex",justifyContent:"space-between",alignItems:"center",textAlign:"left"}}>
        <span style={{display:"flex",alignItems:"center",gap:8}}>
          {sel&&<AccIcon a={sel}/>}
          {sel?sel.label:"Select account..."}
        </span>
        <span style={{fontSize:10,color:C.muted}}>{open?"▲":"▼"}</span>
      </button>
      {open&&(
        <div style={{position:"absolute",top:"100%",left:0,right:0,background:C.card,border:`1px solid ${C.border}`,borderRadius:10,zIndex:99,boxShadow:"0 8px 24px rgba(0,0,0,.6)",overflow:"hidden",marginTop:4}}>
          {["SGD","MYR"].map(cur=>{
            const items=(accounts[cur.toLowerCase()]||[]);
            if(!items.length)return null;
            return(
              <div key={cur}>
                <div style={{padding:"6px 13px",fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:700,background:C.card2,borderBottom:`1px solid ${C.border}`}}>{cur==="SGD"?"🇸🇬 SGD":"🇲🇾 MYR"}</div>
                {items.map(a=>(
                  <button key={a.id} onClick={()=>{onSelect(a.id);setOpen(false);}}
                    style={{width:"100%",padding:"11px 14px",background:selected===a.id?(a.color||accent)+"18":"transparent",border:"none",borderBottom:`1px solid ${C.border}`,color:selected===a.id?(a.color||accent):C.text,cursor:"pointer",fontSize:13,fontWeight:selected===a.id?600:400,display:"flex",alignItems:"center",gap:10,textAlign:"left"}}>
                    <AccIcon a={a} size={22}/>
                    <div>
                      <div>{a.label}</div>
                      <div style={{fontSize:10,color:C.muted}}>{a.type==="credit"?"CC Owed: ":"Balance: "}{cur==="SGD"?"SGD":"RM"} {fmt(Number(a.balance))}</div>
                    </div>
                    {selected===a.id&&<span style={{marginLeft:"auto",color:a.color||accent}}>✓</span>}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// LOGIN / REGISTER SCREEN
// ═══════════════════════════════════════════════════════════════════════════════
function AuthScreen({onLogin}){
  const[mode,setMode]=useState("login"); // login | register
  const[name,setName]=useState("");
  const[pin,setPin]=useState("");
  const[confirm,setConfirm]=useState("");
  const[error,setError]=useState("");
  const[loading,setLoading]=useState(false);

  const handleLogin=async()=>{
    if(!name.trim()||!pin){setError("Please enter username and PIN");return;}
    setLoading(true);setError("");
    const users=await getUsers();
    const user=users.find(u=>u.name.toLowerCase()===name.trim().toLowerCase());
    if(!user){setError("User not found. Please register first.");setLoading(false);return;}
    if(user.pin!==pin){setError("Wrong PIN. Try again.");setLoading(false);return;}
    await saveSession({uid:user.id,name:user.name});
    onLogin(user.id,user.name);
    setLoading(false);
  };

  const handleRegister=async()=>{
    if(!name.trim()){setError("Please enter a username");return;}
    if(pin.length<4){setError("PIN must be at least 4 digits");return;}
    if(pin!==confirm){setError("PINs don't match");return;}
    setLoading(true);setError("");
    const users=await getUsers();
    if(users.find(u=>u.name.toLowerCase()===name.trim().toLowerCase())){
      setError("Username already taken");setLoading(false);return;
    }
    const uid=`user_${Date.now()}`;
    const newUser={id:uid,name:name.trim(),pin};
    await saveUsers([...users,newUser]);
    await saveUserData(uid,emptyData());
    await saveSession({uid,name:name.trim()});
    onLogin(uid,name.trim());
    setLoading(false);
  };

  const inp={width:"100%",background:C.card2,border:`1px solid ${C.border}`,borderRadius:10,padding:"14px 16px",color:C.text,fontSize:16,boxSizing:"border-box",outline:"none",marginBottom:10};

  return(
    <div style={{background:C.bg,minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Display',system-ui,sans-serif",padding:20}}>
      <div style={{width:"100%",maxWidth:360}}>
        {/* Logo */}
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{fontSize:56,marginBottom:8}}>💰</div>
          <div style={{fontSize:26,fontWeight:800,color:C.accent}}>MyFinance</div>
          <div style={{fontSize:12,color:C.muted,marginTop:4}}>Personal Finance Tracker</div>
        </div>

        {/* Tabs */}
        <div style={{display:"flex",gap:6,marginBottom:20,background:C.card,borderRadius:12,padding:5}}>
          {[["login","Sign In"],["register","Create Account"]].map(([v,l])=>(
            <button key={v} onClick={()=>{setMode(v);setError("");setPin("");setConfirm("");}}
              style={{flex:1,padding:"10px",borderRadius:9,border:"none",background:mode===v?C.accent+"22":"transparent",color:mode===v?C.accent:C.muted,cursor:"pointer",fontSize:13,fontWeight:mode===v?700:400,transition:"all .2s"}}>
              {l}
            </button>
          ))}
        </div>

        <div style={{background:C.card,borderRadius:16,padding:20,border:`1px solid ${C.border}`}}>
          <div style={{marginBottom:8}}>
            <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,marginBottom:6}}>USERNAME</div>
            <input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. PeiSiong" style={inp} autoComplete="off"/>
          </div>
          <div style={{marginBottom:mode==="register"?8:16}}>
            <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,marginBottom:6}}>PIN (numbers only)</div>
            <input type="password" inputMode="numeric" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,""))} placeholder="e.g. 1234" style={inp} maxLength={8}/>
          </div>
          {mode==="register"&&(
            <div style={{marginBottom:16}}>
              <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,marginBottom:6}}>CONFIRM PIN</div>
              <input type="password" inputMode="numeric" value={confirm} onChange={e=>setConfirm(e.target.value.replace(/\D/g,""))} placeholder="Repeat PIN" style={inp} maxLength={8}/>
            </div>
          )}
          {error&&<div style={{background:C.red+"18",border:`1px solid ${C.red}44`,borderRadius:8,padding:"10px 12px",color:C.red,fontSize:12,marginBottom:12}}>{error}</div>}
          <button onClick={mode==="login"?handleLogin:handleRegister} disabled={loading}
            style={{width:"100%",padding:"14px",borderRadius:10,border:"none",background:loading?C.border:C.accent,color:"#000",fontWeight:700,cursor:loading?"not-allowed":"pointer",fontSize:15,transition:"background .2s"}}>
            {loading?"Please wait...":(mode==="login"?"Sign In 🔐":"Create Account 🎉")}
          </button>
        </div>

        <div style={{textAlign:"center",marginTop:16,fontSize:11,color:C.muted}}>
          Data is stored locally on this device 🔒
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════════════════════
export default function App(){
  const[session,setSession]=useState(null); // {uid, name}
  const[data,setData]=useState(null);
  const[tab,setTab]=useState(0);
  const[ready,setReady]=useState(false);

  useEffect(()=>{(async()=>{
    const s=await getSession();
    if(s){
      const d=await getUserData(s.uid);
      if(d){setSession(s);setData(d);}
    }
    setReady(true);
  })();},[]);

  const save=useCallback(async nd=>{
    setData(nd);
    if(session)await saveUserData(session.uid,nd);
  },[session]);

  const handleLogin=async(uid,name)=>{
    const d=await getUserData(uid)||emptyData();
    setSession({uid,name});setData(d);
  };

  const handleLogout=async()=>{
    await saveSession(null);
    setSession(null);setData(null);setTab(0);
  };

  if(!ready)return(
    <div style={{background:C.bg,minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{color:C.accent,fontSize:16,fontFamily:"system-ui"}}>Loading...</div>
    </div>
  );

  if(!session||!data)return <AuthScreen onLogin={handleLogin}/>;

  const TABS=[{icon:"🏠",label:"Home"},{icon:"🏦",label:"Savings"},{icon:"📋",label:"Daily"},{icon:"💳",label:"Loans"},{icon:"🤝",label:"Owed"}];

  return(
    <div style={{background:C.bg,minHeight:"100vh",fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Display',system-ui,sans-serif",color:C.text,maxWidth:480,margin:"0 auto",WebkitFontSmoothing:"antialiased"}}>
      <Header data={data} save={save} session={session} onLogout={handleLogout}/>
      <div style={{overflowY:"auto",paddingBottom:80}}>
        {tab===0&&<HomePage data={data} save={save}/>}
        {tab===1&&<SavingsPage data={data} save={save}/>}
        {tab===2&&<DailyPage data={data} save={save}/>}
        {tab===3&&<LoansPage data={data} save={save}/>}
        {tab===4&&<OwedPage data={data} save={save}/>}
      </div>
      <nav style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:C.card,borderTop:`1px solid ${C.border}`,display:"flex",paddingBottom:"max(env(safe-area-inset-bottom),10px)",paddingTop:8,zIndex:100}}>
        {TABS.map((t,i)=>(
          <button key={i} onClick={()=>setTab(i)} style={{flex:1,background:"none",border:"none",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:3,color:tab===i?C.accent:C.muted,padding:"0 4px"}}>
            <span style={{fontSize:22}}>{t.icon}</span>
            <span style={{fontSize:9,fontWeight:tab===i?700:400,letterSpacing:.5}}>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────
function Header({data,save,session,onLogout}){
  const[open,setOpen]=useState(false);
  const[showUser,setShowUser]=useState(false);
  return(
    <div style={{background:C.card,borderBottom:`1px solid ${C.border}`,paddingTop:"calc(env(safe-area-inset-top) + 12px)",paddingBottom:10,paddingLeft:16,paddingRight:16,position:"sticky",top:0,zIndex:50}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div style={{cursor:"pointer"}} onClick={()=>setShowUser(!showUser)}>
          <div style={{fontSize:10,color:C.muted,letterSpacing:2,fontWeight:600}}>MY FINANCE</div>
          <div style={{fontSize:17,fontWeight:700,color:C.accent}}>{data.current_month} {data.current_year}</div>
        </div>
        <div style={{display:"flex",gap:6,alignItems:"center"}}>
          <div style={{fontSize:11,color:C.muted}}>FX:</div>
          <input type="number" defaultValue={data.fx_rate||3.0}
            onBlur={e=>save({...data,fx_rate:parseFloat(e.target.value)||3.0})}
            style={{width:48,background:C.card2,border:`1px solid ${C.border}`,borderRadius:7,padding:"4px 6px",color:C.orange,fontSize:12,fontWeight:700,textAlign:"center",outline:"none"}}/>
          <button onClick={()=>save({...data,hidden:{...(data.hidden||{}),all:!(data.hidden||{}).all}})}
            style={{background:(data.hidden||{}).all?C.accent+"22":C.card2,border:`1px solid ${(data.hidden||{}).all?C.accent:C.border}`,borderRadius:18,padding:"6px 10px",color:(data.hidden||{}).all?C.accent:C.muted,cursor:"pointer",fontSize:14}}>
            {(data.hidden||{}).all?"🙈":"👁"}
          </button>
          <button onClick={()=>setOpen(!open)} style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:18,padding:"6px 10px",color:C.blue,cursor:"pointer",fontSize:11,fontWeight:600}}>
            {open?"✕":"📅"}
          </button>
        </div>
      </div>
      {/* User info + logout */}
      {showUser&&(
        <div style={{marginTop:10,background:C.card2,borderRadius:10,padding:"10px 14px",border:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div style={{fontSize:13,color:C.text}}>👤 <strong>{session.name}</strong></div>
          <button onClick={onLogout} style={{background:C.red+"18",border:`1px solid ${C.red}44`,borderRadius:8,padding:"5px 12px",color:C.red,cursor:"pointer",fontSize:12,fontWeight:600}}>Sign Out</button>
        </div>
      )}
      {open&&(
        <div style={{marginTop:10,background:C.card2,borderRadius:12,padding:12,border:`1px solid ${C.border}`}}>
          <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:4,marginBottom:8}}>
            {MONTHS.map(m=>(
              <button key={m} onClick={()=>save({...data,current_month:m})}
                style={{padding:"6px 2px",borderRadius:7,border:`1px solid ${data.current_month===m?C.accent:C.border}`,background:data.current_month===m?C.accent+"22":"transparent",color:data.current_month===m?C.accent:C.text,cursor:"pointer",fontSize:11,fontWeight:data.current_month===m?700:400}}>
                {m}
              </button>
            ))}
          </div>
          <div style={{display:"flex",gap:5}}>
            {[2024,2025,2026,2027,2028].map(y=>(
              <button key={y} onClick={()=>save({...data,current_year:y})}
                style={{flex:1,padding:"6px",borderRadius:7,border:`1px solid ${data.current_year===y?C.accent:C.border}`,background:data.current_year===y?C.accent+"22":"transparent",color:data.current_year===y?C.accent:C.text,cursor:"pointer",fontSize:11,fontWeight:data.current_year===y?700:400}}>
                {y}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── HOME PAGE ────────────────────────────────────────────────────────────────
function HomePage({data,save}){
  const{current_month:mo,current_year:yr}=data;
  const fx=data.fx_rate||FX_DEFAULT;
  const[view,setView]=useState("combined");
  const[editSal,setEditSal]=useState(false);

  const allSGD=data.accounts.sgd||[];
  const allMYR=data.accounts.myr||[];
  const savSGD=allSGD.filter(a=>a.type!=="credit").reduce((s,a)=>s+Number(a.balance),0);
  const savMYR=allMYR.filter(a=>a.type!=="credit").reduce((s,a)=>s+Number(a.balance),0);
  const ccSGD=allSGD.filter(a=>a.type==="credit").reduce((s,a)=>s+Number(a.balance),0);
  const ccMYR=allMYR.filter(a=>a.type==="credit").reduce((s,a)=>s+Number(a.balance),0);
  const loanMoSGD=data.loans_sgd.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const loanMoMYR=data.loans_myr.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const loanTotSGD=data.loans_sgd.reduce((s,l)=>{const b=calcBal(l.from,l.months,l.monthly,mo,yr);return s+(b||0);},0);
  const loanTotMYR=data.loans_myr.reduce((s,l)=>{const b=calcBal(l.from,l.months,l.monthly,mo,yr);return s+(b||0);},0);

  const salary=data.salary||{sgd:0,myr:0};
  const salSGD=Number(salary.sgd||0);
  const salMYR=Number(salary.myr||0);

  const activeDebts=(data.debts||[]).filter(d=>d.status!=="settled");
  const debtSGD=activeDebts.filter(d=>d.currency==="SGD").reduce((s,d)=>s+(Number(d.amount)-Number(d.paid||0)),0);
  const debtMYR=activeDebts.filter(d=>d.currency==="MYR").reduce((s,d)=>s+(Number(d.amount)-Number(d.paid||0)),0);

  const txMo=(data.transactions||[]).filter(t=>t.month===mo&&t.year===yr);
  const extraIncSGD=txMo.filter(t=>t.type==="income"&&t.currency==="SGD").reduce((s,t)=>s+Number(t.amount),0);
  const extraIncMYR=txMo.filter(t=>t.type==="income"&&t.currency==="MYR").reduce((s,t)=>s+Number(t.amount),0);
  const expSGD=txMo.filter(t=>t.type==="expense"&&!t.is_loan&&t.currency==="SGD").reduce((s,t)=>s+Number(t.amount),0);
  const expMYR=txMo.filter(t=>t.type==="expense"&&!t.is_loan&&t.currency==="MYR").reduce((s,t)=>s+Number(t.amount),0);
  // Saving = category "Saving" transactions
  const savingMoSGD=txMo.filter(t=>t.category==="Saving"&&t.currency==="SGD").reduce((s,t)=>s+Number(t.amount),0);
  const savingMoMYR=txMo.filter(t=>t.category==="Saving"&&t.currency==="MYR").reduce((s,t)=>s+Number(t.amount),0);

  const totalIncSGD=salSGD+extraIncSGD;
  const totalIncMYR=salMYR+extraIncMYR;
  // Available = Income - Loan - Expenses - Saving
  const availSGD=totalIncSGD-loanMoSGD-expSGD-savingMoSGD;
  const availMYR=totalIncMYR-loanMoMYR-expMYR-savingMoMYR;
  const combInc=totalIncSGD+totalIncMYR/fx;
  const combLoan=loanMoSGD+loanMoMYR/fx;
  const combExp=expSGD+expMYR/fx;
  const combSaving=savingMoSGD+savingMoMYR/fx;
  const combAvail=combInc-combLoan-combExp-combSaving;

  const burdenPct=combInc>0?Math.min(100,(combLoan/combInc)*100):0;
  const bc=burdenColor(burdenPct);

  const V={
    sgd:{pfx:"SGD",inc:totalIncSGD,sal:salSGD,extra:extraIncSGD,loan:loanMoSGD,exp:expSGD,saving:savingMoSGD,avail:availSGD,loanTot:loanTotSGD,sav:savSGD,cc:ccSGD,debt:debtSGD},
    myr:{pfx:"RM",inc:totalIncMYR,sal:salMYR,extra:extraIncMYR,loan:loanMoMYR,exp:expMYR,saving:savingMoMYR,avail:availMYR,loanTot:loanTotMYR,sav:savMYR,cc:ccMYR,debt:debtMYR},
    combined:{pfx:"SGD",inc:combInc,sal:salSGD+salMYR/fx,extra:extraIncSGD+extraIncMYR/fx,loan:combLoan,exp:combExp,saving:combSaving,avail:combAvail,loanTot:loanTotSGD+loanTotMYR/fx,sav:savSGD+savMYR/fx,cc:ccSGD+ccMYR/fx,debt:debtSGD+debtMYR/fx},
  };
  const v=V[view];

  const DonutChart=({inc,loan,exp,saving,size=100})=>{
    if(!inc||inc<=0)return(
      <div style={{width:size,height:size,borderRadius:"50%",background:C.border,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:C.muted,textAlign:"center",padding:8}}>Set salary</div>
    );
    const avail=Math.max(0,inc-loan-exp-saving);
    const items=[
      {val:Math.min(loan,inc),col:C.red},
      {val:Math.min(exp,Math.max(0,inc-loan)),col:"#a78bfa"},
      {val:Math.min(saving,Math.max(0,inc-loan-exp)),col:C.blue},
      {val:avail,col:C.green},
    ];
    const cx=size/2,cy=size/2,r=size*.42,ri=size*.26;
    let cum=0;
    const slices=items.map(item=>{
      const pct=item.val/inc;
      if(pct<.005)return null;
      const start=cum*2*Math.PI-Math.PI/2;
      cum+=pct;
      const end=cum*2*Math.PI-Math.PI/2;
      const x1=cx+r*Math.cos(start),y1=cy+r*Math.sin(start);
      const x2=cx+r*Math.cos(end),y2=cy+r*Math.sin(end);
      const xi1=cx+ri*Math.cos(start),yi1=cy+ri*Math.sin(start);
      const xi2=cx+ri*Math.cos(end),yi2=cy+ri*Math.sin(end);
      const large=pct>.5?1:0;
      const d=`M ${xi1} ${yi1} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${xi2} ${yi2} A ${ri} ${ri} 0 ${large} 0 ${xi1} ${yi1}`;
      return{...item,d};
    }).filter(Boolean);
    const availPct=Math.round((avail/inc)*100);
    return(
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {slices.map((s,i)=><path key={i} d={s.d} fill={s.col} stroke={C.bg} strokeWidth={2}/>)}
        <text x={cx} y={cy-6} textAnchor="middle" fontSize={9} fill={C.muted}>available</text>
        <text x={cx} y={cy+9} textAnchor="middle" fontSize={14} fontWeight="700" fill={availPct>=50?C.green:availPct>=25?"#fbbf24":C.red}>{availPct}%</text>
      </svg>
    );
  };

  const hideAll=!!(data.hidden||{}).all;
  const H=(val,id,pfx="")=>isHidden(data,id)?`${pfx} ***`:`${pfx} ${val}`;

  return(
    <div style={{padding:"14px 14px 8px"}}>
      {/* Toggle */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6,marginBottom:12}}>
        {[["sgd","🇸🇬 SGD"],["myr","🇲🇾 MYR"],["combined","🔗 Combined"]].map(([v,l])=>(
          <button key={v} onClick={()=>setView(v)}
            style={{padding:"9px 4px",borderRadius:10,border:`1px solid ${view===v?C.accent:C.border}`,background:view===v?C.accent+"18":"transparent",color:view===v?C.accent:C.muted,cursor:"pointer",fontSize:12,fontWeight:view===v?700:400,textAlign:"center"}}>{l}</button>
        ))}
      </div>
      {view==="combined"&&<div style={{fontSize:10,color:C.muted,textAlign:"center",marginBottom:10}}>All converted to SGD · FX: 1 SGD = {fx} MYR</div>}

      {/* Monthly Breakdown + Donut */}
      <div style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:14,padding:"12px 14px",marginBottom:10}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,fontWeight:600}}>
            {view==="sgd"?"🇸🇬 SGD":view==="myr"?"🇲🇾 MYR":"🔗 COMBINED"} THIS MONTH
          </div>
          <button onClick={()=>{const h=data.hidden||{};save({...data,hidden:{...h,mo_rows:!h.mo_rows}});}}
            style={{background:(data.hidden||{}).mo_rows?"#6ee7b730":"#ffffff12",border:"2px solid "+((data.hidden||{}).mo_rows?"#6ee7b7":"#ffffff25"),borderRadius:20,padding:"6px 16px",color:(data.hidden||{}).mo_rows?"#6ee7b7":"#94a3b8",cursor:"pointer",fontSize:13,fontWeight:700}}>
            {(data.hidden||{}).mo_rows?"👁 Show":"🙈 Hide"}
          </button>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:14}}>
          <DonutChart inc={v.inc} loan={v.loan} exp={v.exp} saving={v.saving}/>
          <div style={{flex:1}}>
            {(()=>{const rowsHidden=!!(data.hidden||{}).mo_rows;return[
              {label:"Income",   val:`+${v.pfx} ${fmt(v.inc,0)}`,    col:C.green},
              {label:"Loans/mo", val:`−${v.pfx} ${fmt(v.loan,0)}`,   col:C.red},
              {label:"Expenses", val:`−${v.pfx} ${fmt(v.exp,0)}`,    col:"#a78bfa"},
              {label:"Saving",   val:`−${v.pfx} ${fmt(v.saving,0)}`, col:C.blue},
            ].map(({label,val,col})=>(
              <div key={label} style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <div style={{display:"flex",alignItems:"center",gap:5}}>
                  <div style={{width:7,height:7,borderRadius:2,background:col,flexShrink:0}}/>
                  <span style={{fontSize:11,color:C.muted}}>{label}</span>
                </div>
                <span style={{fontSize:12,fontWeight:700,color:col}}>{rowsHidden?"***":val}</span>
              </div>
            ));})()}
            <div style={{borderTop:`1px solid ${C.border}`,paddingTop:6,marginTop:2,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{display:"flex",alignItems:"center",gap:4}}>
                <span style={{fontSize:12,fontWeight:700,color:v.avail>=0?C.green:C.red}}>Available</span>
                <EyeBtn id="mo_avail" data={data} save={save}/>
              </div>
              <span style={{fontSize:18,fontWeight:800,color:v.avail>=0?C.green:C.red}}>
                {isHidden(data,"mo_avail")?`${v.pfx} ***`:`${v.avail>=0?"":"-"}${v.pfx} ${fmt(Math.abs(v.avail),0)}`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Loan Burden */}
      <div style={{background:bc.bg,border:`1px solid ${bc.border}`,borderRadius:14,padding:"11px 14px",marginBottom:10}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
          <div>
            <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,fontWeight:600}}>LOAN BURDEN</div>
            <div style={{fontSize:12,fontWeight:700,color:bc.text,marginTop:2}}>{bc.label}</div>
          </div>
          <div style={{fontSize:26,fontWeight:800,color:bc.text}}>{burdenPct.toFixed(0)}%</div>
        </div>
        <div style={{height:8,background:"#ffffff15",borderRadius:8,overflow:"hidden",marginBottom:6}}>
          <div style={{height:"100%",background:bc.text,width:`${burdenPct}%`,borderRadius:8,transition:"width .6s"}}/>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:3}}>
          {[{r:"0–25%",c:"#4ade80"},{r:"26–50%",c:"#fbbf24"},{r:"51–75%",c:"#fb923c"},{r:"76–100%",c:"#f87171"}].map(({r,c})=>(
            <div key={r} style={{textAlign:"center",fontSize:9,color:c,fontWeight:600,padding:"2px 0",background:c+"18",borderRadius:4}}>{r}</div>
          ))}
        </div>
      </div>

      {/* Salary */}
      <div style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:14,padding:"12px 14px",marginBottom:10}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,fontWeight:600}}>SALARY</div>
          <button onClick={()=>setEditSal(!editSal)} style={{background:C.accent+"18",border:`1px solid ${C.accent}44`,borderRadius:8,padding:"3px 10px",color:C.accent,cursor:"pointer",fontSize:11,fontWeight:600}}>
            {editSal?"Done ✓":"✏️ Edit"}
          </button>
        </div>
        {view==="combined"?(
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[{field:"sgd",pfx:"SGD",col:C.blue,extra:extraIncSGD},{field:"myr",pfx:"RM",col:C.orange,extra:extraIncMYR}].map(({field,pfx,col,extra})=>{
              const hid=isHidden(data,`sal_${field}`);
              return(
                <div key={field} style={{background:col+"14",border:`1px solid ${col}33`,borderRadius:10,padding:"9px 11px"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
                    <div style={{fontSize:10,color:col,fontWeight:600}}>{field==="sgd"?"🇸🇬 SGD":"🇲🇾 MYR"}</div>
                    <EyeBtn id={`sal_${field}`} data={data} save={save}/>
                  </div>
                  {editSal
                    ?<input type="number" defaultValue={salary[field]||0} onBlur={e=>save({...data,salary:{...salary,[field]:parseFloat(e.target.value)||0}})}
                        style={{background:C.bg,border:`1px solid ${col}`,borderRadius:7,padding:"4px 8px",color:col,fontSize:16,fontWeight:700,width:"100%",textAlign:"right",outline:"none",boxSizing:"border-box"}}/>
                    :<div style={{fontSize:18,fontWeight:800,color:col}}>{hid?`${pfx} ***`:`${pfx} ${fmt(salary[field]||0,0)}`}</div>
                  }
                  {extra>0&&<div style={{fontSize:10,color:C.green,marginTop:2}}>{hid?"+ ***":`+${pfx} ${fmt(extra,0)} extra`}</div>}
                </div>
              );
            })}
          </div>
        ):(
          <div style={{background:(view==="sgd"?C.blue:C.orange)+"14",border:`1px solid ${(view==="sgd"?C.blue:C.orange)}33`,borderRadius:10,padding:"10px 12px"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
              <div style={{fontSize:10,color:view==="sgd"?C.blue:C.orange,fontWeight:600}}>{view==="sgd"?"🇸🇬 SGD":"🇲🇾 MYR"}</div>
              <EyeBtn id={`sal_${view}`} data={data} save={save}/>
            </div>
            {(()=>{const hid=isHidden(data,`sal_${view}`);return editSal
              ?<input type="number" defaultValue={salary[view]||0} onBlur={e=>save({...data,salary:{...salary,[view]:parseFloat(e.target.value)||0}})}
                  style={{background:C.bg,border:`1px solid ${view==="sgd"?C.blue:C.orange}`,borderRadius:7,padding:"4px 8px",color:view==="sgd"?C.blue:C.orange,fontSize:20,fontWeight:700,width:"100%",textAlign:"right",outline:"none",boxSizing:"border-box"}}/>
              :<div style={{fontSize:22,fontWeight:800,color:view==="sgd"?C.blue:C.orange}}>{hid?`${v.pfx} ***`:`${v.pfx} ${fmt(v.sal,0)}`}</div>;
            })()}
            {v.extra>0&&<div style={{fontSize:10,color:C.green,marginTop:2}}>{isHidden(data,`sal_${view}`)?"+ ***":`+${v.pfx} ${fmt(v.extra,0)} extra`}</div>}
          </div>
        )}
      </div>

      {/* Totals */}
      <div style={{fontSize:10,color:C.accent,letterSpacing:2,fontWeight:700,marginBottom:8}}>💼 TOTALS</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
        {(view==="sgd"||view==="combined")&&[
          {id:"sav_sgd",label:"🇸🇬 SAVINGS",val:`SGD ${fmt(savSGD,0)}`,col:C.green},
          {id:"cc_sgd",label:"🇸🇬 CC DEBT",val:`SGD ${fmt(ccSGD,0)}`,col:C.orange},
        ].map(({id,label,val,col})=>(
          <div key={id} style={{background:col+"14",border:`1px solid ${col}33`,borderRadius:12,padding:"10px 12px"}}>
            <div style={{fontSize:9,color:col,letterSpacing:1.5,fontWeight:700,marginBottom:4,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              {label}<EyeBtn id={id} data={data} save={save}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:col}}>{isHidden(data,id)?"*** ***":val}</div>
          </div>
        ))}
        {(view==="myr"||view==="combined")&&[
          {id:"sav_myr",label:"🇲🇾 SAVINGS",val:`RM ${fmt(savMYR,0)}`,col:C.green},
          {id:"cc_myr",label:"🇲🇾 CC DEBT",val:`RM ${fmt(ccMYR,0)}`,col:C.orange},
        ].map(({id,label,val,col})=>(
          <div key={id} style={{background:col+"14",border:`1px solid ${col}33`,borderRadius:12,padding:"10px 12px"}}>
            <div style={{fontSize:9,color:col,letterSpacing:1.5,fontWeight:700,marginBottom:4,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              {label}<EyeBtn id={id} data={data} save={save}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:col}}>{isHidden(data,id)?"*** ***":val}</div>
          </div>
        ))}
        {(view==="sgd"||view==="combined")&&(
          <div style={{background:C.red+"12",border:`1px solid ${C.red}22`,borderRadius:12,padding:"10px 12px"}}>
            <div style={{fontSize:9,color:C.red,letterSpacing:1,fontWeight:700,marginBottom:4,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              🇸🇬 LOANS OWED<EyeBtn id="loan_tot_sgd" data={data} save={save}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:C.red}}>{isHidden(data,"loan_tot_sgd")?"*** ***":`SGD ${fmt(loanTotSGD,0)}`}</div>
          </div>
        )}
        {(view==="myr"||view==="combined")&&(
          <div style={{background:C.red+"12",border:`1px solid ${C.red}22`,borderRadius:12,padding:"10px 12px"}}>
            <div style={{fontSize:9,color:C.red,letterSpacing:1,fontWeight:700,marginBottom:4,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              🇲🇾 LOANS OWED<EyeBtn id="loan_tot_myr" data={data} save={save}/>
            </div>
            <div style={{fontSize:15,fontWeight:800,color:C.red}}>{isHidden(data,"loan_tot_myr")?"*** ***":`RM ${fmt(loanTotMYR,0)}`}</div>
          </div>
        )}
      </div>
      {activeDebts.length>0&&(
        <div style={{background:"#f59e0b14",border:"1px solid #f59e0b33",borderRadius:12,padding:"11px 13px",marginBottom:8}}>
          <div style={{fontSize:9,color:"#f59e0b",letterSpacing:1.5,fontWeight:700,marginBottom:6}}>🤝 OWED TO ME</div>
          <div style={{display:"flex",gap:16}}>
            {debtSGD>0&&<div style={{display:"flex",alignItems:"center",gap:4}}><div><div style={{fontSize:9,color:C.muted}}>SGD</div><div style={{fontSize:16,fontWeight:800,color:"#f59e0b"}}>{isHidden(data,"debt_sgd")?"SGD ***":`SGD ${fmt(debtSGD,0)}`}</div></div><EyeBtn id="debt_sgd" data={data} save={save}/></div>}
            {debtMYR>0&&<div style={{display:"flex",alignItems:"center",gap:4}}><div><div style={{fontSize:9,color:C.muted}}>MYR</div><div style={{fontSize:16,fontWeight:800,color:"#fbbf24"}}>{isHidden(data,"debt_myr")?"RM ***":`RM ${fmt(debtMYR,0)}`}</div></div><EyeBtn id="debt_myr" data={data} save={save}/></div>}
          </div>
          <div style={{fontSize:10,color:C.muted,marginTop:3}}>{activeDebts.length} people</div>
        </div>
      )}
    </div>
  );
}

// ─── SAVINGS PAGE ─────────────────────────────────────────────────────────────
function SavingsPage({data,save}){
  const[adding,setAdding]=useState(null);
  const[editId,setEditId]=useState(null);
  const fx=data.fx_rate||FX_DEFAULT;
  const totalSGD=(data.accounts.sgd||[]).reduce((s,a)=>a.type==="credit"?s-Number(a.balance):s+Number(a.balance),0);
  const totalMYR=(data.accounts.myr||[]).reduce((s,a)=>a.type==="credit"?s-Number(a.balance):s+Number(a.balance),0);

  const updateBal=(cur,id,val)=>save({...data,accounts:{...data.accounts,[cur]:data.accounts[cur].map(a=>a.id===id?{...a,balance:parseFloat(val)||0}:a)}});
  const delAcc=(cur,id)=>save({...data,accounts:{...data.accounts,[cur]:data.accounts[cur].filter(a=>a.id!==id)}});

  const AccIcon=({a,size=36})=>a.photo
    ?<img src={a.photo} style={{width:size,height:size,borderRadius:8,objectFit:"cover",border:`2px solid ${a.color||C.accent}`,flexShrink:0}}/>
    :<div style={{width:size,height:size,borderRadius:8,background:(a.color||C.accent)+"22",border:`1px solid ${(a.color||C.accent)}44`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:Math.round(size*.55),flexShrink:0}}>{a.icon||"🏦"}</div>;

  const Section=({cur,flag,pfx,title})=>{
    const accs=data.accounts[cur]||[];
    const savings=accs.filter(a=>a.type!=="credit");
    const credits=accs.filter(a=>a.type==="credit");
    const totalSav=savings.reduce((s,a)=>s+Number(a.balance),0);
    const totalCC=credits.reduce((s,a)=>s+Number(a.balance),0);

    const Card=({a})=>{
      const col=a.color||C.accent;
      const isCr=a.type==="credit";
      const[localVal,setLocalVal]=useState(String(Number(a.balance)));
      const isEditing=editId===a.id;
      return(
        <div style={{background:C.card2,border:`1px solid ${col}33`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
            <AccIcon a={a}/>
            <div style={{flex:1}}>
              <div style={{fontSize:13,fontWeight:600}}>{a.label}</div>
              <div style={{fontSize:9,color:C.muted,letterSpacing:1,marginTop:1}}>{a.type==="credit"?"CREDIT CARD":a.type==="savings"?"SAVINGS":a.type==="cash"?"CASH":"LOAN"}</div>
            </div>
            <button onClick={()=>delAcc(cur,a.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:18,padding:4}}>×</button>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div style={{display:"flex",alignItems:"center",gap:4}}>
              <div style={{fontSize:9,color:isCr?C.red:C.green,letterSpacing:1.5,fontWeight:700}}>{isCr?"OWED":"BALANCE"}</div>
              <EyeBtn id={`acc_${a.id}`} data={data} save={save}/>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              {(()=>{const hid=isHidden(data,`acc_${a.id}`);return isEditing
                ?<input type="number" value={localVal} onChange={e=>setLocalVal(e.target.value)}
                    onBlur={()=>{updateBal(cur,a.id,localVal);setEditId(null);}}
                    autoFocus style={{background:C.bg,border:`1px solid ${col}`,borderRadius:8,padding:"5px 10px",color:col,fontSize:20,fontWeight:700,width:140,textAlign:"right",outline:"none"}}/>
                :<div style={{fontSize:20,fontWeight:800,color:isCr?C.red:col}}>{hid?`${pfx} ***`:`${pfx} ${fmt(Number(a.balance))}`}</div>;
              })()}
              <button onClick={()=>setEditId(isEditing?null:a.id)}
                style={{background:col+"22",border:`1px solid ${col}44`,borderRadius:8,padding:"6px 10px",color:col,cursor:"pointer",fontSize:11,fontWeight:600,minWidth:44}}>
                {isEditing?"✓":"✏️"}
              </button>
            </div>
          </div>
        </div>
      );
    };

    return(
      <div style={{marginBottom:20}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <div style={{fontSize:14,fontWeight:700}}>{flag} {title}</div>
          <div style={{textAlign:"right"}}>
            <div style={{fontSize:12,fontWeight:700,color:C.green}}>{pfx} {fmt(totalSav,0)} saved</div>
            {totalCC>0&&<div style={{fontSize:10,color:C.red}}>CC: {pfx} {fmt(totalCC,0)} owed</div>}
          </div>
        </div>
        {savings.length>0&&<><div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>💰 SAVINGS & DEPOSITS</div>{savings.map(a=><Card key={a.id} a={a}/>)}</>}
        {credits.length>0&&<><div style={{fontSize:9,color:C.muted,letterSpacing:1.5,margin:"10px 0 6px"}}>💳 CREDIT CARDS</div>{credits.map(a=><Card key={a.id} a={a}/>)}</>}
        {adding===cur
          ?<AddAccountForm pfx={pfx} onCancel={()=>setAdding(null)} onAdd={a=>{save({...data,accounts:{...data.accounts,[cur]:[...data.accounts[cur],a]}});setAdding(null);}}/>
          :<button onClick={()=>setAdding(cur)} style={{width:"100%",padding:"10px",borderRadius:10,border:`2px dashed ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer",fontSize:12,marginTop:4}}>+ Add Account</button>
        }
      </div>
    );
  };

  return(
    <div style={{padding:16}}>
      <div style={{background:"linear-gradient(145deg,#052e16,#181c26)",border:`1px solid ${C.green}44`,borderRadius:16,padding:"14px 16px",marginBottom:16}}>
        <div style={{fontSize:10,color:C.muted,letterSpacing:2,fontWeight:600,marginBottom:4}}>TOTAL NET (SGD equiv)</div>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <div style={{fontSize:26,fontWeight:800,color:C.green}}>{isHidden(data,"sav_total")?"SGD ***":`SGD ${fmt(totalSGD+totalMYR/fx,0)}`}</div>
          <EyeBtn id="sav_total" data={data} save={save}/>
        </div>
        <div style={{fontSize:11,color:C.muted,marginTop:3}}>SGD {fmt(totalSGD,0)} · RM {fmt(totalMYR,0)}</div>
        <div style={{fontSize:10,color:C.muted,marginTop:5}}>✏️ Tap balance to edit · 📸 Add photo icons</div>
      </div>
      <Section cur="sgd" flag="🇸🇬" pfx="SGD" title="Singapore"/>
      <div style={{height:1,background:C.border,margin:"4px 0 16px"}}/>
      <Section cur="myr" flag="🇲🇾" pfx="RM" title="Malaysia"/>
    </div>
  );
}

// ─── DAILY PAGE ───────────────────────────────────────────────────────────────
function DailyPage({data,save}){
  const{current_month:mo,current_year:yr}=data;
  const fx=data.fx_rate||FX_DEFAULT;
  const[mode,setMode]=useState("expense");
  const[fromAcc,setFromAcc]=useState("");
  const[toAcc,setToAcc]=useState("");
  const[cat,setCat]=useState("Food");
  const[filter,setFilter]=useState("all");
  const[txCur,setTxCur]=useState("SGD");
  const[fxOvr,setFxOvr]=useState(String(fx));
  const[desc,setDesc,descProps]=useStableInput("");
  const[amount,setAmount,amountProps]=useStableInput("");

  const EXP_CATS=["Food","Transport","Shopping","Entertainment","Health","Utilities","Others"];
  const CAT_ICONS={Food:"🍜",Transport:"🚗",Shopping:"🛍",Entertainment:"🎮",Health:"💊",Utilities:"💡",Others:"📦",Income:"💵",Transfer:"↔️",Loan:"💳",Saving:"💰"};
  const CAT_COL={Food:C.accent,Transport:C.blue,Shopping:C.purple,Entertainment:C.orange,Health:C.red,Utilities:C.green,Others:C.muted,Income:C.green,Transfer:C.blue,Loan:"#f87171",Saving:C.blue};

  const allAcc=[...(data.accounts.sgd||[]).map(a=>({...a,cur:"SGD"})),...(data.accounts.myr||[]).map(a=>({...a,cur:"MYR"}))];
  const txAll=data.transactions||[];
  const txMo=txAll.filter(t=>t.month===mo&&t.year===yr);
  const expTotal=txMo.filter(t=>t.type==="expense").reduce((s,t)=>s+(t.currency==="MYR"?Number(t.amount)/fx:Number(t.amount)),0);
  const incTotal=txMo.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0);
  const expByCat={};
  txMo.filter(t=>t.type==="expense").forEach(t=>{const a=t.currency==="MYR"?Number(t.amount)/fx:Number(t.amount);expByCat[t.category]=(expByCat[t.category]||0)+a;});
  const filtered=filter==="all"?txMo:filter==="saving"?txMo.filter(t=>t.category==="Saving"):txMo.filter(t=>t.type===filter);

  const AccIcon=({a})=>a.photo?<img src={a.photo} style={{width:16,height:16,borderRadius:3,objectFit:"cover"}}/>:<span style={{fontSize:14}}>{a.icon||"🏦"}</span>;

  const addTx=()=>{
    const amt=parseFloat(amount);if(!amt)return;
    const usedFx=parseFloat(fxOvr)||fx;
    if(mode==="saving"||mode==="transfer"){
      const fAcc=allAcc.find(a=>a.id===fromAcc),tAcc=allAcc.find(a=>a.id===toAcc);
      if(!fAcc||!tAcc)return;
      const fCur=fAcc.cur==="SGD"?"sgd":"myr",tCur=tAcc.cur==="SGD"?"sgd":"myr";
      let newAccs={...data.accounts};
      newAccs={...newAccs,[fCur]:newAccs[fCur].map(a=>a.id!==fAcc.id?a:{...a,balance:Number(a.balance)-amt})};
      let toAmt=amt;if(fAcc.cur!==tAcc.cur)toAmt=fAcc.cur==="SGD"?amt*usedFx:amt/usedFx;
      newAccs={...newAccs,[tCur]:newAccs[tCur].map(a=>a.id!==tAcc.id?a:{...a,balance:Number(a.balance)+toAmt})};
      const tx={id:Date.now(),month:mo,year:yr,date:new Date().toLocaleDateString("en-GB"),
        type:"transfer",desc:desc||(mode==="saving"?`Saving: ${fAcc.label}→${tAcc.label}`:`Transfer ${fAcc.label}→${tAcc.label}`),
        amount:amt,currency:fAcc.cur,to_amount:toAmt,to_currency:tAcc.cur,fx_used:usedFx,
        account_id:fAcc.id,account_label:fAcc.label,to_account_id:tAcc.id,to_account_label:tAcc.label,
        category:mode==="saving"?"Saving":"Transfer",is_loan:false};
      save({...data,accounts:newAccs,transactions:[tx,...txAll]});
    } else {
      const acc=allAcc.find(a=>a.id===fromAcc);if(!acc)return;
      const tx={id:Date.now(),month:mo,year:yr,date:new Date().toLocaleDateString("en-GB"),
        type:mode,desc:desc||(mode==="income"?"Income":cat),
        amount:amt,currency:txCur,account_id:acc.id,account_label:acc.label,
        category:mode==="income"?"Income":cat,is_loan:false};
      const cur=acc.cur==="SGD"?"sgd":"myr";
      const newAccs=data.accounts[cur].map(a=>{if(a.id!==acc.id)return a;
        if(mode==="expense")return{...a,balance:a.type==="credit"?Number(a.balance)+amt:Number(a.balance)-amt};
        return{...a,balance:Number(a.balance)+amt};});
      save({...data,transactions:[tx,...txAll],accounts:{...data.accounts,[cur]:newAccs}});
    }
    setDesc("");setAmount("");
  };

  const delTx=id=>{
    const tx=txAll.find(t=>t.id===id);if(!tx)return;
    let newAccs={...data.accounts};
    if(tx.type==="transfer"){
      const fC=tx.currency==="SGD"?"sgd":"myr",tC=tx.to_currency==="SGD"?"sgd":"myr";
      newAccs={...newAccs,[fC]:newAccs[fC].map(a=>a.id!==tx.account_id?a:{...a,balance:Number(a.balance)+tx.amount})};
      newAccs={...newAccs,[tC]:newAccs[tC].map(a=>a.id!==tx.to_account_id?a:{...a,balance:Number(a.balance)-(tx.to_amount||tx.amount)})};
    } else {
      const cur=tx.currency==="SGD"?"sgd":"myr";
      newAccs={...newAccs,[cur]:(data.accounts[cur]||[]).map(a=>{if(a.id!==tx.account_id)return a;
        if(tx.type==="expense")return{...a,balance:a.type==="credit"?Number(a.balance)-tx.amount:Number(a.balance)+tx.amount};
        return{...a,balance:Number(a.balance)-tx.amount};})};
    }
    save({...data,transactions:txAll.filter(t=>t.id!==id),accounts:newAccs});
  };

  const inp={width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:14,boxSizing:"border-box",outline:"none"};

  return(
    <div style={{padding:16}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
        <div style={{background:C.green+"12",border:`1px solid ${C.green}33`,borderRadius:12,padding:"10px 12px"}}><div style={{fontSize:9,color:C.green,letterSpacing:1.5,fontWeight:700}}>IN</div><div style={{fontSize:18,fontWeight:800,color:C.green,marginTop:2}}>+{fmt(incTotal)}</div></div>
        <div style={{background:C.red+"12",border:`1px solid ${C.red}33`,borderRadius:12,padding:"10px 12px"}}><div style={{fontSize:9,color:C.red,letterSpacing:1.5,fontWeight:700}}>OUT</div><div style={{fontSize:18,fontWeight:800,color:C.red,marginTop:2}}>-{fmt(expTotal)}</div></div>
      </div>

      {Object.keys(expByCat).length>0&&(
        <div style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:12,padding:"11px 13px",marginBottom:12}}>
          <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>BY CATEGORY</div>
          {Object.entries(expByCat).sort((a,b)=>b[1]-a[1]).map(([c,a])=>(
            <div key={c} style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
              <span style={{fontSize:14,width:20}}>{CAT_ICONS[c]||"📦"}</span>
              <div style={{flex:1,fontSize:12}}>{c}</div>
              <div style={{fontSize:12,fontWeight:600,color:CAT_COL[c]||C.muted}}>{fmt(a)}</div>
              <div style={{width:40,height:3,background:C.border,borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",background:CAT_COL[c]||C.muted,width:`${(a/expTotal)*100}%`}}/></div>
            </div>
          ))}
        </div>
      )}

      {/* Add form */}
      <div style={{background:C.card2,border:`1px solid ${C.accent}33`,borderRadius:14,padding:14,marginBottom:12}}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,marginBottom:12}}>
          {[["expense","💸 Expense","#f87171"],["income","💵 Income","#34d399"],["saving","💰 Saving","#38bdf8"],["transfer","↔️ Transfer","#a78bfa"]].map(([v,l,col])=>(
            <button key={v} onClick={()=>setMode(v)}
              style={{padding:"9px 4px",borderRadius:9,border:`1px solid ${mode===v?col:C.border}`,background:mode===v?col+"18":"transparent",color:mode===v?col:C.muted,cursor:"pointer",fontSize:12,fontWeight:mode===v?700:400,textAlign:"center"}}>{l}</button>
          ))}
        </div>

        {mode==="saving"||mode==="transfer"?(
          <>
            <AccountPicker label={mode==="saving"?"FROM (deduct)":"FROM"} selected={fromAcc} onSelect={setFromAcc} accounts={data.accounts} accent={C.accent}/>
            <AccountPicker label={mode==="saving"?"TO (save into)":"TO"} selected={toAcc} onSelect={setToAcc} accounts={data.accounts} accent={C.blue}/>
            {fromAcc&&toAcc&&(()=>{const fA=allAcc.find(a=>a.id===fromAcc),tA=allAcc.find(a=>a.id===toAcc);if(fA&&tA&&fA.cur!==tA.cur)return(
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
                <div style={{fontSize:11,color:C.muted}}>FX: 1 {fA.cur} =</div>
                <input type="number" value={fxOvr} onChange={e=>setFxOvr(e.target.value)} style={{width:70,background:C.bg,border:`1px solid ${C.orange}`,borderRadius:7,padding:"5px 8px",color:C.orange,fontSize:13,fontWeight:700,textAlign:"center",outline:"none"}}/>
                <div style={{fontSize:11,color:C.muted}}>{tA.cur}</div>
              </div>
            );})()}
          </>
        ):(
          <AccountPicker label={mode==="income"?"RECEIVE INTO":"PAY FROM"} selected={fromAcc} onSelect={setFromAcc} accounts={data.accounts} accent={mode==="income"?C.green:C.red}/>
        )}

        {mode==="expense"&&(
          <><div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>CATEGORY</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:10}}>
            {EXP_CATS.map(c=><button key={c} onClick={()=>setCat(c)} style={{padding:"5px 8px",borderRadius:7,border:`1px solid ${cat===c?C.accent:C.border}`,background:cat===c?C.accent+"18":"transparent",color:cat===c?C.accent:C.muted,cursor:"pointer",fontSize:11}}>{CAT_ICONS[c]} {c}</button>)}
          </div></>
        )}

        {mode!=="saving"&&mode!=="transfer"&&(
          <><div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>CURRENCY</div>
          <div style={{display:"flex",gap:6,marginBottom:10}}>
            {["SGD","MYR"].map(c=><button key={c} onClick={()=>setTxCur(c)} style={{padding:"6px 14px",borderRadius:8,border:`1px solid ${txCur===c?(c==="SGD"?C.blue:C.orange):C.border}`,background:txCur===c?(c==="SGD"?C.blue:C.orange)+"18":"transparent",color:txCur===c?(c==="SGD"?C.blue:C.orange):C.muted,cursor:"pointer",fontSize:12,fontWeight:txCur===c?700:400}}>{c==="SGD"?"🇸🇬 SGD":"🇲🇾 MYR"}</button>)}
          </div></>
        )}

        <div style={{marginBottom:8}}>
          <div style={{fontSize:9,color:C.muted,marginBottom:4}}>DESCRIPTION</div>
          <input {...descProps} placeholder={mode==="income"?"e.g. Bonus":"e.g. Lunch"} style={inp}/>
        </div>
        <div style={{marginBottom:12}}>
          <div style={{fontSize:9,color:C.muted,marginBottom:4}}>AMOUNT</div>
          <input type="number" {...amountProps} placeholder="0.00" style={{...inp,fontSize:18,fontWeight:700}}/>
        </div>
        <button onClick={addTx} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",background:mode==="income"?C.green:mode==="saving"||mode==="transfer"?C.blue:C.accent,color:"#000",fontWeight:700,cursor:"pointer",fontSize:14}}>
          {mode==="income"?"+ Record Income":mode==="saving"?"💰 Save":mode==="transfer"?"↔️ Transfer":"+ Record Expense"}
        </button>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:5,marginBottom:10}}>
        {[["all","All"],["income","💵"],["expense","💸"],["saving","💰"],["transfer","↔️"]].map(([v,l])=>(
          <button key={v} onClick={()=>setFilter(v)} style={{padding:"6px 2px",borderRadius:8,border:`1px solid ${filter===v?C.accent:C.border}`,background:filter===v?C.accent+"18":"transparent",color:filter===v?C.accent:C.muted,cursor:"pointer",fontSize:v==="all"?10:15,textAlign:"center"}}>{l}</button>
        ))}
      </div>

      <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>TRANSACTIONS — {mo} {yr}</div>
      {filtered.length===0&&<div style={{textAlign:"center",color:C.muted,padding:"20px 0",fontSize:13}}>No transactions yet</div>}
      {filtered.map(tx=>{
        const acc=allAcc.find(a=>a.id===tx.account_id);
        return(
          <div key={tx.id} style={{background:C.card2,border:`1px solid ${tx.is_loan?C.red+"33":C.border}`,borderRadius:11,padding:"10px 13px",marginBottom:7,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div style={{display:"flex",alignItems:"center",gap:9}}>
              <div style={{fontSize:20,width:24}}>{CAT_ICONS[tx.category]||"📦"}</div>
              <div>
                <div style={{fontSize:13,fontWeight:500}}>{tx.desc}{tx.is_loan&&<span style={{fontSize:9,color:C.red,marginLeft:5,fontWeight:700,background:C.red+"18",padding:"1px 5px",borderRadius:4}}>LOAN</span>}</div>
                <div style={{fontSize:10,color:C.muted}}>{tx.account_label}{tx.to_account_label?`→${tx.to_account_label}`:""} · {tx.date}</div>
              </div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <div style={{fontSize:13,fontWeight:700,color:tx.type==="income"?C.green:tx.type==="transfer"?C.blue:C.red,textAlign:"right"}}>
                {tx.type==="income"?"+":tx.type==="transfer"?"↔":"−"}{tx.currency==="SGD"?"SGD":"RM"} {fmt(tx.amount)}
                {tx.to_amount&&tx.to_currency&&tx.to_currency!==tx.currency&&<div style={{fontSize:10,color:C.blue}}>→{tx.to_currency==="SGD"?"SGD":"RM"} {fmt(tx.to_amount)}</div>}
              </div>
              <button onClick={()=>delTx(tx.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:17}}>×</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── LOANS PAGE ───────────────────────────────────────────────────────────────
function LoansPage({data,save}){
  const{current_month:mo,current_year:yr}=data;
  const fx=data.fx_rate||FX_DEFAULT;
  const[cur,setCur]=useState("sgd");
  const[adding,setAdding]=useState(false);
  const[formDesc,setFormDesc,fdProps]=useStableInput("");
  const[formGroup,setFormGroup]=useState("");
  const[formFrom,setFormFrom]=useState(`${mo} ${yr}`);
  const[formMonthly,setFormMonthly,fmProps]=useStableInput("");
  const[formLastPay,setFormLastPay,flProps]=useStableInput("");
  const[formMonths,setFormMonths,fmoProps]=useStableInput("");
  const[formCat,setFormCat]=useState("permanent");
  const[formDeductFrom,setFormDeductFrom]=useState("");
  const[formDeductDate,setFormDeductDate]=useState("2");
  const[simMo,setSimMo]=useState("");

  const loans=cur==="sgd"?data.loans_sgd:data.loans_myr;
  const pfx=cur==="sgd"?"SGD":"RM";
  const key=cur==="sgd"?"loans_sgd":"loans_myr";
  const CAT_LABELS={permanent:"🔁 Permanent","6m":"⚡ 6M","13m":"📆 13M",long:"📅 Long-term"};

  const activeMo=loans.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const totalOwed=loans.reduce((s,l)=>{const b=calcBal(l.from,l.months,l.monthly,mo,yr);return s+(b||0);},0);
  const thisMonthKey=`loan_auto_${mo}_${yr}`;
  const applied=(data.transactions||[]).some(t=>t.loan_auto_key===thisMonthKey);

  const salSGD=Number(data.salary?.sgd||0),salMYR=Number(data.salary?.myr||0);
  const salEq=salSGD+salMYR/fx;
  const curLoanSGD=data.loans_sgd.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const curLoanMYR=data.loans_myr.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const curBurden=salEq>0?(curLoanSGD+curLoanMYR/fx)/salEq*100:0;
  const bcCur=burdenColor(curBurden);

  const simAmt=parseFloat(simMo)||0;
  const nSGD=cur==="sgd"?curLoanSGD+simAmt:curLoanSGD;
  const nMYR=cur==="myr"?curLoanMYR+simAmt:curLoanMYR;
  const newBurden=salEq>0?(nSGD+nMYR/fx)/salEq*100:0;
  const bcNew=burdenColor(newBurden);

  const applyMonth=()=>{
    if(applied){alert(`Already applied for ${mo} ${yr}`);return;}
    let newAccs={...data.accounts};const newTx=[];
    [...data.loans_sgd.map(l=>({...l,lCur:"sgd",lPfx:"SGD"})),...data.loans_myr.map(l=>({...l,lCur:"myr",lPfx:"RM"}))].forEach(l=>{
      if(!l.deduct_from||!isActive(l,mo,yr))return;
      const accList=newAccs[l.lCur]||[];
      const acc=accList.find(a=>a.id===l.deduct_from);if(!acc)return;
      const bal=calcBal(l.from,l.months,l.monthly,mo,yr);
      const payAmt=(l.months>0&&bal!==null&&bal<=l.monthly&&l.last_payment)?l.last_payment:l.monthly;
      newAccs={...newAccs,[l.lCur]:accList.map(a=>a.id!==l.deduct_from?a:{...a,balance:a.type==="credit"?Number(a.balance)+payAmt:Number(a.balance)-payAmt})};
      newTx.push({id:Date.now()+Math.random(),month:mo,year:yr,date:`${l.deduct_date||2}/${MONTHS.indexOf(mo)+1}/${yr}`,type:"expense",desc:`${l.group} — ${l.desc}`,amount:payAmt,currency:l.lPfx,account_id:l.deduct_from,account_label:acc.label,category:"Loan",loan_auto_key:thisMonthKey,is_loan:true});
    });
    if(!newTx.length){alert("No loans with deduct accounts set.");return;}
    save({...data,accounts:newAccs,transactions:[...newTx,...(data.transactions||[])]});
  };

  const groups=[...new Set(loans.map(l=>l.group||"Other"))];
  const resetForm=()=>{setFormDesc("");setFormGroup("");setFormFrom(`${mo} ${yr}`);setFormMonthly("");setFormLastPay("");setFormMonths("");setFormCat("permanent");setFormDeductFrom("");setFormDeductDate("2");setAdding(false);};

  const inp={width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:13,boxSizing:"border-box",outline:"none"};

  return(
    <div style={{padding:16}}>
      <div style={{display:"flex",gap:8,marginBottom:12}}>
        {[["sgd","🇸🇬 SGD"],["myr","🇲🇾 MYR"]].map(([v,l])=>(
          <button key={v} onClick={()=>{setCur(v);resetForm();}} style={{flex:1,padding:"9px",borderRadius:10,border:`1px solid ${cur===v?C.accent:C.border}`,background:cur===v?C.accent+"18":"transparent",color:cur===v?C.accent:C.muted,fontWeight:cur===v?700:400,cursor:"pointer",fontSize:14}}>{l}</button>
        ))}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
        <div style={{background:C.red+"12",border:`1px solid ${C.red}33`,borderRadius:12,padding:"11px 13px"}}><div style={{fontSize:9,color:C.red,letterSpacing:1.5,fontWeight:700}}>MONTHLY TOTAL</div><div style={{fontSize:18,fontWeight:800,color:C.red,marginTop:3}}>{pfx} {fmt(activeMo)}</div></div>
        <div style={{background:C.orange+"12",border:`1px solid ${C.orange}33`,borderRadius:12,padding:"11px 13px"}}><div style={{fontSize:9,color:C.orange,letterSpacing:1.5,fontWeight:700}}>TOTAL OWED</div><div style={{fontSize:18,fontWeight:800,color:C.orange,marginTop:3}}>{pfx} {fmt(totalOwed,0)}</div></div>
      </div>

      <div style={{background:bcCur.bg,border:`1px solid ${bcCur.border}`,borderRadius:12,padding:"11px 14px",marginBottom:10}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:5}}>
          <div style={{fontSize:11,fontWeight:700,color:bcCur.text}}>Current Burden {bcCur.label}</div>
          <div style={{fontSize:22,fontWeight:800,color:bcCur.text}}>{curBurden.toFixed(0)}%</div>
        </div>
        <div style={{height:7,background:"#ffffff15",borderRadius:7,overflow:"hidden"}}><div style={{height:"100%",background:bcCur.text,width:`${Math.min(curBurden,100)}%`,borderRadius:7}}/></div>
      </div>

      <div style={{background:C.card2,border:`1px solid ${C.blue}33`,borderRadius:12,padding:"12px 14px",marginBottom:10}}>
        <div style={{fontSize:10,color:C.blue,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>🧮 SIMULATE NEW LOAN</div>
        <input type="number" value={simMo} onChange={e=>setSimMo(e.target.value)} placeholder={`New loan/mo (${pfx})`}
          style={{...inp,marginBottom:simMo?8:0}}/>
        {simMo&&<div style={{background:bcNew.bg,border:`1px solid ${bcNew.border}`,borderRadius:9,padding:"9px 12px"}}>
          <div style={{display:"flex",justifyContent:"space-between"}}>
            <div style={{fontSize:11,fontWeight:700,color:bcNew.text}}>After: {bcNew.label}</div>
            <div style={{fontSize:20,fontWeight:800,color:bcNew.text}}>{newBurden.toFixed(0)}%</div>
          </div>
          <div style={{fontSize:10,color:C.muted,marginTop:4}}>{newBurden<=50?"✅ Manageable":"⚠️ Think carefully"}</div>
        </div>}
      </div>

      <button onClick={applyMonth} style={{width:"100%",padding:"12px",borderRadius:11,border:`1px solid ${applied?C.green+"66":C.accent+"55"}`,background:applied?C.green+"14":C.accent+"14",color:applied?C.green:C.accent,cursor:"pointer",fontSize:13,fontWeight:700,marginBottom:14}}>
        {applied?`✅ Applied for ${mo} ${yr}`:`⚡ Apply ${mo} ${yr} Loan Deductions`}
      </button>

      {groups.map(grp=>{
        const items=loans.filter(l=>(l.group||"Other")===grp);
        const grpMo=items.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
        return(
          <div key={grp} style={{marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",paddingBottom:6,marginBottom:7,borderBottom:`1px solid ${C.border}`}}>
              <div style={{fontSize:12,fontWeight:700,color:C.blue}}>{grp}</div>
              <div style={{fontSize:12,fontWeight:700,color:C.red}}>{pfx} {fmt(grpMo)}/mo</div>
            </div>
            {items.map(l=>{
              const b=calcBal(l.from,l.months,l.monthly,mo,yr);
              const total=l.months?l.monthly*l.months:null;
              const done=b!==null&&b<=0;
              const pct=total?Math.max(4,(1-(b||0)/total)*100):100;
              const deductAcc=[...(data.accounts.sgd||[]),...(data.accounts.myr||[])].find(a=>a.id===l.deduct_from);
              return(
                <div key={l.id} style={{background:C.card2,border:`1px solid ${done?C.green+"44":C.border}`,borderRadius:11,padding:"11px 13px",marginBottom:6,opacity:done?.5:1}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:6}}>
                    <div style={{flex:1}}>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <div style={{width:7,height:7,borderRadius:"50%",background:CAT_COL[l.cat]||C.muted,flexShrink:0}}/>
                        <div style={{fontSize:13,fontWeight:600,color:done?C.green:C.text}}>{done?"✔ ":""}{l.desc}</div>
                      </div>
                      <div style={{fontSize:10,color:C.muted,marginTop:2,marginLeft:13}}>
                        Until {calcUntil(l.from,l.months)}
                        {deductAcc&&<span style={{color:C.blue,marginLeft:8}}>{deductAcc.icon||"💳"} {deductAcc.label} · {l.deduct_date||2}th</span>}
                      </div>
                      {l.last_payment&&l.last_payment!==l.monthly&&<div style={{fontSize:10,color:C.orange,marginLeft:13}}>Last: {pfx} {fmt(l.last_payment)}</div>}
                    </div>
                    <div style={{textAlign:"right",marginLeft:8}}>
                      <div style={{fontSize:13,fontWeight:700,color:C.red}}>{pfx} {fmt(l.monthly)}/mo</div>
                      {b!==null&&b>0&&<div style={{fontSize:10,color:C.orange}}>Bal: {pfx} {b.toLocaleString("en",{maximumFractionDigits:0})}</div>}
                    </div>
                    <button onClick={()=>save({...data,[key]:data[key].filter(x=>x.id!==l.id)})} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:16,paddingLeft:7,flexShrink:0}}>×</button>
                  </div>
                  {!done&&total&&<div style={{height:3,background:C.border,borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",background:CAT_COL[l.cat],width:`${pct}%`,transition:"width .4s"}}/></div>}
                </div>
              );
            })}
          </div>
        );
      })}

      {adding?(
        <div style={{background:C.card2,border:`1px solid ${C.accent}44`,borderRadius:14,padding:14,marginTop:8}}>
          <div style={{fontSize:13,fontWeight:700,color:C.accent,marginBottom:12}}>Add {pfx} Loan</div>
          {[["DESCRIPTION","desc",fdProps],["START MONTH","from",null],["PAYMENT PER MONTH ("+pfx+")","monthly",fmProps],["LAST PAYMENT ("+pfx+") — if different","last",flProps],["TOTAL MONTHS (0 = ongoing)","months",fmoProps]].map(([lbl,fld,props])=>(
            <div key={fld} style={{marginBottom:9}}>
              <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:4}}>{lbl}</div>
              {props?<input {...props} style={inp}/>:fld==="from"?<input value={formFrom} onChange={e=>setFormFrom(e.target.value)} style={inp}/>:null}
            </div>
          ))}
          <div style={{marginBottom:9}}>
            <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>BANK / GROUP</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:6}}>
              {[...new Set(loans.map(l=>l.group).filter(Boolean))].map(g=>(
                <button key={g} onClick={()=>setFormGroup(g)} style={{padding:"5px 9px",borderRadius:7,border:`1px solid ${formGroup===g?C.accent:C.border}`,background:formGroup===g?C.accent+"18":"transparent",color:formGroup===g?C.accent:C.muted,cursor:"pointer",fontSize:11,fontWeight:formGroup===g?700:400}}>{g}</button>
              ))}
            </div>
            <input value={formGroup} onChange={e=>setFormGroup(e.target.value)} placeholder="Or type new..." style={inp}/>
          </div>
          <AccountPicker label="DEDUCT FROM ACCOUNT" selected={formDeductFrom} onSelect={setFormDeductFrom} accounts={data.accounts} accent={C.accent}/>
          <div style={{marginBottom:9}}>
            <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>DEDUCT DATE</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4,marginBottom:6}}>
              {Array.from({length:28},(_,i)=>i+1).map(d=>(
                <button key={d} onClick={()=>setFormDeductDate(String(d))} style={{padding:"7px 2px",borderRadius:7,border:`1px solid ${formDeductDate===String(d)?C.blue:C.border}`,background:formDeductDate===String(d)?C.blue+"22":"transparent",color:formDeductDate===String(d)?C.blue:C.muted,cursor:"pointer",fontSize:11,fontWeight:formDeductDate===String(d)?700:400,textAlign:"center"}}>{d}</button>
              ))}
            </div>
            <div style={{fontSize:11,color:C.blue}}>Selected: Day {formDeductDate}</div>
          </div>
          <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>CATEGORY</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,marginBottom:10}}>
            {Object.entries(CAT_LABELS).map(([v,l])=>(
              <button key={v} onClick={()=>setFormCat(v)} style={{padding:"7px",borderRadius:8,border:`1px solid ${formCat===v?CAT_COL[v]:C.border}`,background:formCat===v?CAT_COL[v]+"22":"transparent",color:formCat===v?CAT_COL[v]:C.muted,cursor:"pointer",fontSize:12,fontWeight:formCat===v?700:400}}>{l}</button>
            ))}
          </div>
          {formMonthly&&salEq>0&&(()=>{const a=parseFloat(formMonthly)||0;const ns=cur==="sgd"?curLoanSGD+a:curLoanSGD;const nm=cur==="myr"?curLoanMYR+a:curLoanMYR;const nb=(ns+nm/fx)/salEq*100;const nbc=burdenColor(nb);return(
            <div style={{background:nbc.bg,border:`1px solid ${nbc.border}`,borderRadius:9,padding:"9px 12px",marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between"}}><div style={{fontSize:11,fontWeight:700,color:nbc.text}}>After adding: {nbc.label}</div><div style={{fontSize:18,fontWeight:800,color:nbc.text}}>{nb.toFixed(0)}%</div></div>
            </div>
          );})()}
          <div style={{display:"flex",gap:7}}>
            <button onClick={resetForm} style={{flex:1,padding:"10px",borderRadius:9,border:`1px solid ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer"}}>Cancel</button>
            <button onClick={()=>{
              const nl={id:Date.now(),desc:formDesc,group:formGroup,from:formFrom,monthly:parseFloat(formMonthly)||0,last_payment:parseFloat(formLastPay)||parseFloat(formMonthly)||0,months:parseInt(formMonths)||0,cat:formCat,deduct_from:formDeductFrom,deduct_date:parseInt(formDeductDate)||2};
              save({...data,[key]:[...data[key],nl]});resetForm();
            }} style={{flex:1,padding:"10px",borderRadius:9,border:"none",background:C.accent,color:"#000",fontWeight:700,cursor:"pointer",fontSize:14}}>Add Loan</button>
          </div>
        </div>
      ):(
        <button onClick={()=>setAdding(true)} style={{width:"100%",padding:"11px",borderRadius:11,border:`2px dashed ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer",fontSize:13,marginTop:4}}>+ Add New Loan</button>
      )}
    </div>
  );
}

// ─── OWED PAGE ────────────────────────────────────────────────────────────────
function OwedPage({data,save}){
  const[adding,setAdding]=useState(false);
  const[viewTx,setViewTx]=useState(null);
  const[addingPayment,setAddingPayment]=useState(null);
  const[payToAccount,setPayToAccount]=useState("");
  const[payNote,setPayNote,payNoteProps]=useStableInput("");
  const[payAmt,setPayAmt,payAmtProps]=useStableInput("");
  const[formName,setFormName,fnProps]=useStableInput("");
  const[formAmt,setFormAmt,faProps]=useStableInput("");
  const[formNote,setFormNote,foProps]=useStableInput("");
  const[formIcon,setFormIcon]=useState("👤");
  const[formCurrency,setFormCurrency]=useState("SGD");
  const[iconPick,setIconPick]=useState(false);
  const ICONS=["👤","👨","👩","👦","👧","👨‍💼","👩‍💼","🧑","😊","🤝","💁","🙋","👴","👵"];
  const debts=data.debts||[];
  const active=debts.filter(d=>d.status!=="settled");
  const settled=debts.filter(d=>d.status==="settled");
  const totSGD=active.filter(d=>d.currency==="SGD").reduce((s,d)=>s+(Number(d.amount)-Number(d.paid||0)),0);
  const totMYR=active.filter(d=>d.currency==="MYR").reduce((s,d)=>s+(Number(d.amount)-Number(d.paid||0)),0);

  const add=()=>{
    if(!formName||!formAmt)return;
    save({...data,debts:[{id:Date.now(),name:formName,icon:formIcon,amount:parseFloat(formAmt)||0,paid:0,currency:formCurrency,note:formNote,date:new Date().toLocaleDateString("en-GB"),status:"active",history:[]},...debts]});
    setAdding(false);setFormName("");setFormAmt("");setFormNote("");setFormIcon("👤");
  };

  const addPayment=(id,toAccId)=>{
    const amt=parseFloat(payAmt);if(!amt)return;
    const debt=debts.find(d=>d.id===id);
    const updated=debts.map(d=>{
      if(d.id!==id)return d;
      const np=Math.min(Number(d.amount),Number(d.paid||0)+amt);
      const entry={id:Date.now(),date:new Date().toLocaleDateString("en-GB"),amount:amt,note:payNote||"Payment received",to_account:toAccId};
      return{...d,paid:np,status:np>=Number(d.amount)?"settled":"active",history:[entry,...(d.history||[])]};
    });
    let nd={...data,debts:updated};
    if(toAccId&&debt){
      const cur=debt.currency==="SGD"?"sgd":"myr";
      const newAccs=(nd.accounts[cur]||[]).map(a=>a.id!==toAccId?a:{...a,balance:Number(a.balance)+amt});
      nd={...nd,accounts:{...nd.accounts,[cur]:newAccs}};
      const acc=[...(data.accounts.sgd||[]),...(data.accounts.myr||[])].find(a=>a.id===toAccId);
      const tx={id:Date.now(),month:data.current_month,year:data.current_year,date:new Date().toLocaleDateString("en-GB"),type:"income",desc:`Payment from ${debt.name}`,amount:amt,currency:debt.currency,account_id:toAccId,account_label:acc?.label||"",category:"Income",is_loan:false};
      nd={...nd,transactions:[tx,...(nd.transactions||[])]};
    }
    save(nd);setAddingPayment(null);setPayAmt("");setPayNote("");setPayToAccount("");
  };

  const settle=id=>save({...data,debts:debts.map(d=>{if(d.id!==id)return d;const entry={id:Date.now(),date:new Date().toLocaleDateString("en-GB"),amount:Number(d.amount)-Number(d.paid||0),note:"Settled in full"};return{...d,paid:d.amount,status:"settled",history:[entry,...(d.history||[])]};})});
  const reopen=id=>save({...data,debts:debts.map(d=>d.id===id?{...d,status:"active"}:d)});
  const del=id=>save({...data,debts:debts.filter(d=>d.id!==id)});

  if(viewTx){
    const d=debts.find(x=>x.id===viewTx);if(!d)return null;
    const pfx=d.currency==="SGD"?"SGD":"RM";
    const rem=Number(d.amount)-Number(d.paid||0);
    return(
      <div style={{padding:16}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
          <button onClick={()=>setViewTx(null)} style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:9,padding:"6px 12px",color:C.text,cursor:"pointer",fontSize:13}}>← Back</button>
          <div style={{fontSize:16,fontWeight:700}}>{d.icon} {d.name}</div>
        </div>
        <div style={{background:"#f59e0b14",border:"1px solid #f59e0b44",borderRadius:14,padding:"13px 15px",marginBottom:14}}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
            <div><div style={{fontSize:10,color:C.muted}}>TOTAL OWED</div><div style={{fontSize:20,fontWeight:800,color:"#f59e0b"}}>{pfx} {fmt(d.amount)}</div></div>
            <div style={{textAlign:"right"}}><div style={{fontSize:10,color:C.muted}}>REMAINING</div><div style={{fontSize:20,fontWeight:800,color:rem>0?"#f59e0b":C.green}}>{pfx} {fmt(rem)}</div></div>
          </div>
          <div style={{height:6,background:"#ffffff15",borderRadius:6,overflow:"hidden"}}><div style={{height:"100%",background:"#f59e0b",width:`${(Number(d.paid||0)/Number(d.amount))*100}%`,borderRadius:6}}/></div>
        </div>
        {d.status!=="settled"&&(
          addingPayment
          ?<div style={{background:C.card2,border:`1px solid ${C.accent}44`,borderRadius:12,padding:13,marginBottom:14}}>
              <div style={{fontSize:12,fontWeight:700,color:C.accent,marginBottom:10}}>Record Payment</div>
              <div style={{marginBottom:8}}><div style={{fontSize:9,color:C.muted,marginBottom:4}}>AMOUNT ({pfx})</div>
                <input type="number" {...payAmtProps} style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:16,fontWeight:700,boxSizing:"border-box",outline:"none"}}/></div>
              <div style={{marginBottom:8}}>
                <div style={{fontSize:9,color:C.muted,marginBottom:6}}>RECEIVE INTO ACCOUNT</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                  {[...(data.accounts[d.currency==="SGD"?"sgd":"myr"]||[])].map(a=>(
                    <button key={a.id} onClick={()=>setPayToAccount(payToAccount===a.id?"":a.id)}
                      style={{padding:"5px 9px",borderRadius:7,border:`1px solid ${payToAccount===a.id?(a.color||C.accent):C.border}`,background:payToAccount===a.id?(a.color||C.accent)+"18":"transparent",color:payToAccount===a.id?(a.color||C.accent):C.muted,cursor:"pointer",fontSize:11,fontWeight:payToAccount===a.id?700:400}}>
                      {a.icon||"🏦"} {a.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{marginBottom:10}}><div style={{fontSize:9,color:C.muted,marginBottom:4}}>NOTE</div>
                <input {...payNoteProps} placeholder="e.g. Cash, bank transfer" style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:13,boxSizing:"border-box",outline:"none"}}/></div>
              <div style={{display:"flex",gap:7}}>
                <button onClick={()=>setAddingPayment(null)} style={{flex:1,padding:"9px",borderRadius:8,border:`1px solid ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer"}}>Cancel</button>
                <button onClick={()=>addPayment(d.id,payToAccount)} style={{flex:1,padding:"9px",borderRadius:8,border:"none",background:C.accent,color:"#000",fontWeight:700,cursor:"pointer"}}>Record</button>
              </div>
            </div>
          :<button onClick={()=>setAddingPayment(d.id)} style={{width:"100%",padding:"11px",borderRadius:10,border:"1px solid #f59e0b44",background:"#f59e0b14",color:"#f59e0b",cursor:"pointer",fontSize:13,fontWeight:700,marginBottom:14}}>+ Record Payment</button>
        )}
        <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>PAYMENT HISTORY</div>
        {!(d.history||[]).length&&<div style={{textAlign:"center",color:C.muted,padding:"16px 0",fontSize:13}}>No payments yet</div>}
        {(d.history||[]).map(h=>{
          const recAcc=[...(data.accounts.sgd||[]),...(data.accounts.myr||[])].find(a=>a.id===h.to_account);
          return(
            <div key={h.id} style={{background:C.card2,border:`1px solid ${C.green}33`,borderRadius:10,padding:"10px 13px",marginBottom:7,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div><div style={{fontSize:13,fontWeight:500}}>{h.note||"Payment"}</div>
                <div style={{fontSize:10,color:C.muted}}>{h.date}{recAcc?` → ${recAcc.icon||"🏦"} ${recAcc.label}`:""}</div></div>
              <div style={{fontSize:14,fontWeight:700,color:C.green}}>+{pfx} {fmt(h.amount)}</div>
            </div>
          );
        })}
      </div>
    );
  }

  return(
    <div style={{padding:16}}>
      <div style={{background:"linear-gradient(145deg,#1a1000,#181c26)",border:"1px solid #f59e0b44",borderRadius:16,padding:"15px 16px",marginBottom:14,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <div style={{fontSize:10,color:C.muted,letterSpacing:2,fontWeight:600,marginBottom:4}}>PEOPLE OWE ME</div>
          {totSGD>0&&<div style={{fontSize:22,fontWeight:800,color:"#f59e0b"}}>SGD {fmt(totSGD)}</div>}
          {totMYR>0&&<div style={{fontSize:22,fontWeight:800,color:"#fbbf24"}}>RM {fmt(totMYR)}</div>}
          {!totSGD&&!totMYR&&<div style={{fontSize:17,fontWeight:700,color:C.green}}>All clear! 🎉</div>}
          <div style={{fontSize:10,color:C.muted,marginTop:3}}>{active.length} active · {settled.length} settled</div>
        </div>
        <div style={{fontSize:38}}>🤝</div>
      </div>

      {!adding
        ?<button onClick={()=>setAdding(true)} style={{width:"100%",padding:"11px",borderRadius:11,border:`2px dashed ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer",fontSize:13,marginBottom:14}}>+ Add Person Who Owes Me</button>
        :<div style={{background:C.card2,border:"1px solid #f59e0b44",borderRadius:14,padding:14,marginBottom:14}}>
          <div style={{fontSize:13,fontWeight:700,color:"#f59e0b",marginBottom:11}}>New Record</div>
          <div style={{display:"flex",gap:8,marginBottom:10}}>
            <div style={{position:"relative"}}>
              <button onClick={()=>setIconPick(!iconPick)} style={{fontSize:22,background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,width:44,height:44,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>{formIcon}</button>
              {iconPick&&<div style={{position:"absolute",top:48,left:0,background:C.card,border:`1px solid ${C.border}`,borderRadius:12,padding:8,zIndex:50,display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:3,boxShadow:"0 8px 24px rgba(0,0,0,.7)",width:156}}>
                {ICONS.map(ic=><button key={ic} onClick={()=>{setFormIcon(ic);setIconPick(false);}} style={{fontSize:20,background:formIcon===ic?C.accent+"22":"transparent",border:`1px solid ${formIcon===ic?C.accent:C.border}`,borderRadius:7,width:34,height:34,cursor:"pointer"}}>{ic}</button>)}
              </div>}
            </div>
            <input {...fnProps} placeholder="Person's name" style={{flex:1,background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",color:C.text,fontSize:14,fontWeight:600,outline:"none"}}/>
          </div>
          <div style={{display:"flex",gap:8,marginBottom:9}}>
            <input type="number" {...faProps} placeholder="Amount owed" style={{flex:1,background:C.bg,border:`1px solid ${C.border}`,borderRadius:9,padding:"10px 12px",color:C.text,fontSize:14,outline:"none"}}/>
            <div style={{display:"flex",gap:5}}>
              {["SGD","MYR"].map(c=><button key={c} onClick={()=>setFormCurrency(c)} style={{padding:"10px 10px",borderRadius:9,border:`1px solid ${formCurrency===c?"#f59e0b":C.border}`,background:formCurrency===c?"#f59e0b22":"transparent",color:formCurrency===c?"#f59e0b":C.muted,cursor:"pointer",fontSize:12,fontWeight:formCurrency===c?700:400}}>{c}</button>)}
            </div>
          </div>
          <input {...foProps} placeholder="Note (e.g. dinner, trip...)" style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:9,padding:"10px 12px",color:C.text,fontSize:12,boxSizing:"border-box",outline:"none",marginBottom:10}}/>
          <div style={{display:"flex",gap:7}}>
            <button onClick={()=>setAdding(false)} style={{flex:1,padding:"10px",borderRadius:9,border:`1px solid ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer"}}>Cancel</button>
            <button onClick={add} style={{flex:1,padding:"10px",borderRadius:9,border:"none",background:"#f59e0b",color:"#000",fontWeight:700,cursor:"pointer",fontSize:14}}>Add</button>
          </div>
        </div>
      }

      {active.length>0&&<>
        <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>OUTSTANDING</div>
        {active.map(d=>{
          const rem=Number(d.amount)-Number(d.paid||0);
          const pct=(Number(d.paid||0)/Number(d.amount))*100;
          const pfx=d.currency==="SGD"?"SGD":"RM";
          return(
            <div key={d.id} style={{background:C.card2,border:"1px solid #f59e0b33",borderRadius:13,padding:"13px 14px",marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:9}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div style={{fontSize:28}}>{d.icon}</div>
                  <div><div style={{fontSize:14,fontWeight:700}}>{d.name}</div>
                    {d.note&&<div style={{fontSize:11,color:C.muted,marginTop:1}}>{d.note}</div>}
                    <div style={{fontSize:10,color:C.muted,marginTop:1}}>Since {d.date}</div></div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontSize:20,fontWeight:800,color:"#f59e0b"}}>{pfx} {fmt(rem)}</div>
                  <div style={{fontSize:10,color:C.muted}}>of {pfx} {fmt(d.amount)}</div>
                </div>
              </div>
              <div style={{height:5,background:"#ffffff12",borderRadius:5,overflow:"hidden",marginBottom:10}}><div style={{height:"100%",background:"#f59e0b",width:`${pct}%`,borderRadius:5}}/></div>
              <div style={{display:"flex",gap:7,alignItems:"center"}}>
                <button onClick={()=>setViewTx(d.id)} style={{flex:1,padding:"7px",borderRadius:8,border:"1px solid #f59e0b44",background:"#f59e0b11",color:"#f59e0b",cursor:"pointer",fontSize:12,fontWeight:600}}>📋 History ({(d.history||[]).length})</button>
                <button onClick={()=>settle(d.id)} style={{flex:1,padding:"7px",borderRadius:8,border:`1px solid ${C.green}44`,background:C.green+"11",color:C.green,cursor:"pointer",fontSize:12,fontWeight:600}}>✔ Settled</button>
                <button onClick={()=>del(d.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:18}}>×</button>
              </div>
            </div>
          );
        })}
      </>}

      {settled.length>0&&<>
        <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,margin:"14px 0 8px"}}>SETTLED ✔</div>
        {settled.map(d=>(
          <div key={d.id} style={{background:C.card2,border:`1px solid ${C.green}33`,borderRadius:11,padding:"10px 13px",marginBottom:7,display:"flex",justifyContent:"space-between",alignItems:"center",opacity:.6}}>
            <div style={{display:"flex",alignItems:"center",gap:9}}>
              <div style={{fontSize:22}}>{d.icon}</div>
              <div><div style={{fontSize:13,fontWeight:600,color:C.green}}>✔ {d.name}</div>{d.note&&<div style={{fontSize:10,color:C.muted}}>{d.note}</div>}</div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:7}}>
              <button onClick={()=>setViewTx(d.id)} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:6,color:C.muted,cursor:"pointer",fontSize:10,padding:"3px 7px"}}>📋</button>
              <div style={{fontSize:13,fontWeight:700,color:C.green}}>{d.currency==="SGD"?"SGD":"RM"} {fmt(d.amount)}</div>
              <button onClick={()=>reopen(d.id)} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:6,color:C.muted,cursor:"pointer",fontSize:10,padding:"3px 7px"}}>↩</button>
              <button onClick={()=>del(d.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:17}}>×</button>
            </div>
          </div>
        ))}
      </>}

      {!debts.length&&!adding&&<div style={{textAlign:"center",padding:"40px 0",color:C.muted}}><div style={{fontSize:44,marginBottom:10}}>🤝</div><div style={{fontSize:14}}>No records yet</div></div>}
    </div>
  );
}
