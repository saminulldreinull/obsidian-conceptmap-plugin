'use strict';
// Tag only modals created by this plugin. Host menus keep their own styles.
function scopedModal(Base){
 return class extends Base{
  constructor(...args){
   super(...args);
   (this.modalEl||this.contentEl)?.classList.add('kk-surface')
  }
 }
}
function fieldKey(element,key){
 if(element)element.dataset.kkField=key;
 return element
}
// Keys identify controls, not row positions. Never jump to the neighbouring
// control when a setting disappears or when the user has left the panel.
function focusKey(root,key){
 if(!root?.isConnected||!key)return false;
 const target=[...root.querySelectorAll('[data-kk-field]')].find(x=>x.dataset.kkField===key);
 if(!target||target.disabled||target.closest('[hidden]'))return false;
 target.focus({preventScroll:true});
 return root.ownerDocument.activeElement===target
}
module.exports={scopedModal,focusKey,fieldKey};
