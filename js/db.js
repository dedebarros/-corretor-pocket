
const DB_NAME='corretor-pocket-v2', DB_VERSION=1;
const STORES=['clients','interactions','tasks','visits','proposals','properties','settings'];
let db;

function openDB(){
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open(DB_NAME,DB_VERSION);
    r.onupgradeneeded=e=>{
      const d=e.target.result;
      for(const name of STORES){
        if(!d.objectStoreNames.contains(name)){
          const s=d.createObjectStore(name,{keyPath:'id'});
          if(name!=='settings') s.createIndex('updatedAt','updatedAt');
        }
      }
    };
    r.onsuccess=()=>{db=r.result;resolve(db)};
    r.onerror=()=>reject(r.error);
  });
}
function store(name,mode='readonly'){return db.transaction(name,mode).objectStore(name)}
function getAll(name){return new Promise((res,rej)=>{const r=store(name).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function getOne(name,id){return new Promise((res,rej)=>{const r=store(name).get(id);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function putOne(name,obj){return new Promise((res,rej)=>{const r=store(name,'readwrite').put(obj);r.onsuccess=()=>res(obj);r.onerror=()=>rej(r.error)})}
function delOne(name,id){return new Promise((res,rej)=>{const r=store(name,'readwrite').delete(id);r.onsuccess=()=>res();r.onerror=()=>rej(r.error)})}
async function getSetting(id, fallback=null){const x=await getOne('settings',id);return x?x.value:fallback}
async function setSetting(id,value){return putOne('settings',{id,value})}
function uid(){return crypto.randomUUID()}
function stamp(obj){const now=new Date().toISOString(); return {...obj, updatedAt:now, createdAt:obj.createdAt||now}}
async function exportAllData(){
  const data={version:2, exportedAt:new Date().toISOString(), data:{}};
  for(const s of STORES.filter(x=>x!=='settings')) data.data[s]=await getAll(s);
  return data;
}
async function importAllData(payload){
  if(!payload?.data) throw new Error('Backup inválido.');
  for(const s of STORES.filter(x=>x!=='settings')){
    const rows=payload.data[s]||[];
    for(const row of rows) await putOne(s,row);
  }
}
