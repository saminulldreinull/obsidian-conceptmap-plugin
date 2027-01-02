'use strict';
// A single optical grid for the primary controls. Secondary actions retain
// Obsidian's native icon catalogue and inherit the same stroke settings.
const paths={
 plus:'M5 12h14M12 5v14',
 'book-open':'M12 6Q8 3 2 4.5v15Q8 18 12 21q4-3 10-1.5v-15Q16 3 12 6v15',
 'list-tree':'M4 4v13q0 2 2 2h3M4 10h5M9 4h11m-7 6h7m-7 9h7',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 'square-plus':'M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4Zm5 5v8m-4-4h8',
 'notebook-tabs':'M6 3h12q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V5q0-2 2-2ZM8 3v18m4-13h4m-4 4h3',
 palette:'M12 3a9 9 0 1 0 0 18q3 0 2-3.1T17 14h1q3 0 3-3c0-4-4-8-9-8ZM7 12v.6m2-5v.6m5-1.2v.6m3.3 2.2v.6',
 'calendar-range':'M3 6q0-2 2-2h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2Zm0 3h18M10 9v11',
 'layout-grid':'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4Zm13 0v6m-3-3h6',
 sparkles:'M10 4C11 10 12 11 18 12C12 13 11 14 10 20C9 14 8 13 2 12C8 11 9 10 10 4ZM19 2v5m-2.5-2.5h5M19 17v4m-2-2h4',
 presentation:'M3 4h18M4 4v12h16V4m-8 12v2m-5 3 5-3 5 3M10 8l4 2-4 2Z',
 'chevron-right':'m9 6 6 6-6 6','chevron-down':'m6 9 6 6 6-6',
 'undo-2':'M8 5 3 10l5 5m-5-5h12q6 0 6 6v2',
 'redo-2':'m16 5 5 5-5 5m5-5H9q-6 0-6 6v2',
 'move-up-right':'M4 20 20 4M9 4h11v11',
 'sticky-note':'M4 6q0-2 2-2h12q2 0 2 2v8l-6 6H6q-2 0-2-2ZM14 20v-6h6',
 'message-circle-plus':'M4 16a9 9 0 1 1 4 4l-5 1Zm8-8v8m-4-4h8',
 'mouse-pointer-2':'M4 3l16 8-7 2-3 8Z',
 'paint-bucket':'m3 13 9-9 9 9H3l8 8q1 1 2 0l8-8M5 2l7 7'
};
function put(host,name,native){
 if(host.tagName!=='BUTTON')host.setAttribute('aria-hidden','true');
 if(!Object.hasOwn(paths,name)){native?.(host,name);return}
 const make=tag=>host.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
 const svg=make('svg'),path=make('path');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:18,height:18,'aria-hidden':'true',fill:'none',stroke:'currentColor',
  'stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round',focusable:'false',class:'svg-icon'}))svg.setAttribute(key,value);
 path.setAttribute('d',paths[name]);svg.append(path);host.replaceChildren(svg)
}
module.exports={put};
