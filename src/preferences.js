'use strict';
// Interface choices stay with this device and never participate in map merges.
const {uiText,language}=require('./locale');
const {focusKey,fieldKey}=require('./interface');
const key='konzeptkarten:interface-v1';
function preferences(plugin,api){
 const {app}=plugin;
 const raw=app.loadLocalStorage(key)||{};
 const prefs={
  language:['en','de'].includes(raw.language)?raw.language:'auto',
  ribbon:raw.ribbon!==false,sidebar:raw.sidebar!==false,
  favorites:[...new Set(Array.isArray(raw.favorites)?raw.favorites.filter(id=>typeof id==='string'):[])]
 };
 const apply=()=>language(prefs.language==='auto'?api.getLanguage?.()||'de':prefs.language);
 apply();
 const change=(name,value)=>{
  app.saveLocalStorage(key,{...prefs,[name]:value});
  prefs[name]=value;
  if(name==='language')apply();
  plugin.navigation?.update(name)
 };
 const {PluginSettingTab,Setting}=api;
 if(PluginSettingTab&&Setting&&plugin.addSettingTab){
  class MapSettings extends PluginSettingTab{
   display(){
    const root=this.containerEl;
    const doc=root.ownerDocument;
    const previous=root.contains(doc.activeElement)?doc.activeElement.dataset.kkField:null;
    root.replaceChildren();root.classList.add('kk-preferences');
    const group=label=>{
     const title=doc.createElement('h3');
     title.className='kk-pref-heading';title.textContent=uiText(label);root.appendChild(title)
    };
    group('Oberfläche');
    new Setting(root).setName(uiText('Sprache')).setDesc(uiText('Die Sprache der Kartenwerkzeuge. Karteninhalte bleiben unverändert.'))
     .addDropdown(d=>{
      fieldKey(d.selectEl,'language')?.setAttribute('aria-label',uiText('Sprache'));
      d.addOption('auto',uiText('Wie Obsidian')).addOption('de','Deutsch').addOption('en','English')
      .setValue(prefs.language).onChange(next=>{change('language',next);this.display()})});
    group('Navigation');
    const toggle=(name,label,description)=>new Setting(root).setName(uiText(label)).setDesc(uiText(description))
     .addToggle(t=>{
      fieldKey(t.toggleEl,name)?.setAttribute('aria-label',uiText(label));
      t.setValue(prefs[name]).onChange(v=>change(name,v))
     });
    toggle('ribbon','Symbol in der Werkzeugleiste','Konzeptkarten über die linke Symbolleiste öffnen.');
    toggle('sidebar','Kartenübersicht mit öffnen','Beim Klick auf das Symbol zusätzlich die Karten im linken Bereich anzeigen.');
    focusKey(root,previous)
   }
  }
  plugin.addSettingTab(new MapSettings(app,plugin))
 }
 return {prefs,change}
}
module.exports=preferences;
