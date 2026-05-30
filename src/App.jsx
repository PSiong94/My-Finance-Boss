import { useState, useEffect, useCallback } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const STORAGE_KEY = "myfinance_v5";
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MO_IDX = m => MONTHS.indexOf(m);
const fmt = (n, pfx="") => pfx + Number(n||0).toLocaleString("en",{minimumFractionDigits:2,maximumFractionDigits:2});

// ─── Default Data ─────────────────────────────────────────────────────────────
const DEFAULT_DATA = {
  current_month:"Jun", current_year:2026,
  salary:{ sgd:0, myr:0 },
  accounts:{
    sgd:[
      {id:"dbs",    label:"DBS Savings",    icon:"🏦", type:"savings", balance:2000, color:"#0066cc"},
      {id:"mb_sgd", label:"Maybank SGD",     icon:"🏦", type:"savings", balance:3000, color:"#f5a623"},
      {id:"hsbc",   label:"HSBC CC ·8869",  icon:"💳", type:"credit",  balance:0,    color:"#cc0000"},
      {id:"citi",   label:"CITI CC ·4573",  icon:"💳", type:"credit",  balance:0,    color:"#003087"},
      {id:"sc",     label:"SC CC ·0910",    icon:"💳", type:"credit",  balance:0,    color:"#1d6535"},
      {id:"petty",  label:"Petty Cash",     icon:"💵", type:"cash",    balance:500,  color:"#666"},
    ],
    myr:[
      {id:"am_save",label:"AmBank Savings", icon:"🏦", type:"savings", balance:5000,  color:"#e94560"},
      {id:"mb_fd",  label:"Maybank FD",     icon:"🔒", type:"savings", balance:15000, color:"#f5a623"},
      {id:"mb_myr", label:"Maybank Savings",icon:"🏦", type:"savings", balance:1000,  color:"#f5a623"},
      {id:"uob",    label:"UOB CC ·8861",   icon:"💳", type:"credit",  balance:0,     color:"#ee1c25"},
      {id:"am_cc",  label:"AM CC ·8768",    icon:"💳", type:"credit",  balance:0,     color:"#e94560"},
      {id:"mb_cc",  label:"Maybank CC ·1009",icon:"💳",type:"credit",  balance:0,     color:"#f5a623"},
    ],
  },
  loans_sgd:[
    {id:1,  desc:"Mei Mei Rental",    group:"Rental",       monthly:100,    months:0,  from:"Jun 2026", cat:"permanent", deduct_from:"dbs",  deduct_day:2},
    {id:2,  desc:"Gor Gor Rental",    group:"Rental",       monthly:100,    months:0,  from:"Jun 2026", cat:"permanent", deduct_from:"dbs",  deduct_day:2},
    {id:3,  desc:"Insurance",         group:"HSBC ·8869",   monthly:91.89,  months:0,  from:"Jun 2026", cat:"permanent", deduct_from:"hsbc", deduct_day:2},
    {id:4,  desc:"iPad Mini",         group:"HSBC ·8869",   monthly:49.08,  months:5,  from:"Jul 2026", cat:"6m",        deduct_from:"hsbc", deduct_day:2},
    {id:5,  desc:"HSBC 360",          group:"HSBC ·8869",   monthly:138.16, months:6,  from:"Jul 2026", cat:"6m",        deduct_from:"hsbc", deduct_day:2},
    {id:6,  desc:"Travel Deposit",    group:"CITI ·4573",   monthly:291.66, months:4,  from:"Jul 2026", cat:"6m",        deduct_from:"citi", deduct_day:2},
    {id:7,  desc:"Instalment 1",      group:"CITI ·4573",   monthly:132.48, months:12, from:"Jul 2026", cat:"13m",       deduct_from:"citi", deduct_day:2},
    {id:8,  desc:"Instalment 2",      group:"CITI ·4573",   monthly:175.83, months:12, from:"Jul 2026", cat:"13m",       deduct_from:"citi", deduct_day:2},
    {id:9,  desc:"Travel Balance",    group:"SC ·0910",     monthly:126.33, months:7,  from:"Jul 2026", cat:"13m",       deduct_from:"sc",   deduct_day:2},
    {id:10, desc:"Instalment",        group:"SC ·0910",     monthly:99.83,  months:4,  from:"Jul 2026", cat:"6m",        deduct_from:"sc",   deduct_day:2},
    {id:11, desc:"Investment 1",      group:"SC ·0910",     monthly:77.14,  months:12, from:"Jul 2026", cat:"13m",       deduct_from:"sc",   deduct_day:2},
    {id:12, desc:"Investment 2",      group:"SC ·0910",     monthly:54.96,  months:12, from:"Jul 2026", cat:"13m",       deduct_from:"sc",   deduct_day:2},
  ],
  loans_myr:[
    {id:1,  desc:"Personal Loan (5th)",group:"Alliance PL", monthly:2067.92,months:54, from:"Jul 2026", cat:"long",      deduct_from:"am_save",deduct_day:2},
    {id:2,  desc:"除毛 Instalment",   group:"UOB ·8861",   monthly:208.33, months:5,  from:"Jul 2026", cat:"6m",        deduct_from:"uob",  deduct_day:2},
    {id:3,  desc:"Insurance",         group:"UOB ·8861",   monthly:350,    months:0,  from:"Jun 2026", cat:"permanent", deduct_from:"uob",  deduct_day:2},
    {id:4,  desc:"Batu Internet",     group:"UOB ·8861",   monthly:72.10,  months:0,  from:"Jun 2026", cat:"permanent", deduct_from:"uob",  deduct_day:2},
    {id:5,  desc:"Instalment",        group:"UOB ·8861",   monthly:294.35, months:36, from:"Jul 2026", cat:"long",      deduct_from:"uob",  deduct_day:2},
    {id:6,  desc:"iPhone Instalment", group:"AM ·8768",    monthly:444,    months:6,  from:"Jul 2026", cat:"6m",        deduct_from:"am_cc",deduct_day:2},
    {id:7,  desc:"CC Loan",           group:"AM ·8768",    monthly:312.50, months:19, from:"Jul 2026", cat:"long",      deduct_from:"am_cc",deduct_day:2},
    {id:8,  desc:"Future House",      group:"Maybank ·1009",monthly:318,   months:59, from:"Jul 2026", cat:"long",      deduct_from:"mb_cc",deduct_day:2},
    {id:9,  desc:"BT Oct 2026",       group:"Maybank ·1009",monthly:344.18,months:4,  from:"Jul 2026", cat:"6m",        deduct_from:"mb_cc",deduct_day:2},
    {id:10, desc:"BT Nov 2026 (a)",   group:"Maybank ·1009",monthly:317.75,months:5,  from:"Jul 2026", cat:"6m",        deduct_from:"mb_cc",deduct_day:2},
    {id:11, desc:"BT Nov 2026 (b)",   group:"Maybank ·1009",monthly:121.58,months:5,  from:"Jul 2026", cat:"6m",        deduct_from:"mb_cc",deduct_day:2},
    {id:12, desc:"BT Nov 2026 (c)",   group:"Maybank ·1009",monthly:301.18,months:5,  from:"Jul 2026", cat:"6m",        deduct_from:"mb_cc",deduct_day:2},
    {id:13, desc:"BT Dec 2026 (a)",   group:"Maybank ·1009",monthly:205.33,months:6,  from:"Jul 2026", cat:"6m",        deduct_from:"mb_cc",deduct_day:2},
    {id:14, desc:"BT Dec 2026 (b)",   group:"Maybank ·1009",monthly:193.63,months:6,  from:"Jul 2026", cat:"6m",        deduct_from:"mb_cc",deduct_day:2},
    {id:15, desc:"BT Jan 2027",       group:"Maybank ·1009",monthly:365.20,months:7,  from:"Jul 2026", cat:"13m",       deduct_from:"mb_cc",deduct_day:2},
  ],
  transactions:[
    {id:1, month:"Jun", year:2026, date:"02/06/2026", type:"expense", desc:"DBC Payment", amount:600, currency:"SGD", account_id:"petty", account_label:"Petty Cash", category:"Others", is_loan:false},
  ],
  debts:[],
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

const CAT_COL={permanent:"#38bdf8","6m":"#6ee7b7","13m":"#a78bfa",long:"#f59e0b"};
const C={bg:"#0a0c10",card:"#12151c",card2:"#181c26",border:"#1e2330",
  accent:"#6ee7b7",blue:"#38bdf8",purple:"#a78bfa",orange:"#f59e0b",
  red:"#f87171",green:"#34d399",muted:"#4b5563",text:"#f1f5f9",
  white:"#ffffff"};

// Burden color
const burdenColor=(pct)=>{
  if(pct<=25)return{bg:"#14532d",border:"#16a34a",text:"#4ade80",label:"✅ Comfortable"};
  if(pct<=50)return{bg:"#713f12",border:"#d97706",text:"#fbbf24",label:"⚠️ Moderate"};
  if(pct<=75)return{bg:"#7c2d12",border:"#ea580c",text:"#fb923c",label:"🔶 Heavy"};
  return{bg:"#450a0a",border:"#dc2626",text:"#f87171",label:"🚨 Critical"};
};

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App(){
  const[data,setData]=useState(null);
  const[tab,setTab]=useState(0);
  useEffect(()=>{(async()=>{try{const r=await window.storage.get(STORAGE_KEY);setData(r?JSON.parse(r.value):DEFAULT_DATA);}catch{setData(DEFAULT_DATA);}})();},[]);
  const save=useCallback(async nd=>{setData(nd);try{await window.storage.set(STORAGE_KEY,JSON.stringify(nd));}catch{}},[]);
  if(!data)return <div style={{background:C.bg,minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",color:C.accent,fontSize:16,fontFamily:"system-ui"}}>Loading...</div>;

  const TABS=[{icon:"🏠",label:"Home"},{icon:"🏦",label:"Savings"},{icon:"📋",label:"Daily"},{icon:"💳",label:"Loans"},{icon:"🤝",label:"Owed"}];

  return(
    <div style={{background:C.bg,minHeight:"100vh",fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Display',system-ui,sans-serif",color:C.text,maxWidth:480,margin:"0 auto",paddingBottom:80,WebkitFontSmoothing:"antialiased"}}>
      <MonthBar data={data} save={save}/>
      <div style={{overflowY:"auto"}}>
        {tab===0&&<HomePage data={data} save={save}/>}
        {tab===1&&<SavingsPage data={data} save={save}/>}
        {tab===2&&<DailyPage data={data} save={save}/>}
        {tab===3&&<LoansPage data={data} save={save}/>}
        {tab===4&&<OwedPage data={data} save={save}/>}
      </div>
      <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:C.card,borderTop:`1px solid ${C.border}`,display:"flex",paddingBottom:"env(safe-area-inset-bottom,8px)",zIndex:100}}>
        {TABS.map((t,i)=>(
          <button key={i} onClick={()=>setTab(i)} style={{flex:1,padding:"10px 4px 6px",background:"none",border:"none",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:2,color:tab===i?C.accent:C.muted,transition:"color .2s"}}>
            <span style={{fontSize:20}}>{t.icon}</span>
            <span style={{fontSize:9,fontWeight:tab===i?700:400,letterSpacing:.5}}>{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Month Bar ────────────────────────────────────────────────────────────────
function MonthBar({data,save}){
  const[open,setOpen]=useState(false);
  return(
    <div style={{background:C.card,borderBottom:`1px solid ${C.border}`,padding:"12px 16px",position:"sticky",top:0,zIndex:50}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div><div style={{fontSize:10,color:C.muted,letterSpacing:2,fontWeight:600}}>MY FINANCE</div>
          <div style={{fontSize:18,fontWeight:700,color:C.accent,letterSpacing:.5}}>{data.current_month} {data.current_year}</div></div>
        <button onClick={()=>setOpen(!open)} style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:20,padding:"6px 14px",color:C.blue,cursor:"pointer",fontSize:12,fontWeight:600}}>
          {open?"✕ Close":"📅 Change"}
        </button>
      </div>
      {open&&(
        <div style={{marginTop:10,background:C.card2,borderRadius:12,padding:12,border:`1px solid ${C.border}`}}>
          <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:4,marginBottom:8}}>
            {MONTHS.map(m=><button key={m} onClick={()=>save({...data,current_month:m})} style={{padding:"6px 2px",borderRadius:7,border:`1px solid ${data.current_month===m?C.accent:C.border}`,background:data.current_month===m?C.accent+"22":"transparent",color:data.current_month===m?C.accent:C.text,cursor:"pointer",fontSize:11,fontWeight:data.current_month===m?700:400}}>{m}</button>)}
          </div>
          <div style={{display:"flex",gap:5}}>
            {[2025,2026,2027,2028].map(y=><button key={y} onClick={()=>save({...data,current_year:y})} style={{flex:1,padding:"6px",borderRadius:7,border:`1px solid ${data.current_year===y?C.accent:C.border}`,background:data.current_year===y?C.accent+"22":"transparent",color:data.current_year===y?C.accent:C.text,cursor:"pointer",fontSize:12,fontWeight:data.current_year===y?700:400}}>{y}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── HOME PAGE ────────────────────────────────────────────────────────────────
function HomePage({data,save}){
  const{current_month:mo,current_year:yr}=data;
  const allAccSGD=data.accounts.sgd||[];
  const allAccMYR=data.accounts.myr||[];

  // Savings (non-credit)
  const savSGD=allAccSGD.filter(a=>a.type!=="credit").reduce((s,a)=>s+Number(a.balance),0);
  const savMYR=allAccMYR.filter(a=>a.type!=="credit").reduce((s,a)=>s+Number(a.balance),0);
  // Credit card owed
  const ccSGD=allAccSGD.filter(a=>a.type==="credit").reduce((s,a)=>s+Number(a.balance),0);
  const ccMYR=allAccMYR.filter(a=>a.type==="credit").reduce((s,a)=>s+Number(a.balance),0);
  // Active loan monthly
  const loanMoSGD=data.loans_sgd.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const loanMoMYR=data.loans_myr.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  // Total still owed on loans
  const loanTotSGD=data.loans_sgd.reduce((s,l)=>{const b=calcBal(l.from,l.months,l.monthly,mo,yr);return s+(b||0);},0);
  const loanTotMYR=data.loans_myr.reduce((s,l)=>{const b=calcBal(l.from,l.months,l.monthly,mo,yr);return s+(b||0);},0);

  const salary=data.salary||{sgd:0,myr:0};
  const totalSalSGD=Number(salary.sgd||0);
  const totalSalMYR=Number(salary.myr||0);

  // Debts owed to me
  const activeDebts=(data.debts||[]).filter(d=>d.status!=="settled");
  const debtSGD=activeDebts.filter(d=>d.currency==="SGD").reduce((s,d)=>s+(Number(d.amount)-Number(d.paid||0)),0);
  const debtMYR=activeDebts.filter(d=>d.currency==="MYR").reduce((s,d)=>s+(Number(d.amount)-Number(d.paid||0)),0);

  // This month transactions
  const txMo=(data.transactions||[]).filter(t=>t.month===mo&&t.year===yr);
  const incMo=txMo.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0);
  const expMo=txMo.filter(t=>t.type==="expense"&&!t.is_loan).reduce((s,t)=>s+Number(t.amount),0);

  // Burden calculation (loan/mo SGD + MYR÷3 vs salary)
  const totalLoanSGDeq=loanMoSGD+loanMoMYR/3;
  const totalSalSGDeq=totalSalSGD+totalSalMYR/3;
  const burdenPct=totalSalSGDeq>0?Math.min(100,(totalLoanSGDeq/totalSalSGDeq)*100):0;
  const bc=burdenColor(burdenPct);

  // Net worth
  const netWorth=(savSGD+savMYR/3)-(ccSGD+ccMYR/3)-(loanTotSGD+loanTotMYR/3)+(debtSGD+debtMYR/3);

  // Salary input inline
  const[editSal,setEditSal]=useState(false);

  const SalaryRow=({label,field,pfx})=>(
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${C.border}`}}>
      <span style={{fontSize:12,color:C.muted}}>{label}</span>
      {editSal
        ?<input type="number" defaultValue={salary[field]} onBlur={e=>save({...data,salary:{...salary,[field]:parseFloat(e.target.value)||0}})}
            style={{background:C.bg,border:`1px solid ${C.accent}`,borderRadius:7,padding:"4px 8px",color:C.accent,fontSize:14,fontWeight:700,width:120,textAlign:"right",outline:"none"}}/>
        :<span style={{fontSize:14,fontWeight:700,color:C.green}}>{pfx} {fmt(salary[field])}</span>
      }
    </div>
  );

  return(
    <div style={{padding:"16px 16px 8px"}}>

      {/* Net Worth Hero */}
      <div style={{background:`linear-gradient(145deg,${netWorth>=0?"#052e16":"#2d0a0a"},${C.card2})`,border:`1px solid ${netWorth>=0?C.green+"55":C.red+"55"}`,borderRadius:18,padding:"18px 18px",marginBottom:14}}>
        <div style={{fontSize:10,color:C.muted,letterSpacing:2,fontWeight:600,marginBottom:6}}>NET WORTH</div>
        <div style={{fontSize:34,fontWeight:800,color:netWorth>=0?C.green:C.red,letterSpacing:-.5}}>
          {netWorth>=0?"+":"−"}SGD {Math.abs(netWorth).toLocaleString("en",{maximumFractionDigits:0})}
        </div>
        <div style={{fontSize:11,color:C.muted,marginTop:4}}>Savings − CC Debt − Loans + Owed to me</div>
      </div>

      {/* 4 Big Cards */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
        {[
          {label:"💰 TOTAL SAVINGS",val:`SGD ${(savSGD+savMYR/3).toLocaleString("en",{maximumFractionDigits:0})}`,sub:`SGD ${fmt(savSGD)} · RM ${fmt(savMYR)}`,col:C.green},
          {label:"🔴 LOANS OWED",val:`SGD ${(loanTotSGD+loanTotMYR/3).toLocaleString("en",{maximumFractionDigits:0})}`,sub:`SGD ${fmt(loanTotSGD)} · RM ${fmt(loanTotMYR)}`,col:C.red},
          {label:"💳 CC DEBT",val:`SGD ${(ccSGD+ccMYR/3).toLocaleString("en",{maximumFractionDigits:0})}`,sub:`SGD ${fmt(ccSGD)} · RM ${fmt(ccMYR)}`,col:C.orange},
          {label:"🤝 OWED TO ME",val:debtSGD+debtMYR>0?`SGD ${(debtSGD+debtMYR/3).toLocaleString("en",{maximumFractionDigits:0})}`:"All clear!",sub:`${activeDebts.length} pending`,col:"#f59e0b"},
        ].map(({label,val,sub,col})=>(
          <div key={label} style={{background:col+"12",border:`1px solid ${col}33`,borderRadius:14,padding:"13px 13px"}}>
            <div style={{fontSize:9,color:col,letterSpacing:1.5,fontWeight:700,marginBottom:5}}>{label}</div>
            <div style={{fontSize:17,fontWeight:800,color:col,lineHeight:1.1}}>{val}</div>
            <div style={{fontSize:10,color:C.muted,marginTop:3}}>{sub}</div>
          </div>
        ))}
      </div>

      {/* Burden Meter */}
      <div style={{background:bc.bg,border:`1px solid ${bc.border}`,borderRadius:14,padding:"14px 16px",marginBottom:14}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <div>
            <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:2}}>LOAN BURDEN</div>
            <div style={{fontSize:13,fontWeight:700,color:bc.text}}>{bc.label}</div>
          </div>
          <div style={{fontSize:30,fontWeight:800,color:bc.text}}>{burdenPct.toFixed(0)}%</div>
        </div>
        <div style={{height:10,background:"#ffffff15",borderRadius:10,overflow:"hidden",marginBottom:8}}>
          <div style={{height:"100%",background:bc.text,width:`${burdenPct}%`,borderRadius:10,transition:"width .6s"}}/>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:4}}>
          {[{r:"0–25%",c:"#4ade80"},{r:"26–50%",c:"#fbbf24"},{r:"51–75%",c:"#fb923c"},{r:"76–100%",c:"#f87171"}].map(({r,c})=>(
            <div key={r} style={{textAlign:"center",fontSize:9,color:c,fontWeight:600,padding:"3px 0",background:c+"18",borderRadius:5}}>{r}</div>
          ))}
        </div>
        <div style={{marginTop:8,fontSize:11,color:C.muted}}>
          Loan/mo: SGD {fmt(loanMoSGD)} + RM {fmt(loanMoMYR)} · Salary: SGD {fmt(totalSalSGD)} + RM {fmt(totalSalMYR)}
        </div>
      </div>

      {/* This Month */}
      <div style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:14,padding:"14px 16px",marginBottom:14}}>
        <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:10}}>THIS MONTH — {mo} {yr}</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
          {[
            {label:"Loan/mo SGD",val:`SGD ${fmt(loanMoSGD)}`,col:C.red},
            {label:"Loan/mo MYR",val:`RM ${fmt(loanMoMYR)}`,col:C.orange},
            {label:"Expenses",   val:`SGD ${fmt(expMo)}`,    col:C.purple},
          ].map(({label,val,col})=>(
            <div key={label} style={{background:col+"14",border:`1px solid ${col}33`,borderRadius:10,padding:"9px 10px"}}>
              <div style={{fontSize:9,color:col,letterSpacing:1,fontWeight:600}}>{label}</div>
              <div style={{fontSize:13,fontWeight:700,color:col,marginTop:3}}>{val}</div>
            </div>
          ))}
        </div>
        {incMo>0&&<div style={{marginTop:8,fontSize:11,color:C.green}}>💵 Income received this month: SGD {fmt(incMo)}</div>}
      </div>

      {/* Salary Section */}
      <div style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:14,padding:"14px 16px",marginBottom:14}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <div style={{fontSize:10,color:C.muted,letterSpacing:1.5,fontWeight:600}}>MONTHLY SALARY</div>
          <button onClick={()=>setEditSal(!editSal)} style={{background:C.accent+"18",border:`1px solid ${C.accent}44`,borderRadius:8,padding:"4px 10px",color:C.accent,cursor:"pointer",fontSize:11,fontWeight:600}}>
            {editSal?"Done":"✏️ Edit"}
          </button>
        </div>
        <SalaryRow label="SGD Salary" field="sgd" pfx="SGD"/>
        <SalaryRow label="MYR Salary" field="myr" pfx="RM"/>
        <div style={{paddingTop:8,display:"flex",justifyContent:"space-between"}}>
          <span style={{fontSize:11,color:C.muted}}>SGD Equivalent Total</span>
          <span style={{fontSize:14,fontWeight:700,color:C.green}}>SGD {fmt(totalSalSGD+totalSalMYR/3)}</span>
        </div>
      </div>

      {/* Owed to me preview */}
      {activeDebts.length>0&&(
        <div style={{background:C.card2,border:`1px solid #f59e0b33`,borderRadius:14,padding:"13px 15px",marginBottom:14}}>
          <div style={{fontSize:10,color:"#f59e0b",letterSpacing:1.5,fontWeight:600,marginBottom:8}}>🤝 PEOPLE OWE ME</div>
          {activeDebts.slice(0,3).map(d=>{
            const rem=Number(d.amount)-Number(d.paid||0);
            return <div key={d.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:5}}>
              <span style={{fontSize:12}}>{d.icon} {d.name}</span>
              <span style={{fontSize:12,fontWeight:700,color:"#f59e0b"}}>{d.currency==="SGD"?"SGD":"RM"} {fmt(rem)}</span>
            </div>;
          })}
          {activeDebts.length>3&&<div style={{fontSize:11,color:C.muted}}>+{activeDebts.length-3} more</div>}
        </div>
      )}
    </div>
  );
}

// ─── SAVINGS PAGE ─────────────────────────────────────────────────────────────
function SavingsPage({data,save}){
  const[adding,setAdding]=useState(null);
  const[editId,setEditId]=useState(null);
  const[form,setForm]=useState({label:"",icon:"🏦",type:"savings",balance:"",color:"#6ee7b7"});
  const ICONS=["🏦","💳","🔒","💵","🏛","🌟","🏠","💰","📱","✈️"];
  const COLORS=["#6ee7b7","#38bdf8","#a78bfa","#f59e0b","#f87171","#34d399","#e94560","#0066cc"];

  const totalSGD=(data.accounts.sgd||[]).reduce((s,a)=>a.type==="credit"?s-Number(a.balance):s+Number(a.balance),0);
  const totalMYR=(data.accounts.myr||[]).reduce((s,a)=>a.type==="credit"?s-Number(a.balance):s+Number(a.balance),0);

  const updateBal=(cur,id,val)=>save({...data,accounts:{...data.accounts,[cur]:data.accounts[cur].map(a=>a.id===id?{...a,balance:parseFloat(val)||0}:a)}});
  const delAcc=(cur,id)=>save({...data,accounts:{...data.accounts,[cur]:data.accounts[cur].filter(a=>a.id!==id)}});
  const addAcc=(cur)=>{
    const a={id:`${cur}_${Date.now()}`,label:form.label||"New",icon:form.icon,type:form.type,balance:parseFloat(form.balance)||0,color:form.color};
    save({...data,accounts:{...data.accounts,[cur]:[...data.accounts[cur],a]}});
    setAdding(null);setForm({label:"",icon:"🏦",type:"savings",balance:"",color:"#6ee7b7"});
  };

  const AccSection=({cur,flag,pfx,title})=>{
    const accs=data.accounts[cur]||[];
    const byType={savings:accs.filter(a=>a.type==="savings"),credit:accs.filter(a=>a.type==="credit"),cash:accs.filter(a=>a.type==="cash"),loan:accs.filter(a=>a.type==="loan")};
    const totalSav=accs.filter(a=>a.type!=="credit").reduce((s,a)=>s+Number(a.balance),0);
    const totalCC=accs.filter(a=>a.type==="credit").reduce((s,a)=>s+Number(a.balance),0);

    const Card=({a})=>{
      const col=a.color||C.accent;
      const isCr=a.type==="credit";
      const bal=Number(a.balance);
      return(
        <div style={{background:C.card2,border:`1px solid ${col}33`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
            <div style={{width:38,height:38,borderRadius:10,background:col+"22",border:`1px solid ${col}44`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20}}>{a.icon}</div>
            <div style={{flex:1}}>
              <div style={{fontSize:13,fontWeight:600}}>{a.label}</div>
              <div style={{fontSize:9,color:C.muted,letterSpacing:1,marginTop:1}}>{a.type==="credit"?"CREDIT CARD":a.type==="savings"?"SAVINGS":a.type==="cash"?"CASH":"LOAN"}</div>
            </div>
            <button onClick={()=>delAcc(cur,a.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:17,padding:4}}>×</button>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div style={{fontSize:9,color:isCr?C.red:C.green,letterSpacing:1.5,fontWeight:700}}>{isCr?"OWED":"BALANCE"}</div>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              {editId===a.id
                ?<input type="number" defaultValue={bal} autoFocus onBlur={e=>{updateBal(cur,a.id,e.target.value);setEditId(null);}}
                    style={{background:C.bg,border:`1px solid ${col}`,borderRadius:7,padding:"4px 10px",color:col,fontSize:18,fontWeight:700,width:130,textAlign:"right",outline:"none"}}/>
                :<div style={{fontSize:20,fontWeight:800,color:isCr?C.red:col}}>{pfx} {Math.abs(bal).toLocaleString("en",{minimumFractionDigits:2,maximumFractionDigits:2})}</div>
              }
              <button onClick={()=>setEditId(editId===a.id?null:a.id)}
                style={{background:col+"22",border:`1px solid ${col}44`,borderRadius:8,padding:"5px 8px",color:col,cursor:"pointer",fontSize:11,fontWeight:600}}>
                {editId===a.id?"✓":"✏️"}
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
            <div style={{fontSize:12,fontWeight:700,color:C.green}}>{pfx} {fmt(totalSav)}</div>
            {totalCC>0&&<div style={{fontSize:10,color:C.red}}>CC: {pfx} {fmt(totalCC)} owed</div>}
          </div>
        </div>

        {[["savings","💰 Savings & FD"],["credit","💳 Credit Cards"],["cash","💵 Cash"],["loan","🏛 Loan Accounts"]].map(([type,lbl])=>{
          const items=byType[type]||[];
          if(!items.length)return null;
          return(
            <div key={type} style={{marginBottom:10}}>
              <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:6}}>{lbl}</div>
              {items.map(a=><Card key={a.id} a={a}/>)}
            </div>
          );
        })}

        {adding===cur?(
          <div style={{background:C.card2,border:`1px solid ${C.accent}44`,borderRadius:12,padding:14,marginTop:4}}>
            <div style={{fontSize:12,fontWeight:700,color:C.accent,marginBottom:10}}>Add Account</div>
            <input value={form.label} onChange={e=>setForm({...form,label:e.target.value})} placeholder="Account name"
              style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 11px",color:C.text,fontSize:13,boxSizing:"border-box",outline:"none",marginBottom:8}}/>
            <div style={{display:"flex",gap:6,marginBottom:8}}>
              {[["savings","💰 Savings"],["credit","💳 Credit"],["cash","💵 Cash"],["loan","🏛 Loan"]].map(([v,l])=>(
                <button key={v} onClick={()=>setForm({...form,type:v})}
                  style={{flex:1,padding:"6px 3px",borderRadius:7,border:`1px solid ${form.type===v?C.accent:C.border}`,background:form.type===v?C.accent+"18":"transparent",color:form.type===v?C.accent:C.muted,cursor:"pointer",fontSize:10,fontWeight:form.type===v?700:400}}>
                  {l}
                </button>
              ))}
            </div>
            <input type="number" value={form.balance} onChange={e=>setForm({...form,balance:e.target.value})} placeholder={`Current balance (${pfx})`}
              style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 11px",color:C.text,fontSize:13,boxSizing:"border-box",outline:"none",marginBottom:8}}/>
            <div style={{display:"flex",gap:5,marginBottom:10}}>
              {ICONS.map(ic=><button key={ic} onClick={()=>setForm({...form,icon:ic})} style={{fontSize:18,background:form.icon===ic?C.accent+"22":"transparent",border:`1px solid ${form.icon===ic?C.accent:C.border}`,borderRadius:7,width:34,height:34,cursor:"pointer"}}>{ic}</button>)}
            </div>
            <div style={{display:"flex",gap:5,marginBottom:10}}>
              {COLORS.map(c=><button key={c} onClick={()=>setForm({...form,color:c})} style={{width:24,height:24,borderRadius:"50%",background:c,border:`2px solid ${form.color===c?C.white:"transparent"}`,cursor:"pointer"}}/>)}
            </div>
            <div style={{display:"flex",gap:7}}>
              <button onClick={()=>setAdding(null)} style={{flex:1,padding:"9px",borderRadius:8,border:`1px solid ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer"}}>Cancel</button>
              <button onClick={()=>addAcc(cur)} style={{flex:1,padding:"9px",borderRadius:8,border:"none",background:C.accent,color:"#000",fontWeight:700,cursor:"pointer"}}>Add</button>
            </div>
          </div>
        ):(
          <button onClick={()=>setAdding(cur)} style={{width:"100%",padding:"10px",borderRadius:10,border:`2px dashed ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer",fontSize:12,marginTop:4}}>
            + Add Account
          </button>
        )}
      </div>
    );
  };

  return(
    <div style={{padding:16}}>
      <div style={{background:"linear-gradient(145deg,#052e16,#181c26)",border:`1px solid ${C.green}44`,borderRadius:16,padding:"16px",marginBottom:16}}>
        <div style={{fontSize:10,color:C.muted,letterSpacing:2,fontWeight:600,marginBottom:4}}>TOTAL NET (SGD equiv)</div>
        <div style={{fontSize:28,fontWeight:800,color:C.green}}>SGD {(totalSGD+totalMYR/3).toLocaleString("en",{maximumFractionDigits:0})}</div>
        <div style={{fontSize:11,color:C.muted,marginTop:3}}>SGD {fmt(totalSGD)} · RM {fmt(totalMYR)}</div>
        <div style={{fontSize:10,color:C.muted,marginTop:6}}>✏️ Tap balance to edit · Balances also update from Daily transactions</div>
      </div>
      <AccSection cur="sgd" flag="🇸🇬" pfx="SGD" title="Singapore"/>
      <div style={{height:1,background:C.border,margin:"8px 0 16px"}}/>
      <AccSection cur="myr" flag="🇲🇾" pfx="RM" title="Malaysia"/>
    </div>
  );
}

// ─── DAILY PAGE ───────────────────────────────────────────────────────────────
function DailyPage({data,save}){
  const{current_month:mo,current_year:yr}=data;
  const[mode,setMode]=useState("expense");
  const[form,setForm]=useState({desc:"",amount:"",account_id:"",category:"Food"});
  const[filter,setFilter]=useState("all");
  const EXP_CATS=["Food","Transport","Shopping","Entertainment","Health","Utilities","Loan","Others"];
  const CAT_ICONS={Food:"🍜",Transport:"🚗",Shopping:"🛍",Entertainment:"🎮",Health:"💊",Utilities:"💡",Loan:"💳",Others:"📦",Income:"💵"};
  const CAT_COL={Food:C.accent,Transport:C.blue,Shopping:C.purple,Entertainment:C.orange,Health:C.red,Utilities:C.green,Loan:"#f87171",Others:C.muted,Income:C.green};

  const allAcc=[
    ...(data.accounts.sgd||[]).map(a=>({...a,cur:"SGD",pfx:"SGD"})),
    ...(data.accounts.myr||[]).map(a=>({...a,cur:"MYR",pfx:"RM"})),
  ];
  const txAll=data.transactions||[];
  const txMo=txAll.filter(t=>t.month===mo&&t.year===yr);
  const expTotal=txMo.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0);
  const incTotal=txMo.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0);
  const expByCat={};
  txMo.filter(t=>t.type==="expense").forEach(t=>{expByCat[t.category]=(expByCat[t.category]||0)+Number(t.amount);});

  const filtered=filter==="all"?txMo:txMo.filter(t=>t.type===filter);

  const addTx=()=>{
    const acc=allAcc.find(a=>a.id===form.account_id);
    if(!acc||!form.amount||!form.account_id)return;
    const tx={id:Date.now(),month:mo,year:yr,date:new Date().toLocaleDateString("en-GB"),type:mode,
      desc:form.desc||(mode==="income"?"Income":form.category),amount:parseFloat(form.amount),
      currency:acc.cur,account_id:form.account_id,account_label:acc.label,
      category:mode==="income"?"Income":form.category,is_loan:false};
    const cur=acc.cur==="SGD"?"sgd":"myr";
    const newAccs=data.accounts[cur].map(a=>{
      if(a.id!==acc.id)return a;
      if(mode==="expense")return{...a,balance:a.type==="credit"?Number(a.balance)+tx.amount:Number(a.balance)-tx.amount};
      return{...a,balance:Number(a.balance)+tx.amount};
    });
    save({...data,transactions:[tx,...txAll],accounts:{...data.accounts,[cur]:newAccs}});
    setForm({...form,desc:"",amount:""});
  };

  const delTx=(id)=>{
    const tx=txAll.find(t=>t.id===id);if(!tx)return;
    const cur=tx.currency==="SGD"?"sgd":"myr";
    const newAccs=(data.accounts[cur]||[]).map(a=>{
      if(a.id!==tx.account_id)return a;
      if(tx.type==="expense")return{...a,balance:a.type==="credit"?Number(a.balance)-tx.amount:Number(a.balance)+tx.amount};
      return{...a,balance:Number(a.balance)-tx.amount};
    });
    save({...data,transactions:txAll.filter(t=>t.id!==id),accounts:{...data.accounts,[cur]:newAccs}});
  };

  return(
    <div style={{padding:16}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:14}}>
        <div style={{background:C.green+"12",border:`1px solid ${C.green}33`,borderRadius:12,padding:"11px 13px"}}>
          <div style={{fontSize:9,color:C.green,letterSpacing:1.5,fontWeight:700}}>IN</div>
          <div style={{fontSize:20,fontWeight:800,color:C.green,marginTop:3}}>+{fmt(incTotal)}</div>
        </div>
        <div style={{background:C.red+"12",border:`1px solid ${C.red}33`,borderRadius:12,padding:"11px 13px"}}>
          <div style={{fontSize:9,color:C.red,letterSpacing:1.5,fontWeight:700}}>OUT</div>
          <div style={{fontSize:20,fontWeight:800,color:C.red,marginTop:3}}>-{fmt(expTotal)}</div>
        </div>
      </div>

      {Object.keys(expByCat).length>0&&(
        <div style={{background:C.card2,border:`1px solid ${C.border}`,borderRadius:12,padding:"11px 13px",marginBottom:14}}>
          <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>BY CATEGORY</div>
          {Object.entries(expByCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>(
            <div key={cat} style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
              <span style={{fontSize:14,width:20}}>{CAT_ICONS[cat]||"📦"}</span>
              <div style={{flex:1,fontSize:12}}>{cat}</div>
              <div style={{fontSize:12,fontWeight:600,color:CAT_COL[cat]||C.muted}}>{fmt(amt)}</div>
              <div style={{width:44,height:3,background:C.border,borderRadius:3,overflow:"hidden"}}>
                <div style={{height:"100%",background:CAT_COL[cat]||C.muted,width:`${(amt/expTotal)*100}%`}}/>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Form */}
      <div style={{background:C.card2,border:`1px solid ${C.accent}33`,borderRadius:14,padding:14,marginBottom:14}}>
        <div style={{display:"flex",gap:6,marginBottom:11}}>
          {[["expense","💸 Expense"],["income","💵 Income"]].map(([v,l])=>(
            <button key={v} onClick={()=>setMode(v)} style={{flex:1,padding:"9px",borderRadius:9,border:`1px solid ${mode===v?(v==="income"?C.green:C.red):C.border}`,background:mode===v?(v==="income"?C.green:C.red)+"18":"transparent",color:mode===v?(v==="income"?C.green:C.red):C.muted,cursor:"pointer",fontSize:13,fontWeight:mode===v?700:400}}>{l}</button>
          ))}
        </div>
        <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>{mode==="income"?"RECEIVE INTO":"PAY FROM"} ACCOUNT</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:11}}>
          {allAcc.map(a=>(
            <button key={a.id} onClick={()=>setForm({...form,account_id:a.id})}
              style={{padding:"5px 9px",borderRadius:8,border:`1px solid ${form.account_id===a.id?(a.color||C.accent):C.border}`,background:form.account_id===a.id?(a.color||C.accent)+"18":"transparent",color:form.account_id===a.id?(a.color||C.accent):C.muted,cursor:"pointer",fontSize:11,fontWeight:form.account_id===a.id?700:400}}>
              {a.icon||"💳"} {a.label}
            </button>
          ))}
        </div>
        {mode==="expense"&&(
          <><div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>CATEGORY</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:11}}>
            {EXP_CATS.map(c=><button key={c} onClick={()=>setForm({...form,category:c})} style={{padding:"5px 8px",borderRadius:7,border:`1px solid ${form.category===c?C.accent:C.border}`,background:form.category===c?C.accent+"18":"transparent",color:form.category===c?C.accent:C.muted,cursor:"pointer",fontSize:11}}>{CAT_ICONS[c]} {c}</button>)}
          </div></>
        )}
        <div style={{display:"flex",gap:8,marginBottom:10}}>
          <input value={form.desc} onChange={e=>setForm({...form,desc:e.target.value})} placeholder={mode==="income"?"Description":"e.g. Lunch"}
            style={{flex:2,background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 11px",color:C.text,fontSize:13,outline:"none"}}/>
          <input type="number" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} placeholder="0.00"
            style={{flex:1,background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 11px",color:C.text,fontSize:13,outline:"none"}}/>
        </div>
        <button onClick={addTx} style={{width:"100%",padding:"11px",borderRadius:9,border:"none",background:mode==="income"?C.green:C.accent,color:"#000",fontWeight:700,cursor:"pointer",fontSize:14}}>
          {mode==="income"?"+ Record Income":"+ Record Expense"}
        </button>
      </div>

      {/* Filter + List */}
      <div style={{display:"flex",gap:6,marginBottom:10}}>
        {[["all","All"],["income","Income"],["expense","Expenses"]].map(([v,l])=>(
          <button key={v} onClick={()=>setFilter(v)} style={{flex:1,padding:"7px",borderRadius:8,border:`1px solid ${filter===v?C.accent:C.border}`,background:filter===v?C.accent+"18":"transparent",color:filter===v?C.accent:C.muted,cursor:"pointer",fontSize:11,fontWeight:filter===v?700:400}}>{l}</button>
        ))}
      </div>
      <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>TRANSACTIONS — {mo} {yr}</div>
      {filtered.length===0&&<div style={{textAlign:"center",color:C.muted,padding:"24px 0",fontSize:13}}>No transactions yet</div>}
      {filtered.map(tx=>(
        <div key={tx.id} style={{background:C.card2,border:`1px solid ${tx.is_loan?C.red+"33":C.border}`,borderRadius:11,padding:"10px 13px",marginBottom:7,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div style={{display:"flex",alignItems:"center",gap:9}}>
            <div style={{fontSize:20,width:24,textAlign:"center"}}>{CAT_ICONS[tx.category]||"📦"}</div>
            <div>
              <div style={{fontSize:13,fontWeight:500}}>{tx.desc}{tx.is_loan&&<span style={{fontSize:9,color:C.red,marginLeft:5,fontWeight:700,background:C.red+"18",padding:"1px 5px",borderRadius:4}}>LOAN</span>}</div>
              <div style={{fontSize:10,color:C.muted}}>{tx.account_label} · {tx.date}</div>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <div style={{fontSize:14,fontWeight:700,color:tx.type==="income"?C.green:C.red}}>
              {tx.type==="income"?"+":"-"}{tx.currency==="SGD"?"SGD":"RM"} {fmt(tx.amount)}
            </div>
            <button onClick={()=>delTx(tx.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:17}}>×</button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── LOANS PAGE ───────────────────────────────────────────────────────────────
function LoansPage({data,save}){
  const{current_month:mo,current_year:yr}=data;
  const[cur,setCur]=useState("sgd");
  const[adding,setAdding]=useState(false);
  const EMPTY_F={desc:"",group:"",from:`${mo} ${yr}`,monthly:"",months:"",cat:"permanent",deduct_from:"",deduct_day:"2"};
  const[form,setForm]=useState(EMPTY_F);
  const loans=cur==="sgd"?data.loans_sgd:data.loans_myr;
  const pfx=cur==="sgd"?"SGD":"RM";
  const key=cur==="sgd"?"loans_sgd":"loans_myr";
  const accs=(data.accounts[cur]||[]);
  const CAT_LABELS={permanent:"🔁 Permanent","6m":"⚡ 6M","13m":"📆 13M",long:"📅 Long-term"};

  const activeMo=loans.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const totalOwed=loans.reduce((s,l)=>{const b=calcBal(l.from,l.months,l.monthly,mo,yr);return s+(b||0);},0);
  const thisMonthKey=`loan_auto_${mo}_${yr}`;
  const applied=(data.transactions||[]).some(t=>t.loan_auto_key===thisMonthKey);

  // Burden check for a hypothetical new loan
  const[simMo,setSimMo]=useState("");
  const salary=data.salary||{sgd:0,myr:0};
  const salSGDeq=Number(salary.sgd||0)+Number(salary.myr||0)/3;
  const curLoanSGD=data.loans_sgd.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const curLoanMYR=data.loans_myr.reduce((s,l)=>isActive(l,mo,yr)?s+l.monthly:s,0);
  const curBurden=salSGDeq>0?(curLoanSGD+curLoanMYR/3)/salSGDeq*100:0;
  const simExtra=parseFloat(simMo)||0;
  const simBurden=salSGDeq>0?((cur==="sgd"?curLoanSGD+simExtra:curLoanSGD)+(cur==="myr"?curLoanMYR+simExtra:curLoanMYR))/salSGDeq*100*3/3:0;
  // recompute properly
  const newLoanSGD=cur==="sgd"?curLoanSGD+simExtra:curLoanSGD;
  const newLoanMYR=cur==="myr"?curLoanMYR+simExtra:curLoanMYR;
  const newBurden=salSGDeq>0?(newLoanSGD+newLoanMYR/3)/salSGDeq*100:0;
  const bc=burdenColor(newBurden);
  const bcCur=burdenColor(curBurden);

  const applyMonth=()=>{
    if(applied){alert(`Already applied for ${mo} ${yr}`);return;}
    let newAccs={...data.accounts};
    const newTx=[];
    [...data.loans_sgd.map(l=>({...l,lCur:"sgd",lPfx:"SGD"})),...data.loans_myr.map(l=>({...l,lCur:"myr",lPfx:"RM"}))].forEach(l=>{
      if(!l.deduct_from||!isActive(l,mo,yr))return;
      const accList=newAccs[l.lCur]||[];
      const acc=accList.find(a=>a.id===l.deduct_from);if(!acc)return;
      newAccs={...newAccs,[l.lCur]:accList.map(a=>a.id!==l.deduct_from?a:{...a,balance:a.type==="credit"?Number(a.balance)+l.monthly:Number(a.balance)-l.monthly})};
      newTx.push({id:Date.now()+Math.random(),month:mo,year:yr,date:`${l.deduct_day||2}/${MONTHS.indexOf(mo)+1}/${yr}`,
        type:"expense",desc:`${l.group} — ${l.desc}`,amount:l.monthly,
        currency:l.lPfx,account_id:l.deduct_from,account_label:acc.label,category:"Loan",
        loan_auto_key:thisMonthKey,is_loan:true});
    });
    if(!newTx.length){alert("No loans have deduct accounts set.");return;}
    save({...data,accounts:newAccs,transactions:[...newTx,...(data.transactions||[])]});
  };

  const groups=[...new Set(loans.map(l=>l.group||"Other"))];

  return(
    <div style={{padding:16}}>
      <div style={{display:"flex",gap:8,marginBottom:14}}>
        {[["sgd","🇸🇬 SGD"],["myr","🇲🇾 MYR"]].map(([v,l])=>(
          <button key={v} onClick={()=>{setCur(v);setAdding(false);setForm(EMPTY_F);}}
            style={{flex:1,padding:"9px",borderRadius:10,border:`1px solid ${cur===v?C.accent:C.border}`,background:cur===v?C.accent+"18":"transparent",color:cur===v?C.accent:C.muted,fontWeight:cur===v?700:400,cursor:"pointer",fontSize:14}}>{l}</button>
        ))}
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
        <div style={{background:C.red+"12",border:`1px solid ${C.red}33`,borderRadius:12,padding:"11px 13px"}}>
          <div style={{fontSize:9,color:C.red,letterSpacing:1.5,fontWeight:700}}>MONTHLY TOTAL</div>
          <div style={{fontSize:18,fontWeight:800,color:C.red,marginTop:3}}>{pfx} {fmt(activeMo)}</div>
        </div>
        <div style={{background:C.orange+"12",border:`1px solid ${C.orange}33`,borderRadius:12,padding:"11px 13px"}}>
          <div style={{fontSize:9,color:C.orange,letterSpacing:1.5,fontWeight:700}}>TOTAL OWED</div>
          <div style={{fontSize:18,fontWeight:800,color:C.orange,marginTop:3}}>{pfx} {totalOwed.toLocaleString("en",{maximumFractionDigits:0})}</div>
        </div>
      </div>

      {/* Current burden */}
      <div style={{background:bcCur.bg,border:`1px solid ${bcCur.border}`,borderRadius:12,padding:"11px 14px",marginBottom:12}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:5}}>
          <div style={{fontSize:11,fontWeight:700,color:bcCur.text}}>Current Burden {bcCur.label}</div>
          <div style={{fontSize:20,fontWeight:800,color:bcCur.text}}>{curBurden.toFixed(0)}%</div>
        </div>
        <div style={{height:7,background:"#ffffff15",borderRadius:7,overflow:"hidden"}}>
          <div style={{height:"100%",background:bcCur.text,width:`${Math.min(curBurden,100)}%`,borderRadius:7}}/>
        </div>
      </div>

      {/* Simulate new loan */}
      <div style={{background:C.card2,border:`1px solid ${C.blue}33`,borderRadius:12,padding:"12px 14px",marginBottom:12}}>
        <div style={{fontSize:10,color:C.blue,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>🧮 SIMULATE NEW LOAN</div>
        <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:8}}>
          <input type="number" value={simMo} onChange={e=>setSimMo(e.target.value)} placeholder={`New loan/mo (${pfx})`}
            style={{flex:1,background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"8px 11px",color:C.text,fontSize:13,outline:"none"}}/>
          {simMo&&<button onClick={()=>setSimMo("")} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:16}}>×</button>}
        </div>
        {simMo&&(
          <div style={{background:bc.bg,border:`1px solid ${bc.border}`,borderRadius:9,padding:"9px 12px"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontSize:12,fontWeight:600,color:bc.text}}>After adding: {bc.label}</div>
              <div style={{fontSize:20,fontWeight:800,color:bc.text}}>{newBurden.toFixed(0)}%</div>
            </div>
            <div style={{height:6,background:"#ffffff15",borderRadius:6,overflow:"hidden",marginTop:6}}>
              <div style={{height:"100%",background:bc.text,width:`${Math.min(newBurden,100)}%`,borderRadius:6}}/>
            </div>
            <div style={{fontSize:10,color:C.muted,marginTop:5}}>{newBurden<=50?"✅ You can afford this":"⚠️ Think carefully before committing"}</div>
          </div>
        )}
      </div>

      {/* Apply button */}
      <button onClick={applyMonth}
        style={{width:"100%",padding:"12px",borderRadius:11,border:`1px solid ${applied?C.green+"66":C.accent+"55"}`,background:applied?C.green+"14":C.accent+"14",color:applied?C.green:C.accent,cursor:"pointer",fontSize:13,fontWeight:700,marginBottom:14,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
        {applied?`✅ Applied for ${mo} ${yr}`:`⚡ Apply ${mo} ${yr} Loan Deductions`}
      </button>

      {/* Loan list grouped */}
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
              const deductAcc=accs.find(a=>a.id===l.deduct_from);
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
                        {deductAcc&&<span style={{color:C.blue,marginLeft:8}}>{deductAcc.icon} {deductAcc.label} · Day {l.deduct_day||2}</span>}
                      </div>
                    </div>
                    <div style={{textAlign:"right",marginLeft:8}}>
                      <div style={{fontSize:13,fontWeight:700,color:C.red}}>{pfx} {fmt(l.monthly)}/mo</div>
                      {b!==null&&b>0&&<div style={{fontSize:10,color:C.orange}}>Bal: {pfx} {b.toLocaleString("en",{maximumFractionDigits:0})}</div>}
                    </div>
                    <button onClick={()=>save({...data,[key]:data[key].filter(x=>x.id!==l.id)})}
                      style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:16,paddingLeft:7,flexShrink:0}}>×</button>
                  </div>
                  {!done&&total&&<div style={{height:3,background:C.border,borderRadius:3,overflow:"hidden"}}>
                    <div style={{height:"100%",background:CAT_COL[l.cat],width:`${pct}%`,transition:"width .4s"}}/>
                  </div>}
                </div>
              );
            })}
          </div>
        );
      })}

      {/* Add form */}
      {adding?(
        <div style={{background:C.card2,border:`1px solid ${C.accent}44`,borderRadius:14,padding:14,marginTop:8}}>
          <div style={{fontSize:13,fontWeight:700,color:C.accent,marginBottom:12}}>Add {pfx} Loan</div>
          {[["Description","desc","text","e.g. iPhone Instalment"],["Bank / Group","group","text","e.g. HSBC ·8869"],["Start Month","from","text",`${mo} ${yr}`]].map(([lbl,fld,tp,ph])=>(
            <div key={fld} style={{marginBottom:9}}>
              <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:4}}>{lbl.toUpperCase()}</div>
              <input type={tp} value={form[fld]} onChange={e=>setForm({...form,[fld]:e.target.value})} placeholder={ph}
                style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 11px",color:C.text,fontSize:13,boxSizing:"border-box",outline:"none"}}/>
            </div>
          ))}
          <div style={{display:"flex",gap:8,marginBottom:9}}>
            <div style={{flex:1}}>
              <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:4}}>MONTHLY ({pfx})</div>
              <input type="number" value={form.monthly} onChange={e=>setForm({...form,monthly:e.target.value})} placeholder="0.00"
                style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 11px",color:C.text,fontSize:13,boxSizing:"border-box",outline:"none"}}/>
            </div>
            <div style={{flex:1}}>
              <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:4}}>TOTAL MONTHS</div>
              <input type="number" value={form.months} onChange={e=>setForm({...form,months:e.target.value})} placeholder="0 = ongoing"
                style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 11px",color:C.text,fontSize:13,boxSizing:"border-box",outline:"none"}}/>
            </div>
          </div>
          <div style={{marginBottom:9}}>
            <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>DEDUCT FROM ACCOUNT</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
              {accs.map(a=>(
                <button key={a.id} onClick={()=>setForm({...form,deduct_from:a.id})}
                  style={{padding:"5px 9px",borderRadius:8,border:`1px solid ${form.deduct_from===a.id?(a.color||C.accent):C.border}`,background:form.deduct_from===a.id?(a.color||C.accent)+"18":"transparent",color:form.deduct_from===a.id?(a.color||C.accent):C.muted,cursor:"pointer",fontSize:11,fontWeight:form.deduct_from===a.id?700:400}}>
                  {a.icon||"💳"} {a.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{marginBottom:9}}>
            <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>DEDUCT ON DAY</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
              {[1,2,5,8,10,12,15,18,20,25,28].map(d=>(
                <button key={d} onClick={()=>setForm({...form,deduct_day:String(d)})}
                  style={{padding:"5px 9px",borderRadius:7,border:`1px solid ${form.deduct_day===String(d)?C.blue:C.border}`,background:form.deduct_day===String(d)?C.blue+"22":"transparent",color:form.deduct_day===String(d)?C.blue:C.muted,cursor:"pointer",fontSize:12,fontWeight:form.deduct_day===String(d)?700:400}}>
                  {d}
                </button>
              ))}
              <input type="number" value={form.deduct_day} onChange={e=>setForm({...form,deduct_day:e.target.value})} placeholder="Day"
                style={{width:52,background:C.bg,border:`1px solid ${C.border}`,borderRadius:7,padding:"5px 8px",color:C.text,fontSize:12,outline:"none",textAlign:"center"}}/>
            </div>
          </div>
          <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,marginBottom:6}}>CATEGORY</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,marginBottom:12}}>
            {Object.entries(CAT_LABELS).map(([v,l])=>(
              <button key={v} onClick={()=>setForm({...form,cat:v})}
                style={{padding:"7px",borderRadius:8,border:`1px solid ${form.cat===v?CAT_COL[v]:C.border}`,background:form.cat===v?CAT_COL[v]+"22":"transparent",color:form.cat===v?CAT_COL[v]:C.muted,cursor:"pointer",fontSize:12,fontWeight:form.cat===v?700:400}}>
                {l}
              </button>
            ))}
          </div>
          {/* Show burden preview */}
          {form.monthly&&salSGDeq>0&&(()=>{
            const added=parseFloat(form.monthly)||0;
            const nSGD=cur==="sgd"?curLoanSGD+added:curLoanSGD;
            const nMYR=cur==="myr"?curLoanMYR+added:curLoanMYR;
            const nb=(nSGD+nMYR/3)/salSGDeq*100;
            const nbc=burdenColor(nb);
            return <div style={{background:nbc.bg,border:`1px solid ${nbc.border}`,borderRadius:9,padding:"9px 12px",marginBottom:12}}>
              <div style={{display:"flex",justifyContent:"space-between"}}>
                <div style={{fontSize:11,fontWeight:700,color:nbc.text}}>After adding: {nbc.label}</div>
                <div style={{fontSize:18,fontWeight:800,color:nbc.text}}>{nb.toFixed(0)}%</div>
              </div>
            </div>;
          })()}
          <div style={{display:"flex",gap:7}}>
            <button onClick={()=>{setAdding(false);setForm(EMPTY_F);}} style={{flex:1,padding:"10px",borderRadius:9,border:`1px solid ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer"}}>Cancel</button>
            <button onClick={()=>{
              const nl={id:Date.now(),...form,monthly:parseFloat(form.monthly)||0,months:parseInt(form.months)||0,deduct_day:parseInt(form.deduct_day)||2};
              save({...data,[key]:[...data[key],nl]});setAdding(false);setForm(EMPTY_F);
            }} style={{flex:1,padding:"10px",borderRadius:9,border:"none",background:C.accent,color:"#000",fontWeight:700,cursor:"pointer",fontSize:14}}>Add Loan</button>
          </div>
        </div>
      ):(
        <button onClick={()=>setAdding(true)} style={{width:"100%",padding:"11px",borderRadius:11,border:`2px dashed ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer",fontSize:13,marginTop:4}}>
          + Add New Loan
        </button>
      )}
    </div>
  );
}

// ─── OWED PAGE ────────────────────────────────────────────────────────────────
function OwedPage({data,save}){
  const[adding,setAdding]=useState(false);
  const[form,setForm]=useState({name:"",icon:"👤",amount:"",currency:"SGD",note:""});
  const[iconPick,setIconPick]=useState(false);
  const ICONS=["👤","👨","👩","👦","👧","👨‍💼","👩‍💼","🧑","😊","🤝","💁","🙋","👴","👵","👫","🧑‍🤝‍🧑"];
  const debts=data.debts||[];
  const active=debts.filter(d=>d.status!=="settled");
  const settled=debts.filter(d=>d.status==="settled");
  const totSGD=active.filter(d=>d.currency==="SGD").reduce((s,d)=>s+(Number(d.amount)-Number(d.paid||0)),0);
  const totMYR=active.filter(d=>d.currency==="MYR").reduce((s,d)=>s+(Number(d.amount)-Number(d.paid||0)),0);

  const add=()=>{
    if(!form.name||!form.amount)return;
    save({...data,debts:[{id:Date.now(),name:form.name,icon:form.icon,amount:parseFloat(form.amount)||0,paid:0,currency:form.currency,note:form.note,date:new Date().toLocaleDateString("en-GB"),status:"active"},...debts]});
    setAdding(false);setForm({name:"",icon:"👤",amount:"",currency:"SGD",note:""});
  };
  const pay=(id,amt)=>save({...data,debts:debts.map(d=>{if(d.id!==id)return d;const np=Math.min(Number(d.amount),Number(d.paid||0)+amt);return{...d,paid:np,status:np>=Number(d.amount)?"settled":"active"};})});
  const settle=(id)=>save({...data,debts:debts.map(d=>d.id===id?{...d,status:"settled",paid:d.amount}:d)});
  const reopen=(id)=>save({...data,debts:debts.map(d=>d.id===id?{...d,status:"active"}:d)});
  const del=(id)=>save({...data,debts:debts.filter(d=>d.id!==id)});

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
        <div style={{fontSize:40}}>🤝</div>
      </div>

      {!adding?(
        <button onClick={()=>setAdding(true)} style={{width:"100%",padding:"11px",borderRadius:11,border:"2px dashed "+C.border,background:"transparent",color:C.muted,cursor:"pointer",fontSize:13,marginBottom:14}}>
          + Add Person Who Owes Me
        </button>
      ):(
        <div style={{background:C.card2,border:"1px solid #f59e0b44",borderRadius:14,padding:14,marginBottom:14}}>
          <div style={{fontSize:13,fontWeight:700,color:"#f59e0b",marginBottom:11}}>New Debt Record</div>
          <div style={{display:"flex",gap:8,marginBottom:10}}>
            <div style={{position:"relative"}}>
              <button onClick={()=>setIconPick(!iconPick)} style={{fontSize:22,background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,width:44,height:44,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>{form.icon}</button>
              {iconPick&&<div style={{position:"absolute",top:48,left:0,background:C.card,border:`1px solid ${C.border}`,borderRadius:12,padding:8,zIndex:50,display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:3,boxShadow:"0 8px 24px rgba(0,0,0,.7)",width:156}}>
                {ICONS.map(ic=><button key={ic} onClick={()=>{setForm({...form,icon:ic});setIconPick(false);}} style={{fontSize:20,background:form.icon===ic?C.accent+"22":"transparent",border:`1px solid ${form.icon===ic?C.accent:C.border}`,borderRadius:7,width:34,height:34,cursor:"pointer"}}>{ic}</button>)}
              </div>}
            </div>
            <input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Person's name"
              style={{flex:1,background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"9px 12px",color:C.text,fontSize:14,fontWeight:600,outline:"none"}}/>
          </div>
          <div style={{display:"flex",gap:8,marginBottom:9}}>
            <input type="number" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} placeholder="Amount owed"
              style={{flex:1,background:C.bg,border:`1px solid ${C.border}`,borderRadius:9,padding:"9px 11px",color:C.text,fontSize:13,outline:"none"}}/>
            <div style={{display:"flex",gap:5}}>
              {["SGD","MYR"].map(c=><button key={c} onClick={()=>setForm({...form,currency:c})} style={{padding:"9px 10px",borderRadius:9,border:`1px solid ${form.currency===c?"#f59e0b":C.border}`,background:form.currency===c?"#f59e0b22":"transparent",color:form.currency===c?"#f59e0b":C.muted,cursor:"pointer",fontSize:12,fontWeight:form.currency===c?700:400}}>{c}</button>)}
            </div>
          </div>
          <input value={form.note} onChange={e=>setForm({...form,note:e.target.value})} placeholder="Note (e.g. dinner, borrowed for...)"
            style={{width:"100%",background:C.bg,border:`1px solid ${C.border}`,borderRadius:9,padding:"9px 11px",color:C.text,fontSize:12,boxSizing:"border-box",outline:"none",marginBottom:10}}/>
          <div style={{display:"flex",gap:7}}>
            <button onClick={()=>setAdding(false)} style={{flex:1,padding:"10px",borderRadius:9,border:`1px solid ${C.border}`,background:"transparent",color:C.muted,cursor:"pointer"}}>Cancel</button>
            <button onClick={add} style={{flex:1,padding:"10px",borderRadius:9,border:"none",background:"#f59e0b",color:"#000",fontWeight:700,cursor:"pointer",fontSize:14}}>Add</button>
          </div>
        </div>
      )}

      {active.length>0&&<>
        <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,marginBottom:8}}>OUTSTANDING</div>
        {active.map(d=>{
          const rem=Number(d.amount)-Number(d.paid||0);
          const pct=(Number(d.paid||0)/Number(d.amount))*100;
          const pfx=d.currency==="SGD"?"SGD":"RM";
          return <div key={d.id} style={{background:C.card2,border:"1px solid #f59e0b33",borderRadius:13,padding:"13px 14px",marginBottom:10}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:9}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{fontSize:28}}>{d.icon}</div>
                <div><div style={{fontSize:14,fontWeight:700}}>{d.name}</div>
                  {d.note&&<div style={{fontSize:11,color:C.muted,marginTop:1}}>{d.note}</div>}
                  <div style={{fontSize:10,color:C.muted,marginTop:1}}>Since {d.date}</div></div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:21,fontWeight:800,color:"#f59e0b"}}>{pfx} {fmt(rem)}</div>
                <div style={{fontSize:10,color:C.muted}}>of {pfx} {fmt(d.amount)}</div>
              </div>
            </div>
            <div style={{height:5,background:"#ffffff12",borderRadius:5,overflow:"hidden",marginBottom:10}}>
              <div style={{height:"100%",background:"#f59e0b",width:`${pct}%`,borderRadius:5,transition:"width .4s"}}/>
            </div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap",alignItems:"center"}}>
              <div style={{fontSize:9,color:C.muted,fontWeight:600}}>PAID:</div>
              {[...new Set([10,20,50,100].filter(v=>v<rem)),rem].slice(0,4).map(amt=>(
                <button key={amt} onClick={()=>pay(d.id,amt)} style={{padding:"5px 9px",borderRadius:7,border:"1px solid #f59e0b44",background:"#f59e0b11",color:"#f59e0b",cursor:"pointer",fontSize:11,fontWeight:600}}>
                  {amt===rem?`✓ All`:`+${amt}`}
                </button>
              ))}
              <button onClick={()=>settle(d.id)} style={{marginLeft:"auto",padding:"5px 10px",borderRadius:7,border:`1px solid ${C.green}44`,background:C.green+"11",color:C.green,cursor:"pointer",fontSize:11,fontWeight:600}}>✔ Settled</button>
              <button onClick={()=>del(d.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:17}}>×</button>
            </div>
          </div>;
        })}
      </>}

      {settled.length>0&&<>
        <div style={{fontSize:9,color:C.muted,letterSpacing:1.5,fontWeight:600,margin:"14px 0 8px"}}>SETTLED ✔</div>
        {settled.map(d=>(
          <div key={d.id} style={{background:C.card2,border:`1px solid ${C.green}33`,borderRadius:11,padding:"10px 13px",marginBottom:7,display:"flex",justifyContent:"space-between",alignItems:"center",opacity:.6}}>
            <div style={{display:"flex",alignItems:"center",gap:9}}>
              <div style={{fontSize:22}}>{d.icon}</div>
              <div><div style={{fontSize:13,fontWeight:600,color:C.green}}>✔ {d.name}</div>
                {d.note&&<div style={{fontSize:10,color:C.muted}}>{d.note}</div>}</div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:7}}>
              <div style={{fontSize:13,fontWeight:700,color:C.green}}>{d.currency==="SGD"?"SGD":"RM"} {fmt(d.amount)}</div>
              <button onClick={()=>reopen(d.id)} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:6,color:C.muted,cursor:"pointer",fontSize:10,padding:"3px 7px"}}>↩</button>
              <button onClick={()=>del(d.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:17}}>×</button>
            </div>
          </div>
        ))}
      </>}

      {!debts.length&&!adding&&<div style={{textAlign:"center",padding:"40px 0",color:C.muted}}>
        <div style={{fontSize:44,marginBottom:10}}>🤝</div>
        <div style={{fontSize:14}}>No records yet</div>
      </div>}
    </div>
  );
}
