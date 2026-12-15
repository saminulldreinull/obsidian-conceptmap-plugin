'use strict';
module.exports=async({main,data,clipboard,setup})=>{
const files=new Map();
class TFile{constructor(path,body){this.path=path;this.body=body;this.extension=path.split('.').pop()}}
class ItemView{registerDomEvent(t,k,f,c){t.addEventListener(k,f,c)} constructor(leaf){this.navigation=true;this.contentEl=document.querySelector('main');this.app=leaf.app}}
class Modal{constructor(app){this.app=app;this.contentEl=document.createElement('div')}setTitle(){}open(){document.body.prepend(this.contentEl);this.onOpen()}close(){this.contentEl.remove();this.onClose()}}
class Plugin{constructor(){this.app=app}async loadData(){return data}async saveData(d){window.saved=d}registerView(k,f){this.factory=f}registerEvent(){}addRibbonIcon(){}addCommand(){}}
class FuzzySuggestModal extends Modal {
  setPlaceholder(label){this.contentEl.setAttribute('aria-label',label)}
  onOpen(){}
  onClose(){}
}
class Menu{
 constructor(){this.items=[]}
 addItem(build){
  const item={};for(const k of ['setTitle','setIcon','setChecked','setDisabled','onClick'])item[k]=value=>{item[k+'Value']=value;return item};
  build(item);this.items.push(item)
 }
 showAtPosition(){window.menu=this}
}
const lib={Menu,TFile,ItemView,Modal,Plugin,FuzzySuggestModal,Notice:class{constructor(m){window.notice=m}}};
const app={vault:{on(){},read:async f=>f.body,process:async(f,fn)=>f.body=fn(f.body),getAbstractFileByPath:p=>files.get(p),createFolder:async p=>files.set(p,{}),create:async(p,b)=>{if(files.has(p))throw Error('existing file');let f=new TFile(p,b);files.set(p,f);return f}},fileManager:{generateMarkdownLink:f=>'[['+f.path.split('/').pop().slice(0,-3)+']]'},workspace:{getLeavesOfType:()=>[],getLeaf:()=>({openFile:f=>window.last=f})}};
for(const n of data.maps[0].nodes)files.set(n.path,new TFile(n.path,'# '+n.path));
require('./vault.js').install(app,data,window);
window.files=files;
setup?.(lib,app);
let module={};new Function('module','require',main)(module,name=>name==='electron'?{clipboard}:lib);
return (async()=>{const p=new module.exports();await p.onload();window.v=p.factory({app});await window.v.onOpen()})();

};
