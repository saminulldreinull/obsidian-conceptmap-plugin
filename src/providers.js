'use strict';
// Credentials stay with Codex or in the current view. No credentials in map
// data, command line arguments, debug logs, error messages or MCP output.
function cli(){
  const {existsSync}=require('node:fs');
  const {join}=require('node:path');
  const home=require('node:os').homedir();
  const app='ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
  const paths=process.platform==='win32'?[]:['/Applications/'+app,join(home,'Applications',app),join(home,'.local/bin/codex'),'/opt/homebrew/bin/codex','/usr/local/bin/codex','/usr/bin/codex'];
  if(process.platform==='win32'&&process.env.LOCALAPPDATA)paths.unshift(join(process.env.LOCALAPPDATA,'Programs','Codex','codex.exe'));
  const bin=paths.find(f=>existsSync(f));
  if(!bin)throw Error('Keine aktuelle Codex CLI gefunden. Installiere Codex oder nutze den API-Modus.');
  return bin
}
const flags=['exec','--skip-git-repo-check','--ephemeral','--ignore-user-config','--sandbox','read-only',
  '-c','web_search="disabled"','-c','approval_policy="never"','-c','project_doc_max_bytes=0',
  ...['shell_tool','unified_exec','apps','plugins','computer_use','multi_agent','shell_snapshot'].flatMap(f=>['--disable',f]),'-'];
function run(bin,args,cwd,signal,input='',timeout=120000){
  const env={};
  for(const key of ['HOME','PATH','LANG','TMPDIR','TMP','TEMP','SystemRoot','APPDATA','LOCALAPPDATA','USERPROFILE','USER'])
    if(process.env[key])env[key]=process.env[key];
  return new Promise((resolve,reject)=>{
    const child=require('node:child_process').spawn(bin,args,{cwd,env,signal,windowsHide:true,timeout,shell:false});
    let text='',error='';
    child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
    child.stdout.on('data',s=>{if(text.length<200000)text+=s;else child.kill()});
    child.stderr.on('data',s=>{error=(error+s).slice(-2000)});
    child.on('error',()=>reject(Error('Codex konnte nicht gestartet werden.')));
    child.stdin.on('error',()=>{});
    child.on('close',code=>{
      if(signal.aborted)return reject(Error('Abgebrochen.'));
      if(code!==0||text.length>=200000)return reject(Error(/operation not permitted|permission denied/i.test(error)?
        'Codex fehlen lokale Ausführungsrechte. Prüfe die App-Berechtigungen oder wähle den API-Modus.':/unknown feature|unexpected argument/i.test(error)?
        'Bitte Codex aktualisieren. Benötigte Schutzoptionen fehlen.':'Codex konnte die Anfrage nicht abschließen. Anmeldung, Verbindung und Nutzungslimit prüfen.'));
      resolve(args[0]==='login'?text+error:text.trim())
    });
    child.stdin.end(input)
  })
}
async function codex(prompt,signal,login=false){
  const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
  const bin=cli(),cwd=await fs.mkdtemp(path.join(os.tmpdir(),'konzeptkarten-'));
  try{
    if(login===true)await run(bin,['login'],cwd,signal,'',180000);
    const status=await run(bin,['login','status'],cwd,signal,'',12000).catch(()=>null);
    if(!status||!(/logged in (?:using|with) chatgpt/i.test(status)))throw Error('Bitte zuerst über die ChatGPT-App oder „codex login“ mit ChatGPT anmelden.');
    if(!prompt)return 'ChatGPT angemeldet';
    return await run(bin,flags,cwd,signal,prompt)
  }finally{await fs.rm(cwd,{recursive:true,force:true}).catch(()=>{})}
}
function api(prompt,signal,key,model){
  if(!key?.trim())throw Error('API-Schlüssel für diese Sitzung eingeben.');
  if(!/^[\w.-]{1,100}$/.test(model))throw Error('Bitte eine gültige Modell-ID eingeben.');
  const body=JSON.stringify({model,input:prompt,store:false,max_output_tokens:5000,tools:[]});
  return new Promise((resolve,reject)=>{
    const req=require('node:https').request('https://api.openai.com/v1/responses',{
      method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+key.trim()}
    },res=>{
      res.setEncoding('utf8');let data='';
      res.on('data',s=>{data+=s;if(data.length>1000000)req.destroy(Error('Antwort zu lang'))});
      res.on('error',()=>reject(Error('Antwort unterbrochen.')));
      res.on('end',()=>{
        if(res.statusCode!==200)return reject(Error('OpenAI API · HTTP '+res.statusCode+' · Modell, Schlüssel und Kontingent prüfen.'));
        try{
          const r=JSON.parse(data);
          const answer=r.output?.flatMap(o=>o.content||[]).filter(o=>o.type==='output_text').map(o=>o.text).join('\n');
          if(!answer||r.status!=='completed')throw Error();
          resolve(answer)
        }catch{reject(Error('Unvollständige API-Antwort. Die Karte bleibt unverändert.'))}
      })
    });
    req.setTimeout(120000,()=>req.destroy(Error('Timeout')));
    req.on('error',()=>reject(Error(signal.aborted?'Abgebrochen.':'OpenAI API nicht erreichbar.')));
    req.end(body)
  })
}
module.exports={codex,api,flags};
