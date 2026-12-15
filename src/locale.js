'use strict';
// Only interface strings enter this catalog. Never translate user text, IDs,
// serialized model syntax or file paths. Untranslated phrases retain the source.
const english=require('./english');
let current='de';
function language(code){current=/^de(?:-|_|$)/i.test(code)?'de':'en'}
function uiText(value){
 if(value==='Knoten (Plural)')return current==='de'?'Knoten':'Nodes';
 if(current==='de'||typeof value!=='string')return value;
 if(Object.hasOwn(english,value))return english[value];
 const i=value.indexOf(' · ');
 if(i<0)return value;
 return value.split(' · ').map(part=>Object.hasOwn(english,part)?english[part]:part).join(' · ')
}
const dateLocale=()=>current==='de'?'de-DE':'en-GB';
module.exports={language,uiText,dateLocale};
