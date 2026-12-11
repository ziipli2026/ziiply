"use client";
import {useState} from "react";
import postalAreas from "./paavo-postal-areas.json";

// Source: Statistics Finland, Paavo 2026, postialue:pno (CC BY 4.0).
// https://geo.stat.fi/geoserver/postialue/wfs
const postalAreaNames: Readonly<Record<string, string>> = postalAreas;

function resolveLocation(value: string) {
 const postalCode = value.trim();
 const area = /^\d{5}$/.test(postalCode) ? postalAreaNames[postalCode] : undefined;
 return area ? `${postalCode} ${area}` : value;
}
const field:React.CSSProperties={width:"100%",boxSizing:"border-box",minHeight:42,padding:"8px 10px",fontSize:16,border:"1px solid #7c9cc8",borderRadius:8,background:"#fff",color:"#17212f"};
const label:React.CSSProperties={display:"grid",gap:5,fontWeight:600,fontSize:14};
export default function Register(){
 const [success,setSuccess]=useState(false),[email,setEmail]=useState(""),[whatsappPhone,setWhatsappPhone]=useState("+358"),[municipality,setMunicipality]=useState(""),[profile,setProfile]=useState("household"),[consent,setConsent]=useState(false),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[locationBusy,setLocationBusy]=useState(false),[locationNotice,setLocationNotice]=useState("");
 function locate(){if(!navigator.geolocation){setLocationNotice("Sijaintia ei voi käyttää.");return;}setLocationBusy(true);navigator.geolocation.getCurrentPosition(async pos=>{try{const r=await fetch("/api/beta/municipality?lat="+encodeURIComponent(pos.coords.latitude)+"&lon="+encodeURIComponent(pos.coords.longitude));const j=await r.json();if(j.municipality)setMunicipality(j.municipality);else setLocationNotice("Kuntaa ei löytynyt.");}catch{setLocationNotice("Kunnan haku epäonnistui.");}finally{setLocationBusy(false);}},()=>{setLocationBusy(false);setLocationNotice("Sijaintilupaa ei saatu.");},{timeout:10000,maximumAge:300000});}
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setNotice("");try{const r=await fetch("/api/beta/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,whatsappPhone,municipality:resolveLocation(municipality),profile,consent})});const j=await r.json();if(r.ok){setSuccess(true);setNotice(j.message);}else setNotice(j.error||"Ilmoittautuminen epäonnistui.");}catch{setNotice("Yhteysvirhe. Yritä uudelleen.");}finally{setBusy(false);}}
 return <main className="beta-register-screen" style={{height:"100dvh",maxHeight:"100dvh",boxSizing:"border-box",overflow:"hidden",display:"flex",alignItems:"center",justifyContent:"center",padding:"clamp(8px,2vh,20px)",background:"#f3f6fb",fontFamily:"system-ui",color:"#17212f"}}>
 <section className="beta-register-card" style={{width:"100%",maxWidth:800,boxSizing:"border-box",padding:"clamp(12px,2.5vh,24px)",background:"#fff",borderRadius:14,boxShadow:"0 2px 16px #0001"}}>
 <h1 style={{fontSize:"clamp(20px,3vh,28px)",margin:"0 0 4px"}}>Ziiply – beetatestaajaksi</h1>
 <p style={{fontSize:13,margin:"0 0 10px"}}>Ilmoittautuminen · Kutsu sähköpostitse tai WhatsAppissa</p>
 {success?<div role="status" style={{padding:"20px 4px",fontSize:17,fontWeight:600}}>Ilmoittautuminen vastaanotettu. Ylläpitäjä voi lähettää kutsun.</div>:<form className="beta-register-form" onSubmit={submit} style={{display:"grid",gap:"clamp(8px,1.5vh,14px)"}}>
 <><label style={label}>Sähköpostiosoite<input style={field} type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nimi@esimerkki.fi"/></label>
 <label style={label}>WhatsApp-numero (vapaaehtoinen)<input style={field} type="tel" autoComplete="tel" value={whatsappPhone} onChange={e=>setWhatsappPhone(e.target.value.startsWith("+358")?e.target.value:"+358"+e.target.value.replace(/^\\+?358/,""))} maxLength={25}/><span style={{fontWeight:400,fontSize:12}}>Numeroa käytetään vain beetatestauksen ilmoittautumis- ja kutsulinkin lähettämiseen WhatsAppissa.</span></label>
 <label style={label}>Paikkakunta tai postinumero (vapaaehtoinen)<input style={field} value={municipality} onChange={e=>setMunicipality(e.target.value)} onBlur={e=>setMunicipality(resolveLocation(e.currentTarget.value))} maxLength={100} placeholder="Esim. Hyvinkää tai 05800"/></label>
 <button type="button" disabled={locationBusy} onClick={locate} style={{...field,background:"#eaf3ff",fontSize:14,cursor:"pointer"}}>{locationBusy?"Haetaan kuntaa…":"Ehdota kunta GPS-sijainnista"}</button>{locationNotice&&<span role="status" style={{fontSize:12}}>{locationNotice}</span>}
 <label style={label}>Mikä kuvaa sinua parhaiten?<select style={field} value={profile} onChange={e=>setProfile(e.target.value)}><option value="household">Tavallinen kotitalous</option><option value="family">Lapsiperhe</option><option value="budget">Hintatietoinen kuluttaja</option><option value="recipes">Reseptien käyttäjä</option><option value="fuel">Polttoainepalvelun käyttäjä</option><option value="technical">Tekninen testaaja</option><option value="nutrition">Ravitsemuksesta kiinnostunut</option></select></label>
 <label style={{display:"flex",gap:10,fontSize:13,lineHeight:1.4}}><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)} style={{width:22,height:22,flexShrink:0}}/><span>Hyväksyn, että Ziiply Oy käsittelee sähköpostiosoitettani, mahdollisia WhatsApp- ja aluetietojani sekä testaajaprofiiliani beetatestauksen järjestämiseen, kirjautumiseen ja yhteydenpitoon. Beetatestauksen aikana palvelun käyttöä seurataan myös käyttöanalytiikalla palvelun kehittämiseksi. WhatsApp-numero ja aluetiedot ovat vapaaehtoisia. <a href="/beta/tietosuoja" target="_blank" rel="noopener noreferrer" style={{color:"#1769c2",textDecoration:"underline"}}>Tietosuojaseloste</a>.</span></label>
 <button type="submit" disabled={busy} style={{...field,background:"#1769c2",color:"#fff",fontWeight:700}}>{busy?"Lähetetään…":"Ilmoittaudu"}</button></>
 </form>}{!success&&notice&&<p role="status" style={{fontSize:13,margin:"8px 0 0"}}>{notice}</p>}
 </section><style jsx global>{`.beta-register-screen{min-height:0;max-width:100vw}
.beta-register-card{max-height:calc(100dvh - 12px);min-width:0}
.beta-register-card input,.beta-register-card select{max-width:100%;min-width:0}
@media(max-width:420px){.beta-register-screen{padding:5px!important}.beta-register-card{padding:10px!important}.beta-register-card h1{font-size:20px!important}.beta-register-form{gap:7px!important}}
@media(max-height:650px){.beta-register-screen{padding:4px!important}.beta-register-card{padding:8px 10px!important}.beta-register-card h1{font-size:19px!important;margin:0 0 2px!important}.beta-register-card p{margin:0 0 4px!important;font-size:12px!important}.beta-register-form{gap:5px!important}.beta-register-form label{gap:2px!important;font-size:12px!important}.beta-register-form input,.beta-register-form select,.beta-register-form button{min-height:34px!important;padding:5px 8px!important}.beta-register-form label span{font-size:11px!important;line-height:1.2!important}}
@media(max-height:500px){.beta-register-card{padding:5px 8px!important}.beta-register-form{gap:3px!important}.beta-register-form input,.beta-register-form select,.beta-register-form button{min-height:30px!important;padding:3px 6px!important}}`}</style></main>;
}
