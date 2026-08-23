
const Cloud={
  session:null,
  async config(){
    return {
      url:await getSetting('cloudUrl',''),
      key:await getSetting('cloudKey',''),
      email:await getSetting('cloudEmail','')
    }
  },
  async login(url,key,email,password){
    const resp=await fetch(url.replace(/\/$/,'')+'/auth/v1/token?grant_type=password',{
      method:'POST',
      headers:{'apikey':key,'Content-Type':'application/json'},
      body:JSON.stringify({email,password})
    });
    if(!resp.ok) throw new Error('Falha no login da nuvem.');
    this.session=await resp.json();
    await setSetting('cloudUrl',url);
    await setSetting('cloudKey',key);
    await setSetting('cloudEmail',email);
    await setSetting('cloudToken',this.session.access_token);
    await setSetting('cloudUserId',this.session.user?.id||'');
    return this.session;
  },
  async token(){
    return this.session?.access_token || await getSetting('cloudToken','');
  },
  async userId(){
    return this.session?.user?.id || await getSetting('cloudUserId','');
  },
  async headers(){
    const c=await this.config(), token=await this.token();
    return {'apikey':c.key,'Authorization':'Bearer '+token,'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'};
  },
  async enabled(){
    const c=await this.config();
    return !!(c.url && c.key && await this.token() && await this.userId());
  },
  async pushStore(name){
    const c=await this.config(), uid=await this.userId();
    const rows=(await getAll(name)).map(r=>({
      user_id:uid, entity_id:r.id, entity_type:name, updated_at:r.updatedAt||r.createdAt||new Date().toISOString(), payload:r
    }));
    if(!rows.length) return;
    const resp=await fetch(c.url.replace(/\/$/,'')+'/rest/v1/corretor_sync?on_conflict=user_id,entity_type,entity_id',{
      method:'POST', headers:await this.headers(), body:JSON.stringify(rows)
    });
    if(!resp.ok) throw new Error('Falha ao enviar '+name);
  },
  async pull(){
    const c=await this.config(), uid=await this.userId();
    const resp=await fetch(c.url.replace(/\/$/,'')+'/rest/v1/corretor_sync?user_id=eq.'+encodeURIComponent(uid)+'&select=*',{
      headers:await this.headers()
    });
    if(!resp.ok) throw new Error('Falha ao baixar dados da nuvem.');
    const rows=await resp.json();
    for(const row of rows){
      if(!STORES.includes(row.entity_type)||row.entity_type==='settings') continue;
      const local=await getOne(row.entity_type,row.entity_id);
      const remote=row.payload;
      const ltime=new Date(local?.updatedAt||0).getTime(), rtime=new Date(remote?.updatedAt||row.updated_at||0).getTime();
      if(!local || rtime>ltime) await putOne(row.entity_type,remote);
    }
  },
  async sync(){
    if(!(await this.enabled())) throw new Error('Nuvem não configurada.');
    await this.pull();
    for(const s of ['clients','interactions','tasks','visits','proposals','properties']) await this.pushStore(s);
    await setSetting('lastSync',new Date().toISOString());
  }
};
