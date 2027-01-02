// Eduba Note Essential 3.0.6 by Cj Lee
const {
  Plugin,
  PluginSettingTab, Modal, Notice,
  Setting,
  MarkdownView,
  Platform
} = require('obsidian');
// Preserve a visible paragraph across a change of Markdown mode.
function installReadingPosition(plugin) {
  const prototype = MarkdownView.prototype;
  const original = prototype.setMode;
  if (typeof original !== 'function') return;
  const pending = new Map();
  const previous = new WeakMap();

  function viewport(view) {
    return view.getMode() === 'source' ? view.editMode?.cm?.scrollDOM :
      view.previewMode?.renderer?.sizerEl?.parentElement;
  }

  function paragraph(view, target) {
    const box = viewport(view);
    if (!box?.clientHeight) return;
    const bounds = box.getBoundingClientRect();
    const editing = view.getMode() === 'source';
    const cm = view.editMode?.cm;
    const renderer = view.previewMode?.renderer;
    const selector = editing ? '.cm-content > .cm-line' : '.el-p > p';
    let best;
    for (const node of box.querySelectorAll(selector)) {
      if (editing && node.parentElement !== cm.contentDOM) continue;
      if (node.closest('.internal-embed, .markdown-embed, .cm-table-widget')) continue;
      const rect = node.getBoundingClientRect();
      if (rect.bottom <= bounds.top || rect.top >= bounds.bottom || !node.textContent.trim()) continue;
      const y = rect.top - bounds.top;
      const distance = Math.abs(y - bounds.height / 2);
      if (!target && best && distance >= best.distance) continue;
      const line = editing ? cm.state.doc.lineAt(cm.posAtDOM(node)).number - 1 :
        renderer.getSectionInfo(node)?.lineStart;
      if (!Number.isInteger(line)) continue;
      if (target && line !== target.line) continue;
      if (target || !editing || !node.matches('.HyperMD-header,.HyperMD-list-line,.HyperMD-quote,.HyperMD-codeblock')) {
        best = {line, y, distance};
        if (target) return best;
      }
    }
    return best;
  }

  function capture(view) {
    const box = viewport(view);
    if (!view.file || !box || box.scrollTop < 2 || box.scrollHeight - box.clientHeight - box.scrollTop < 2) return;
    const last = previous.get(view);
    if (last?.file === view.file && last.mode === view.getMode() && Math.abs(box.scrollTop - last.top) < 1) {
      const same = paragraph(view, last);
      if (same) return same;
    }
    return paragraph(view);
  }

  function restore(view, anchor, file) {
    const box = viewport(view);
    if (!box || view.file !== file) return;
    const win = box.ownerDocument.defaultView;
    const events = ['wheel','touchstart','pointerdown','keydown','beforeinput'];
    let timer;
    const stop = () => {
      win.clearTimeout(timer);
      for (const event of events) win.removeEventListener(event, stop, true);
      pending.delete(view);
    };
    pending.set(view, stop);
    for (const event of events) win.addEventListener(event, stop, {capture:true, passive:true});
    const delays = [32, 65, 120, 220];
    function align() {
      if (!box.isConnected || view.file !== file || viewport(view) !== box) return stop();
      try {
        const match = paragraph(view, anchor);
        if (match) {
          const delta = match.y - anchor.y;
          if (Math.abs(delta) > 0.75 && Math.abs(delta) < box.clientHeight / 2)
            box.scrollTop += delta;
          previous.set(view, {file, mode:view.getMode(), line:anchor.line, top:box.scrollTop});
        }
      } catch { return stop(); }
      if (!delays.length) return stop();
      timer = win.setTimeout(align, delays.shift());
    }
    timer = win.setTimeout(align, delays.shift());
  }

  async function switchMode(mode, ...args) {
    if (plugin.disposed || this.app !== plugin.app || !mode || mode === this.currentMode)
      return original.call(this, mode, ...args);
    pending.get(this)?.();
    const file = this.file;
    let anchor;
    try { anchor = capture(this); } catch { /* Native scroll restoration remains available. */ }
    const changed = await original.call(this, mode, ...args);
    if (changed && anchor && !plugin.disposed && this.currentMode === mode) {
      pending.get(this)?.();
      restore(this, anchor, file);
    }
    return changed;
  }
  prototype.setMode = switchMode;
  plugin.register(() => {
    for (const stop of pending.values()) stop();
    if (prototype.setMode === switchMode) prototype.setMode = original;
  });
}

const korean = (require('obsidian').getLanguage?.() ?? globalThis.localStorage?.getItem('language')) === 'ko';
const tr = (english, koreanText) => korean ? koreanText : english;
const themeLabels = {
  "Soft background": "옅은 배경",
  "Rounded outline": "둥근 테두리",
  "Warm beige": "따뜻한 베이지",
  "Mist blue": "안개빛 파랑",
  "Pale sage": "옅은 세이지",
  "Light lavender": "연한 라벤더",
  "Pale rose": "옅은 장미",
  "LTR": "왼쪽에서 오른쪽",
  "Auto": "자동",
  "RTL": "오른쪽에서 왼쪽"
};

function translateThemeOptions(root) {
  for (const item of root.querySelectorAll?.('.setting-item[data-id^="ed-"] small') ?? []) {
    for (const node of item.childNodes) {
      if (node.nodeType === 3 && themeLabels[node.textContent]) node.textContent = themeLabels[node.textContent];
    }
    const prefix = item.querySelector('strong');
    if (prefix?.textContent === 'Default: ') prefix.textContent = '기본값: ';
  }
  for (const option of root.querySelectorAll?.('option[value^="ed-quote-"], option[value^="ed-dir-"]') ?? []) {
    const label = themeLabels[option.textContent];
    if (label) option.textContent = label;
  }
}

// The numbered hierarchy follows the actual heading tree. Missing heading
// levels are not synthetic parents, and H1 always starts a fresh sequence.
function labels(headings) {
  // Leading H3–H6 headings must not advance the first H2.
  const rootCounts = Array(7).fill(0);
  const stack = [];
  return headings.map(h => {
    const level = h.level;
    if (level === 1) {
      rootCounts.fill(0);
      stack.length = 0;
      return null;
    }
    if (level < 2 || level > 6) return null;
    while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
    const parent = stack[stack.length - 1];
    const label = parent
      ? parent.label + '.' + ++parent.children
      : String(++rootCounts[level]).padStart(2, '0');
    stack.push({level,label,children:0});
    return label;
  });
}
// CommonMark HTML block starts. Raw types have an explicit end delimiter;
// ordinary block tags and complete standalone HTML tags end at a blank line.
const HTML_BLOCK_TAG = /^<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:[\s/>]|$)/i;
const HTML_COMPLETE_TAG = /^<\/?[A-Za-z][\w-]*(?:\s+(?:[^"'<>]|"[^"]*"|'[^']*')*)?\s*\/?>[ \t]*$/;
function htmlBlock(text, paragraph) {
  const raw = text.match(/^<(script|pre|style|textarea)(?:[\s>]|$)/i);
  if (raw) return new RegExp('</'+raw[1]+'\\s*>','i');
  if (/^<\?/.test(text)) return /\?>/;
  if (/^<!\[CDATA\[/.test(text)) return /\]\]>/;
  if (/^<![A-Z]/.test(text)) return />/;
  if (HTML_BLOCK_TAG.test(text) || (!paragraph && HTML_COMPLETE_TAG.test(text))) return 'blank';
  return null;
}
// Preserve the original positions. A matching inline code span (including
// spans continued over ordinary paragraph lines) or an inline HTML tag can
// contain comment-like text without opening a comment.
function backtickEnd(text,start,length) {
  let i=start;
  while(i<text.length){
    i=text.indexOf('`',i);
    if(i<0)return -1;
    let end=i+1;
    while(text[end]==='`')end++;
    if(end-i===length)return end;
    i=end;
  }
  return -1;
}
function maskComments(text,comment,code,findLaterCode) {
  if(!comment&&!code&&!text.includes('%%')&&!text.includes('<!--')&&!text.includes('`'))
    return {text,comment:null,code:0};
  let i=0,visible='';
  while(i<text.length){
    if(code){
      const end=backtickEnd(text,i,code);
      if(end<0)return {text:visible+text.slice(i),comment,code};
      visible+=text.slice(i,end);i=end;code=0;continue;
    }
    if(comment){
      const end=text.indexOf(comment,i);
      if(end<0)return {text:visible+' '.repeat(text.length-i),comment,code};
      const next=end+comment.length;
      visible+=' '.repeat(next-i);i=next;comment=null;continue;
    }
    const c=text[i];
    if(c==='\\'&&i+1<text.length){
      visible+=text.slice(i,i+2);i+=2;continue;
    }
    if(c==='`'){
      let end=i+1;
      while(text[end]==='`')end++;
      const length=end-i,closing=backtickEnd(text,end,length);
      if(closing>=0){visible+=text.slice(i,closing);i=closing;continue;}
      if(findLaterCode?.(length))return {text:visible+text.slice(i),comment,code:length};
      visible+=text.slice(i,end);i=end;continue;
    }
    if(text.startsWith('<!--',i)||text.startsWith('%%',i)){
      const html=text.startsWith('<!--',i);
      comment=html?'-->':'%%';
      const length=html?4:2;
      visible+=' '.repeat(length);i+=length;continue;
    }
    if(c==='<'){
      const tag=text.slice(i).match(/^<\/?[A-Za-z][\w-]*(?:"[^"]*"|'[^']*'|[^"'<>])*>/);
      if(tag){visible+=tag[0];i+=tag[0].length;continue;}
    }
    visible+=c;i++;
  }
  return {text:visible,comment,code};
}
function parseHeadings(doc) {
  const headings=[];
  let fence=null, front=false, comment=null, html=null, paragraph=null, listIndent=0, listBlank=false, inlineCode=0;
  for(let i=1;i<=doc.lines;i++){
    const line=doc.line(i), raw=line.text.replace(/\r$/,'');
    const previous=paragraph;
    paragraph=null;
    if(i===1 && /^\uFEFF?---\s*$/.test(raw)){front=true;continue;}
    if(front){if(/^(---|\.\.\.)\s*$/.test(raw))front=false;continue;}
    if(fence){if(fence.test(raw))fence=null;continue;}
    if(html){
      if(html==='blank'){if(!raw.trim())html=null;}
      else if(html.test(raw))html=null;
      continue;
    }
    const wasComment=!!comment;
    // Nested list headings and quoted material are not document headings.
    // Keep list indentation across blank lines; leave the list on dedent.
    if(!comment){
      if(listIndent){
        if(!raw.trim()){listBlank=true;continue;}
        const indent=raw.match(/^[ \t]*/)[0].replace(/\t/g,'    ').length;
        if(indent>=listIndent){listBlank=false;continue;}
        const interrupt=/^ {0,3}(?:#{1,6}(?:[ \t]+|$)|>|(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$)|[-=*_]{3,}[ \t]*$|`{3,}|~{3,}|<)/.test(raw);
        if(!listBlank&&!interrupt)continue;
        listIndent=0;listBlank=false;
      }
      const list=raw.match(/^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$)/);
      if(list&&!/^ {0,3}(?:([-*_])(?:[ \t]*\1){2,})[ \t]*$/.test(raw)){
        listIndent=Math.max(2,list[0].replace(/\t/g,'    ').length);listBlank=false;
        continue;
      }
      if(/^ {0,3}>/.test(raw))continue;
    }
    // Block code has priority over inline comment syntax.
    if(!comment){
      const fm=raw.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if(fm && !(fm[1][0]==='`' && fm[2].includes('`'))){
        fence=new RegExp('^ {0,3}'+fm[1][0]+'{'+fm[1].length+',}[ \\t]*$');continue;
      }
      const indented=/^(?: {4}| {0,3}\t)/.test(raw);
      if(indented&&!previous)continue;
      const block=!indented&&htmlBlock(raw.trimStart(),previous);
      if(block){
        html=block==='blank'||!block.test(raw)?block:null;
        continue;
      }
    }
    if(!raw.trim())inlineCode=0;
    const findLaterCode=length=>{
      if(/^ {0,3}#{1,6}(?:[ \t]+|$)/.test(raw))return false;
      for(let j=i+1;j<=doc.lines;j++){
        const next=doc.line(j).text;
        if(!next.trim()||/^ {0,3}(?:#{1,6}(?:[ \t]+|$)|>|(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$)|[-=*_]{3,}[ \t]*$|`{3,}|~{3,}|<)/.test(next))return false;
        if(backtickEnd(next,0,length)>=0)return true;
      }
      return false;
    };
    const masked=maskComments(raw,comment,inlineCode,findLaterCode);
    comment=masked.comment;
    inlineCode=masked.code;
    const text=masked.text;
    if(wasComment||!text.trim())continue;
    // A delimiter hidden by a comment cannot become a new heading merely
    // because the comment was replaced with spaces.
    const atx=raw.match(/^ {0,3}(#{1,6})(?:[ \t]+|$)/);
    if(atx && text.slice(0,atx[0].length).includes('#')){
      headings.push({level:atx[1].length,pos:line.from,line:i-1,
        title:text.slice(atx[0].length).trim().replace(/[ \t]+#+[ \t]*$/,'')});
      continue;
    }
    const trimmed=text.trimStart();
    if(/^(=+|-+)\s*$/.test(trimmed)){
      if(previous && /^ {0,3}[=-]+[ \t]*$/.test(raw))
        headings.push({level:trimmed[0]==='='?1:2,pos:previous.pos,line:previous.line,title:previous.title});
      continue;
    }
    if(/^(?:>|(?:[-*+]|\d+[.)])(?:\s|$)|(?:\*\s*){3,}$|(?:_\s*){3,}$|(?:-\s*){3,}$)/.test(trimmed))continue;
    if(comment)continue;
    paragraph=previous||{pos:line.from,line:i-1,title:trimmed.trim()};
  }
  return headings;
}
function parseText(text) {
  let pos=0;
  const lines=text.split('\n').map(text=>{const line={text,from:pos};pos+=text.length+1;return line;});
  return parseHeadings({lines:lines.length,line:i=>lines[i-1]});
}
// Preserve explicit numbering when it exactly matches the calculated label.
// Unrelated leading numbers (years, verses, dates) remain ordinary title text.
function displayLabels(headings) {
  const numbers=labels(headings);
  return numbers.map((number,i)=>{
    if(!number)return null;
    const prefix=(headings[i].title||headings[i].heading||'').match(/^\s*(\d+(?:\.\d+)*)([.)])?\s+/);
    if(!prefix||(!prefix[2]&&!prefix[1].includes('.')&&!/^0\d/.test(prefix[1])))return number;
    const canonical=s=>s.split('.').map(Number).join('.');
    return canonical(number)===canonical(prefix[1])?null:number;
  });
}
// Native Reading View normally renders one block at a time and may recycle
// blocks across scrolls and edits. Match individual native headings without
// requiring an entire postprocessor fragment to have the same shape as the
// source. Never number a repeated title globally when its position is unknown.
const HEADING_SELECTOR='h1,h2,h3,h4,h5,h6';
const normalizeHeading=text=>String(text||'').normalize('NFC').replace(/\s+/g,' ').trim();
function headingText(node){
  const raw=node.getAttribute('data-heading');
  if(raw!==null)return normalizeHeading(raw);
  return normalizeHeading([...node.childNodes].filter(n=>!n.classList?.contains('ed-heading-number')).map(n=>n.textContent).join(''));
}
function titleAliases(title){
  const raw=normalizeHeading(title);
  // Keep the raw Markdown as the primary identity. The second alias supports
  // renderers that expose formatted text instead of native data-heading.
  const plain=normalizeHeading(raw.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g,'$2')
    .replace(/\[\[([^\]]+)\]\]/g,'$1').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1')
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g,(_,a,b)=>a||b)
    .replace(/`([^`]+)`/g,'$1').replace(/<\/?[A-Za-z][^>]*>/g,''));
  return new Set([raw,plain]);
}
function headingNodes(el){
  return [...(el.matches(HEADING_SELECTOR)?[el]:[]),...el.querySelectorAll(HEADING_SELECTOR)]
    .filter(h=>!h.closest('.callout,.markdown-embed,blockquote,li,.inline-title'));
}
function annotateHeadings(el,file,section,headings,numbers) {
  let nodes=headingNodes(el);
  if(!nodes.length)return false;
  // Obsidian's native PDF optionally inserts its own unnumbered filename.
  if(!section&&el.closest('.print')&&nodes[0].tagName==='H1'&&nodes[0].parentElement===el&&
      !nodes[0].hasAttribute('data-heading')&&headingText(nodes[0])===normalizeHeading(file.basename)){
    nodes[0].querySelectorAll(':scope > .ed-heading-number').forEach(n=>n.remove());
    nodes=nodes.slice(1);
  }
  if(!nodes.length)return true;
  const range=section&&Number.isInteger(section.lineStart)&&Number.isInteger(section.lineEnd)&&section.lineStart>=0&&section.lineEnd>=section.lineStart;
  let start=0,end=headings.length;
  if(range){
    let hi=end;
    while(start<hi){
      const mid=(start+hi)>>>1;
      if(headings[mid].line<section.lineStart)start=mid+1;else hi=mid;
    }
    end=start;
    while(end<headings.length&&headings[end].line<=section.lineEnd)end++;
  }
  const level=node=>Number(node.tagName.slice(1));
  const identities=new Map();
  const matches=(node,i)=>{
    if(level(node)!==headings[i]?.level)return false;
    let aliases=identities.get(i);
    if(!aliases){aliases=titleAliases(headings[i].title||headings[i].heading);identities.set(i,aliases);}
    return aliases.has(headingText(node));
  };
  const assignments=new Map(),used=new Set();
  const assign=(node,i)=>{assignments.set(node,i);used.add(i);};
  // Precise native section positions handle identical titles and multiline
  // Setext headings, even if the source text and rendered text differ slightly.
  if(nodes.length===end-start&&nodes.every((node,i)=>level(node)===headings[start+i]?.level&&
       (matches(node,start+i)||(range&&nodes.length===1&&headings[start+i].line===section.lineStart&&headingText(node).startsWith(normalizeHeading(headings[start+i].title)+' '))))){
    nodes.forEach((node,i)=>assign(node,start+i));
  }else{
    const resolve=(from,to,globalUnique=false)=>{
      for(const node of nodes){
        if(assignments.has(node))continue;
        const candidates=[];
        for(let i=from;i<to;i++)if((globalUnique||!used.has(i))&&matches(node,i))candidates.push(i);
        if(candidates.length!==1||used.has(candidates[0]))continue;
        // If this fragment contains more than one indistinguishable title,
        // a single candidate cannot safely be assigned to either one.
        const rivals=nodes.filter(n=>!assignments.has(n)&&matches(n,candidates[0]));
        if(rivals.length===1)assign(node,candidates[0]);
      }
    };
    resolve(start,end);
    // Section information may be unavailable during asynchronous rendering,
    // or stale for a recycled fragment. Only globally unique identities are
    // eligible here, preserving the correct sequence in very long notes.
    if(range&&assignments.size<nodes.length)resolve(0,headings.length,true);
  }
  for(const [h,i] of assignments){
    const number=numbers[i],old=[...h.querySelectorAll(':scope > .ed-heading-number')];
    if(!number){old.forEach(n=>n.remove());continue;}
    if(old.length===1&&old[0].textContent===number&&old[0].dataset.level===String(headings[i].level))continue;
    old.forEach(n=>n.remove());
    const span=h.ownerDocument.createElement('span');
    span.className='ed-heading-number';
    span.dataset.level=String(headings[i].level);
    span.textContent=number;
    span.setAttribute('aria-hidden','true');
    h.prepend(span);
  }
  // Unresolved real headings are retried by the caller once their native
  // section metadata is ready. Never delete a valid badge merely because a
  // different heading in the fragment couldn't be matched.
  return assignments.size===nodes.length;
}
// Native metadata is produced by the same Markdown parser as Reading View
// and only contains document-level headings. Use its richer heading data
// when its positions and literal titles can be verified against the rendered
// source, and it has not omitted any headings known to the source parser.
function verifiedNativeHeadings(source,parsed,metadata){
  if(!Array.isArray(metadata)||!metadata.length)return parsed;
  const lines=source.split('\n'),offsets=[0];
  for(const line of lines)offsets.push(offsets[offsets.length - 1]+line.length+1);
  const result=[],positions=new Set();
  let last=-1;
  for(const h of metadata){
    const start=h.position?.start,end=h.position?.end;
    if(!start||!end||!Number.isInteger(start.line)||!Number.isInteger(start.offset)||
        !Number.isInteger(end.offset)||start.line<=last||h.level<1||h.level>6||
        start.line<0||start.line>=lines.length||start.offset<offsets[start.line]||
        start.offset>=offsets[start.line+1]||end.offset<=start.offset||end.offset>source.length)return parsed;
    const literal=source.slice(start.offset,end.offset);
    if(typeof h.heading!=='string'||(h.heading&&!literal.includes(h.heading)))return parsed;
    const atx=literal.match(/^ {0,3}(#{1,6})(?:[ \t]+|$)/);
    // Obsidian stores ATX/Setext source spans; a valid title alone is not
    // sufficient if a cache still describes an older document layout.
    if(atx?atx[1].length!==h.level:!(h.level<=2&&/(?:^|\n) {0,3}(?:=+|-+)[ \t]*\r?$/.test(literal)))return parsed;
    result.push({level:h.level,line:start.line,pos:start.offset,title:h.heading});
    positions.add(start.line+':'+h.level);last=start.line;
  }
  if(!parsed.every(h=>positions.has(h.line+':'+h.level)))return parsed;
  return result;
}
const NUMBER_DEFAULTS = {enabled:true,h3:false,h4:false,h5:false,h6:false};
const NUMBER_CLASSES = {enabled:'ed-hn-enabled',h3:'ed-hn-h3',h4:'ed-hn-h4',h5:'ed-hn-h5',h6:'ed-hn-h6'};
function numberSettings(saved, legacy) {
  const result = {...NUMBER_DEFAULTS};
  for (const key of Object.keys(result)) {
    const oldKey = 'eduba-academic@@' + (key==='enabled' ? 'ed-enable-numbering' : 'ed-number-' + key);
    if (typeof saved?.[key]==='boolean') result[key] = saved[key];
    else if (typeof legacy?.[oldKey]==='boolean') result[key] = legacy[oldKey];
  }
  return result;
}
const HEADER_DEFAULTS={enabled:true,mode:'auto',style:'simple',label:'EDUBA NOTE',format:'YYYY.MM.DD',separator:'/'};
const FIELD_TYPES={created:tr('Created','생성일'),modified:tr('Modified','수정일'),full:tr('Full path','전체 폴더 경로'),current:tr('Folder','현재 폴더'),title:tr('Title','문서 제목'),custom:tr('Custom text','직접 입력'),none:tr('Hidden','숨김')};
function headerConfig(saved={}){
  const h={...HEADER_DEFAULTS,...saved};
  const types=[h.date||'created',h.path||'full',h.title===false?'none':'title'];
  delete h.tags;
  delete h.property;
  const slots=Array.isArray(h.slots)&&h.slots.length?h.slots:types.map(type=>({type}));
  h.slots=slots.filter(slot=>slot&&Object.prototype.hasOwnProperty.call(FIELD_TYPES,slot.type))
    .map(({type,text})=>({type,text:typeof text==='string'?text:''}));
  if(!h.slots.length)h.slots=[{type:'none',text:''}];
  return h;
}
function headerText(h,file){
  if(!h.enabled||h.mode==='manual'||h.mode==='hidden')return '';
  if(h.mode==='fixed')return h.label.trim();
  const dirs=file.path.split('/').slice(0,-1);
  const sep=h.separator.trim()?' '+h.separator.trim()+' ':' ';
  return h.slots.map(slot=>{
    switch(slot.type){
      case 'created':case 'modified':{
        const stamp=file.stat?.[slot.type==='modified'?'mtime':'ctime'];
        if(!Number.isFinite(stamp))return '';
        const d=new Date(stamp),pad=x=>String(x).padStart(2,'0');
        return h.format.replace('YYYY',String(d.getFullYear())).replace('MM',pad(d.getMonth()+1)).replace('DD',pad(d.getDate()));
      }
      case 'full':return dirs.join(sep);
      case 'current':return dirs[dirs.length-1];
      case 'title':return file.basename;
      case 'custom':return slot.text?.trim();
      default:return '';
    }
  }).filter(Boolean).join(sep);
}

function insertTextCallout(editor){
  const from=editor.getCursor('from'), to=editor.getCursor('to');
  const selected=editor.getSelection();
  const prefix=from.ch?'\n':'';
  const suffix=to.ch<editor.getLine(to.line).length&&!selected.endsWith('\n')?'\n':'';
  const quote=selected.replace(/\n$/,'').split('\n').map(line=>'> '+line).join('\n');
  editor.replaceRange(prefix+'> [!text] '+ '\n'+quote+(selected.endsWith('\n')?'\n':suffix),from,to);
  editor.setCursor({line:from.line+(prefix?1:0),ch:10});
}

module.exports = class extends Plugin {
  async loadNumberSettings() {
    let data = await this.loadData();
    let imported = false;
    if (data == null || Object.keys(data).length === 0) {
      const base = (this.app.vault.configDir || '.obsidian') + '/plugins/heading-numbering/';
      const adapter = this.app.vault.adapter;
      try {
        if (await adapter.exists(base+'data.json')) {
          const old = JSON.parse(await adapter.read(base+'manifest.json'));
          if (old.id === 'heading-numbering' && old.author === 'Cj Lee' &&
              ['Heading numbering','Eduba Note Essential'].includes(old.name)) {
            const previous = JSON.parse(await adapter.read(base+'data.json'));
            data = {numbering:previous.numbering, outlineCollapsed:previous.outlineCollapsed, header:previous.header};
            imported = true;
          }
        }
      } catch (error) { console.warn('Eduba Note Essential: unable to import previous settings',error); }
    }
    data ||= {};
    const migrateOutline = typeof data.outlineCollapsed !== 'boolean';
    const needsMigration = !data.numbering || migrateOutline;
    let legacy;
    if (needsMigration) {
      try {
        const dir = this.app.vault.configDir || '.obsidian';
        legacy = JSON.parse(await this.app.vault.adapter.read(dir + '/plugins/obsidian-style-settings/data.json'));
      } catch { /* Style Settings may not be installed. */ }
    }
    if (this.disposed) return;
    this.numbering = numberSettings(data.numbering,legacy);
    const outlineCollapsed = migrateOutline
      ? legacy?.['eduba-academic@@ed-outline-collapsed'] === true
      : data.outlineCollapsed;
    this.numberData = {...data,header:headerConfig(data.header),numbering:this.numbering,outlineCollapsed};
    this.numberData.header.right=headerConfig({mode:'hidden',slots:[{type:'created'}],...data.header?.right,enabled:true});
    this.headerOverrides=new Map(Object.entries(data.noteHeaders||{}));
    this.numberBodies = new Set();
    this.applyNumberSettings();
    if (needsMigration || imported) {
      try { await this.saveData(this.numberData); }
      catch (error) { console.warn('Eduba Note Essential: initial settings could not be saved',error); }
    }
    if (this.disposed) {
      for (const body of this.numberBodies) body.classList.remove(...Object.values(NUMBER_CLASSES));
      return;
    }
    const plugin = this;
    this.addSettingTab(new class extends PluginSettingTab {
      display() {
        this.containerEl.empty();
        plugin.headerSettings(this.containerEl);
        new Setting(this.containerEl).setName(tr('Heading numbering','제목 번호')).setHeading();
        new Setting(this.containerEl)
          .setName(tr('Enable heading numbering','제목 번호 사용'))
          .setDesc(tr('Show numbering for H2 and the enabled lower levels. H1 restarts numbering.','H2와 선택한 하위 제목에 번호를 붙이며 H1에서 다시 시작합니다.'))
          .addToggle(toggle=>toggle.setValue(plugin.numbering.enabled).onChange(value=>plugin.setNumberSetting('enabled',value)));
        for (const level of [3,4,5,6]) {
          const key = 'h'+level;
          new Setting(this.containerEl)
            .setName(tr('Number H','제목 번호 H')+level+' ('+'#'.repeat(level)+')')
            .addToggle(toggle=>toggle.setValue(plugin.numbering[key]).onChange(value=>plugin.setNumberSetting(key,value)));
        }
        if (!Platform?.isMobile) {
          new Setting(this.containerEl).setName(tr('Outline','목차')).setHeading();
          new Setting(this.containerEl)
            .setName(tr('Start outline collapsed','목차 기본 접기'))
            .setDesc(tr('Show only top-level headings on open, even without numbering. Turn off to expand all.','노트를 열 때 최상위 제목만 표시합니다. 끄면 모두 펼칩니다. 제목 번호와 별개로 작동합니다.'))
            .addToggle(toggle=>toggle.setValue(plugin.numberData.outlineCollapsed)
              .onChange(value=>plugin.setOutlineCollapsed(value)));
        }
      }
    }(this.app,this));
    this.registerEvent(this.app.workspace.on('layout-change',()=>this.applyNumberSettings()));
    this.registerEvent(this.app.workspace.on('window-open',(_workspaceWindow,win)=>{
      this.applyNumberSettings(win?.document?.body);
    }));
    this.registerEvent(this.app.workspace.on('window-close',(_workspaceWindow,win)=>{
      const body = win?.document?.body;
      if (body) {
        body.classList.remove(...Object.values(NUMBER_CLASSES));
        this.numberBodies.delete(body);
      }
    }));
    this.register(()=>{
      for (const body of this.numberBodies) body.classList.remove(...Object.values(NUMBER_CLASSES));
      this.numberBodies.clear();
    });
  }
  applyNumberSettings(extraBody) {
    if (this.disposed || !this.numbering) return;
    this.numberBodies.add(document.body);
    if (extraBody) this.numberBodies.add(extraBody);
    this.app.workspace.iterateAllLeaves?.(leaf=>{
      const body = leaf.containerEl?.ownerDocument?.body;
      if (body) this.numberBodies.add(body);
    });
    for (const body of this.numberBodies) {
      if (!body.isConnected || body.ownerDocument.defaultView?.closed) { this.numberBodies.delete(body); continue; }
      for (const [key,cls] of Object.entries(NUMBER_CLASSES)) body.classList.toggle(cls,this.numbering[key]);
    }
  }
  async setNumberSetting(key,value) {
    if (!Object.prototype.hasOwnProperty.call(NUMBER_DEFAULTS,key)) return;
    this.numbering[key] = value;
    this.applyNumberSettings();
    return this.savePreferences();
  }
  async setOutlineCollapsed(value) {
    this.numberData.outlineCollapsed = value;
    this.scheduleOutlineDefaults?.();
    return this.savePreferences();
  }
  async savePreferences() {
    const snapshot = {...this.numberData,numbering:{...this.numbering}};
    // Serialize updates when several toggles are changed quickly.
    const save = (this.numberSave || Promise.resolve()).catch(()=>{}).then(()=>this.saveData(snapshot));
    this.numberSave = save;
    await save;
  }
  headerSettings(container) {
    const update=(side,key,value)=>{
      const h=this.numberData.header;
      if(side==='right')h.right={...h.right,[key]:value};
      else h[key]=value;
      this.updateHeaders?.();
      return this.savePreferences();
    };
    const header=this.numberData.header;
    new Setting(container).setName(tr('Note header','노트 상단 정보')).setHeading();
    new Setting(container).setName(tr('Show note header','상단 정보 표시'))
      .setDesc(tr('Click the header to edit this note only.','상단을 클릭하면 현재 노트만 수정합니다.'))
      .addToggle(c=>c.setValue(header.enabled).onChange(v=>{
        options.hidden=!v;
        return update(null,'enabled',v);
      }));
    const options=container.createDiv();
    options.hidden=!header.enabled;
    new Setting(options).setName(tr('Appearance','디자인'))
      .addDropdown(c=>c.addOptions({simple:tr('Simple','기본'),rule:tr('Underline','구분선'),sand:tr('Sand','모래색 배경')})
        .setValue(header.style).onChange(v=>update(null,'style',v)));
    for(const side of ['left','right']){
      const right=side==='right';
      const h=right?header.right:header;
      new Setting(options).setName(right?tr('Right','오른쪽'):tr('Left','왼쪽')).setHeading();
      const change=(key,v)=>{
        const save=update(side,key,v);
        if(key==='mode'){fixed.hidden=v!=='fixed';auto.hidden=v!=='auto';}
        return save;
      };
      const select=(el,key,name,items)=>new Setting(el).setName(name)
        .addDropdown(c=>c.addOptions(items).setValue(h[key]).onChange(v=>change(key,v)));
      const field=(el,key,name)=>new Setting(el).setName(name)
        .addText(c=>c.setValue(h[key]).onChange(v=>change(key,v)));
      const modes={auto:right?tr('Automatic','자동'):tr('Automatic','자동 · [!meta] 우선'),fixed:tr('Shared text','공통 문구'),hidden:tr('Off','표시 안 함')};
      if(!right)modes.manual=tr('Manual','[!meta]만');
      select(options,'mode',tr('Content','표시 방식'),modes);
      const fixed=options.createDiv(),auto=options.createDiv();
      fixed.hidden=h.mode!=='fixed';auto.hidden=h.mode!=='auto';
      field(fixed,'label',tr('Shared text','공통 문구'));
      const el=auto;
      const box=el.createDiv();
      const current=()=>(right?header.right:header).slots;
      const replace=(slots,refresh=true)=>{
        const result=change('slots',slots);
        if(refresh)draw();
        return result;
      };
      const draw=()=>{
        box.empty();
        const slots=current();
        slots.forEach((slot,i)=>{
          const edit=(patch,refresh)=>replace(current().map((v,j)=>j===i?{...v,...patch}:v),refresh);
          const move=delta=>{
            const list=current().slice();
            list.splice(i+delta,0,...list.splice(i,1));
            return replace(list);
          };
          const row=new Setting(box).setName(tr('Field','항목 ')+(i+1))
            .addDropdown(c=>c.addOptions(FIELD_TYPES).setValue(slot.type).onChange(type=>edit({type},true)));
          if(i>0)row.addExtraButton(c=>c.setIcon('arrow-up').setTooltip(tr('Move up','위로')).onClick(()=>move(-1)));
          if(i<slots.length-1)row.addExtraButton(c=>c.setIcon('arrow-down').setTooltip(tr('Move down','아래로')).onClick(()=>move(1)));
          if(slots.length>1)row.addExtraButton(c=>c.setIcon('trash-2').setTooltip(tr('Remove','삭제')).onClick(()=>replace(current().filter((_,j)=>j!==i))));
          if(slot.type==='custom'){
            new Setting(box).setName(tr('Text','고정 문구'))
              .addText(c=>c.setPlaceholder('EDUBA NOTE').setValue(slot.text||'').onChange(v=>edit({text:v},false)));
          }
        });
      };
      draw();
      new Setting(el).setName(tr('Field order','항목 순서'))
        .setDesc(tr('Automatic mode skips empty fields. Reset replaces custom text and fields with the defaults.','자동 모드에서 빈 항목은 건너뜁니다. 초기화하면 입력한 문구와 구성이 기본 항목으로 바뀝니다.'))
        .addButton(c=>c.setButtonText(tr('Add','추가')).onClick(()=>replace([...current(),{type:'custom',text:''}])))
        .addButton(c=>c.setButtonText(tr('Reset','초기화')).onClick(()=>replace(right?[{type:"created"}]:headerConfig().slots)));
      select(el,'format',tr('Date format','날짜 형식'),{'YYYY.MM.DD':'YYYY.MM.DD','YYYY-MM-DD':'YYYY-MM-DD','DD/MM/YYYY':'DD/MM/YYYY'});
      field(el,'separator',tr('Separator','구분 기호'));
    }
  }
  headerValues(file,meta){
    const h=this.numberData.header;
    const saved=this.headerOverrides.get(file.path)||{};
    const defaults={
      left:h.mode==='hidden'?'':meta?.textContent?.trim()||headerText(h,file),
      right:headerText(h.right,file)
    };
    return {saved,defaults, left:saved.left??defaults.left,right:saved.right??defaults.right};
  }
  async storeHeaders(next){
    const before=this.headerOverrides;
    this.headerOverrides=next;
    this.numberData.noteHeaders=Object.fromEntries(next);
    this.updateHeaders?.();
    try{await this.savePreferences();}
    catch(error){
      if(this.headerOverrides===next){
        this.headerOverrides=before;
        this.numberData.noteHeaders=Object.fromEntries(before);
        this.updateHeaders?.();
      }
      new Notice(tr('Could not save header','상단 정보를 저장하지 못했습니다.'));
      throw error;
    }
  }
  editHeader(file,side,meta){
    if(this.headerDialog||this.disposed)return;
    const {saved,defaults}=this.headerValues(file,meta);
    const dialog=new Modal(this.app);
    this.headerDialog=dialog;
    dialog.titleEl.setText(tr('Note header · ','노트 상단 정보 · ')+file.basename);
    dialog.contentEl.createEl('p',{text:tr('Changes apply only to this note. Use defaults to follow plugin settings. Clear custom text to hide that side.','이 노트만 변경됩니다. 기본값을 켜면 플러그인 설정을 따릅니다. 직접 입력한 값을 비우면 해당 쪽을 숨깁니다.')});
    const fields={};
    for(const key of ['left','right']){
      const group=dialog.contentEl.createDiv({cls:'eduba-edit-side'});
      const label=key==='left'?tr('Left','왼쪽'):tr('Right','오른쪽');
      const input=group.createEl('input',{type:'text',attr:{'aria-label':label}});
      input.className='eduba-header-input';
      input.value=saved[key]??defaults[key];
      const row=new Setting(group).setName(label).setDesc(tr('Use default','기본값 사용'));
      group.prepend(row.settingEl);
      let toggle;
      row.addToggle(c=>{
        toggle=c;
        c.setValue(saved[key]===undefined).onChange(v=>{
          if(v)input.value=defaults[key];
          else input.focus();
        });
      });
      input.addEventListener('input',()=>{if(toggle.getValue())toggle.setValue(false);});
      fields[key]={input,toggle};
    }
    let busy=false;
    const save=async()=>{
      if(busy||this.disposed)return;
      if(this.app.vault.getAbstractFileByPath(file.path)!==file){
        new Notice(tr('Note not found.','노트를 찾을 수 없습니다.'));return;
      }
      const entry={};
      for(const [key,{input,toggle}] of Object.entries(fields))
        if(!toggle.getValue())entry[key]=input.value.trim();
      const next=new Map(this.headerOverrides);
      if(Object.keys(entry).length)next.set(file.path,entry);
      else next.delete(file.path);
      busy=true;
      try{await this.storeHeaders(next);dialog.close();}
      catch{busy=false;}
    };
    new Setting(dialog.contentEl)
      .addButton(c=>c.setButtonText(tr('Cancel','취소')).onClick(()=>dialog.close()))
      .addButton(c=>c.setButtonText(tr('Save','저장')).setCta().onClick(save));
    dialog.contentEl.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing&&e.target.tagName==='INPUT'){e.preventDefault();void save();}
    });
    dialog.onClose=()=>{this.headerDialog=null;dialog.contentEl.empty();};
    dialog.open();
    fields[side].input.focus();fields[side].input.select();
  }
  removeHeader(n){
    const row=n.querySelector(':scope > .eduba-note-row, :scope > .mod-header > .eduba-note-row');
    row?.remove();
    n.querySelectorAll('.eduba-meta-actions').forEach(el=>el.remove());
    n.querySelectorAll('.eduba-meta-replaced').forEach(el=>el.classList.remove('eduba-meta-replaced'));
    n.removeAttribute('data-eduba-look');
  }
  renderHeader(n,file,print=false){
    const h=this.numberData.header;
    if(!h.enabled)return;
    n.dataset.edubaLook=h.style;
    const meta=[...n.querySelectorAll('.callout[data-callout="meta"] > .callout-title > .callout-title-inner, .ed-meta')]
      .find(el=>!el.closest('.markdown-embed,.internal-embed'));
    const {left,right,saved}=this.headerValues(file,meta);
    const replaceMeta=!!meta&&(saved.left!==undefined||h.mode==='hidden');
    for(const el of n.querySelectorAll('.eduba-meta-replaced')){
      if(el!==meta||!replaceMeta)el.classList.remove('eduba-meta-replaced');
    }
    if(replaceMeta)meta.classList.add('eduba-meta-replaced');
    const useMeta=meta&&!replaceMeta;
    if(useMeta&&print&&!right)return;
    // The reader measures its native header when positioning search matches.
    const host=!print&&n.matches('.markdown-preview-sizer') ? n.querySelector(':scope > .mod-header') : null;
    if(!print&&n.matches('.markdown-preview-sizer')&&!host&&!useMeta)return;
    const anchor=useMeta?meta.parentElement:(host||n);
    const old=n.querySelector(':scope > .eduba-note-row, :scope > .mod-header > .eduba-note-row');
    if(useMeta||old?.parentElement!==anchor)old?.remove();
    for(const el of n.querySelectorAll('.eduba-meta-actions')){
      if(!useMeta||el.parentElement!==anchor)el.remove();
    }
    if(!useMeta&&!left&&!right){old?.remove();return;}
    let row=anchor.querySelector(':scope > .'+(useMeta?'eduba-meta-actions':'eduba-note-row'));
    if(!row){
      row=anchor.createDiv({cls:useMeta?'eduba-meta-actions':'eduba-note-row'});
      if(!useMeta)anchor.prepend(row);
      for(const key of ['left','right']){
        const btn=row.createEl(print?'span':'button',{cls:'eduba-header-'+key});
        if(!print){
          btn.type='button';
          btn.addEventListener('mousedown',e=>e.stopPropagation());
          btn.addEventListener('click',e=>{
            e.preventDefault();e.stopPropagation();
            this.editHeader(row.edubaFile,key,row.edubaMeta);
          });
        }
      }
    }
    // Obsidian can prepend the inline title after attaching the editor.
    if(!useMeta&&anchor.matches('.cm-sizer')&&anchor.firstElementChild!==row)anchor.prepend(row);
    row.edubaFile=file;row.edubaMeta=meta;
    for(const [i,value] of [useMeta?'':left,right].entries()){
      const btn=row.children[i];
      if(btn.textContent!==value)btn.textContent=value;
      if(!print)btn.setAttribute('aria-label',i?tr('Edit right header','오른쪽 상단 편집'):tr('Edit left header','왼쪽 상단 편집'));
    }
  }
  startHeaders(){
    const {workspace:ws,vault}=this.app;
    const tracked=new Map();
    let timer;
    const moveOverrides=(oldPath,newPath)=>{
      const next=new Map(this.headerOverrides);
      let changed=false;
      for(const [path,entry] of this.headerOverrides){
        if(path!==oldPath&&!path.startsWith(oldPath+'/'))continue;
        next.delete(path);
        if(newPath)next.set(newPath+path.slice(oldPath.length),entry);
        changed=true;
      }
      if(changed)void this.storeHeaders(next).catch(()=>{});
    };
    this.registerEvent(vault.on('rename',(file,old)=>moveOverrides(old,file.path)));
    this.registerEvent(vault.on('delete',file=>moveOverrides(file.path,null)));
    this.addCommand({id:'edit-note-header',name:tr('Edit note header','노트 상단 정보 편집'),checkCallback:checking=>{
      const view=ws.getActiveViewOfType(MarkdownView);
      if(!view?.file||!this.numberData.header.enabled)return false;
      if(!checking)this.editHeader(view.file,'left',view.contentEl.querySelector('.callout[data-callout="meta"] .callout-title-inner,.ed-meta'));
      return true;
    }});
    this.registerMarkdownPostProcessor((el,ctx)=>{
      if(!el.matches('.print > .markdown-preview-view')||!this.numberData.header.enabled)return;
      const file=vault.getAbstractFileByPath(ctx.sourcePath);
      if(file?.stat)this.renderHeader(el,file,true);
    },1000);
    const clear=node=>{
      this.removeHeader(node);
    };
    const dirtyFiles = new Set();
    let refreshAll = false;
    const schedule = file => {
      if (this.disposed) return;
      if (file) dirtyFiles.add(file);
      else refreshAll = true;
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        const files = refreshAll ? null : new Set(dirtyFiles);
        dirtyFiles.clear();
        refreshAll = false;
        this.updateHeaders?.(files);
      }, 60);
    };
    this.updateHeaders=(files = null)=>{
      if(this.disposed)return;
      const h=this.numberData.header,active=new Set();
      if(h.enabled)for(const leaf of ws.getLeavesOfType('markdown')){
        const view=leaf.view,file=view?.file,root=view?.contentEl;
        if(!file||!root)continue;
        active.add(root);
        let state=tracked.get(root);
        if (files && state && !files.has(file)) continue;
        if(!state){
          const observer=new root.ownerDocument.defaultView.MutationObserver(records=>{
            if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&
              (n.matches(selector)||n.querySelector(selector)))))schedule(view.file);
          });
          const selector='.cm-sizer,.markdown-preview-sizer,.mod-header,.eduba-note-row,.ed-meta,.callout,.inline-title,.cm-editor,.markdown-preview-view';
          observer.observe(root,{subtree:true,childList:true});
          const onMeta=e=>{
            const title=e.target.closest?.('.callout[data-callout="meta"] .callout-title-inner,.ed-meta');
            if(!title||!view.file||e.target.closest('a,button,.markdown-embed,.internal-embed'))return;
            e.preventDefault();e.stopPropagation();
            this.editHeader(view.file,'left',title);
          };
          root.addEventListener('click',onMeta,true);
          state={observer,nodes:[],detach:()=>root.removeEventListener('click',onMeta,true)};tracked.set(root,state);
        }
        const nodes=[...root.querySelectorAll('.markdown-preview-sizer,.cm-sizer')].filter(n=>!n.closest('.markdown-embed,.internal-embed')&&!n.parentElement.closest('.markdown-preview-sizer,.cm-sizer'));
        for(const n of state.nodes)if(!nodes.includes(n))clear(n);
        state.nodes=nodes;
        for(const n of nodes)this.renderHeader(n,file);
      }
      for(const [root,state] of tracked)if(!active.has(root)){
        state.observer.disconnect();state.detach();state.nodes.forEach(clear);tracked.delete(root);
      }
    };
    const scheduleAll = () => schedule();
    for (const event of ['layout-change','active-leaf-change','file-open','window-open','window-close'])
      this.registerEvent(ws.on(event, scheduleAll));
    this.registerEvent(vault.on('rename', scheduleAll));
    this.registerEvent(vault.on('modify', file => {
      if (this.numberData.header.enabled && ws.getLeavesOfType('markdown').some(leaf => leaf.view?.file === file))
        schedule(file);
    }));
    ws.onLayoutReady(scheduleAll);
    this.register(()=>{
      clearTimeout(timer);this.headerDialog?.close();this.updateHeaders=null;
      for(const state of tracked.values()){state.observer.disconnect();state.detach();state.nodes.forEach(clear);}
      tracked.clear();
    });
    this.updateHeaders();
  }
  async onload() {
    if (korean) {
      // Settings may live in a separate window. Observe only the settings tab.
      let currentTab;
      const observer = new MutationObserver(() => {
        if (currentTab) translateThemeOptions(currentTab);
      });
      const watchSettings = () => {
        const settings = this.app.setting;
        const tab = settings?.pluginTabs?.find(item => item.id === 'obsidian-style-settings') ?? settings?.activeTab;
        const root = tab?.id === 'obsidian-style-settings' ? tab.containerEl : null;
        const next = root ?? null;
        if (currentTab === next) return;
        observer.disconnect();
        currentTab = next;
        if (currentTab) {
          translateThemeOptions(currentTab);
          observer.observe(currentTab, {childList:true, subtree:true});
        }
      };
      watchSettings();
      this.app.workspace.onLayoutReady(() => { if (!this.disposed) watchSettings(); });
      for (const event of ['css-change', 'window-open', 'layout-change'])
        this.registerEvent(this.app.workspace.on(event, watchSettings));
      this.registerDomEvent(document, 'focusin', event => {
        if (event.target.closest?.('.modal-container')) watchSettings();
      });
      this.register(() => observer.disconnect());
    }
    await this.loadNumberSettings();
    if(this.disposed)return;
    this.addCommand({id:'insert-text-callout',name:tr('Insert [!text] callout','텍스트 콜아웃 삽입'),editorCallback:insertTextCallout});
    this.registerEvent(this.app.workspace.on('editor-menu',(menu,editor)=>{
      menu.addItem(item=>item.setTitle(tr('Insert [!text]','텍스트 콜아웃 삽입')).setIcon('book-open').onClick(()=>insertTextCallout(editor)));
    }));
    this.startHeaders();
    installReadingPosition(this);
    if (this.disposed) return;
    try {
      const {
        ViewPlugin,
        Decoration,
        WidgetType
      } = require('@codemirror/view');
      class NumberWidget extends WidgetType {
        constructor(label, level) {
          super();
          this.label = label;
          this.level = level;
        }
        eq(other) {
          return this.label === other.label && this.level === other.level;
        }
        toDOM(view) {
          const span = view.dom.ownerDocument.createElement('span');
          span.className = 'ed-heading-number ed-editor-number';
          span.dataset.level = String(this.level);
          span.textContent = this.label;
          span.setAttribute('aria-hidden', 'true');
          return span;
        }
        ignoreEvent() {
          return true;
        }
      }
      function build(view) {
        const headings = parseHeadings(view.state.doc);
        const nums = displayLabels(headings);
        return Decoration.set(headings.flatMap((h, i) => nums[i] ? [Decoration.widget({
          widget: new NumberWidget(nums[i], h.level),
          side: -1
        }).range(h.pos)] : []), true);
      }
      this.registerEditorExtension(ViewPlugin.fromClass(class {
        constructor(view) {
          this.decorations = build(view);
        }
        update(u) {
          if (u.docChanged) {
            let structural = false;
            u.changes.iterChanges((a, b, c, d) => {
              const old = u.startState.doc,
                next = u.state.doc;
              if (old.lineAt(a).number !== old.lineAt(b).number || next.lineAt(c).number !== next.lineAt(d).number) {
                structural = true;
                return;
              }
              const before = old.sliceString(old.lineAt(a).from, old.lineAt(b).to);
              const after = next.sliceString(next.lineAt(c).from, next.lineAt(d).to);
              if (!before.trim() || !after.trim() || /^[ \t]|^[*+_]|^\d+[.)]/.test(before) || /^[ \t]|^[*+_]|^\d+[.)]/.test(after) || /[\n#`~=%<>!-]/.test(before + after) || old.lineAt(b).number < old.lines && /^ {0,3}[=-]+\s*$/.test(old.line(old.lineAt(b).number + 1).text)) structural = true;
            });
            this.decorations = structural ? build(u.view) : this.decorations.map(u.changes);
          }
        }
      }, {
        decorations: v => v.decorations
      }));
    } catch (error) {
      console.error('Eduba Note Essential editor initialization', error);
    }
    this.app.workspace.onLayoutReady(() => {
      if (this.disposed || Platform?.isMobile) return;
      try {
        this.setupOutlineDefaults();
        this.setupOutlineText();
      } catch (error) {
        console.error("Eduba Note outline formatting", error);
      }
    });
    // Reading and native PDF use the same parser as the editor. Cache by
    // complete source text, not a potentially stale MetadataCache heading list.
    const numberCache = new Map();
    const sourceNumbers = (path,text) => {
      let entry=numberCache.get(path);
      const file=this.app.vault.getAbstractFileByPath(path);
      const metadata=file?this.app.metadataCache.getFileCache(file)?.headings:undefined;
      if(entry?.text===text&&entry.metadata===metadata)return entry;
      const headings=verifiedNativeHeadings(text,parseText(text),metadata);
      entry={text,metadata,headings,numbers:displayLabels(headings)};
      numberCache.delete(path);
      numberCache.set(path,entry);
      if (numberCache.size>12) numberCache.delete(numberCache.keys().next().value);
      return entry;
    };
    const readingJobs=new Map(),readerObservers=new Map(),readerTimers=new Set();
    let repairQueued=false;
    const ws=this.app.workspace;
    // Native view contents are virtualized. Repair only visible reader
    // sections, using the current renderer's exact section locations.
    const updateReader=(view)=>{
      const renderer=view.previewMode?.renderer;
      const root=renderer?.sizerEl,info=renderer?.getSectionInfo;
      const file=view.file;
      if(!root||typeof info!=='function'||!file||view.getMode?.()!=='preview')return;
      const groups=new Map();
      for(const node of headingNodes(root)){
        const section=info.call(renderer,node);
        if(!section||typeof section.text!=='string'||!section.text.length)continue;
        const key=section.lineStart+':'+section.lineEnd;
        if(!groups.has(key))groups.set(key,{nodes:[],section});
        groups.get(key).nodes.push(node);
      }
      const entryText=groups.values().next().value?.section.text;
      if(!entryText)return;
      const {headings,numbers}=sourceNumbers(file.path,entryText);
      for(const {nodes,section} of groups.values()){
        const container=renderer.getSectionForElement?.(nodes[0])?.el || nodes[0].closest('.markdown-preview-section > div');
        if(container&&nodes.every(node=>container.contains(node))&&info.call(renderer,container)?.lineStart===section.lineStart)
          annotateHeadings(container,file,section,headings,numbers);
        else for(const node of nodes)annotateHeadings(node,file,section,headings,numbers);
      }
    };
    const queueReaderRepair=()=>{
      if(this.disposed||repairQueued)return;
      repairQueued=true;
      const timer=setTimeout(()=>{
        readerTimers.delete(timer);repairQueued=false;
        if(this.disposed)return;
        const live=new Set();
        for(const leaf of ws.getLeavesOfType('markdown')){
          const view=leaf.view;
          if(view.getMode?.()!=='preview')continue;
          const root=view.previewMode?.renderer?.sizerEl;
          if(!root)continue;
          live.add(root);
          if(!readerObservers.has(root)){
            const Observer=root.ownerDocument.defaultView?.MutationObserver;
            if(Observer){
              const observer=new Observer(records=>{
                if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&
                  (n.matches?.(HEADING_SELECTOR)||n.querySelector?.(HEADING_SELECTOR)))))queueReaderRepair();
              });
              observer.observe(root,{childList:true,subtree:true});
              readerObservers.set(root,observer);
            }
          }
          try{updateReader(view);}catch(error){console.warn("Eduba Note Essential: reader repair",error);}
        }
        for(const [root,observer] of readerObservers)if(!live.has(root)){observer.disconnect();readerObservers.delete(root);}
      },65);
      readerTimers.add(timer);
    };
    this.register(()=>{
      numberCache.clear();
      for(const timer of readerTimers)clearTimeout(timer);
      readerTimers.clear();readingJobs.clear();
      for(const observer of readerObservers.values())observer.disconnect();
      readerObservers.clear();
    });
    this.registerMarkdownPostProcessor(async (el,ctx) => {
      if(!headingNodes(el).length)return;
      const file=this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      if(!file||this.disposed)return;
      const token={};readingJobs.set(el,token);
      const readSection=()=>{try{return ctx.getSectionInfo(el)||ctx.getSectionInfo(headingNodes(el)[0]||el);}catch{return null;}};
      const run=async(attempt=0)=>{
        if(this.disposed||readingJobs.get(el)!==token)return;
        let section=readSection(),source=section?.text;
        // Some native render passes use an empty lastText while a file is
        // loading. Treat that as unavailable; recover the actual note text.
        if(typeof source!=='string'||!source.length){
          try{source=await this.app.vault.cachedRead(file);}catch{source=null;}
          const fresh=readSection();
          if(fresh?.text){section=fresh;source=fresh.text;}
        }
        if(this.disposed||readingJobs.get(el)!==token)return;
        let complete=false;
        if(typeof source==='string'&&source.length){
          const {headings,numbers}=sourceNumbers(file.path,source);
          if(!this.numberBodies.has(el.ownerDocument.body))this.applyNumberSettings(el.ownerDocument.body);
          complete=annotateHeadings(el,file,section,headings,numbers);
        }
        if(!complete&&attempt<3){
          const timer=setTimeout(()=>{readerTimers.delete(timer);void run(attempt+1);},[40,130,330][attempt]);
          readerTimers.add(timer);
        }else if(readingJobs.get(el)===token)readingJobs.delete(el);
        if(ctx.containerEl?.classList?.contains('markdown-preview-sizer'))queueReaderRepair();
      };
      await run();
    });
    ws.onLayoutReady(queueReaderRepair);
    for(const event of ['layout-change','active-leaf-change','file-open'])this.registerEvent(ws.on(event,queueReaderRepair));
    // Native rendering already updates the text. Refresh only visible labels.
    this.registerEvent(this.app.metadataCache.on('changed', file => {
      if (numberCache.delete(file.path)) queueReaderRepair();
    }));
    this.registerEvent(this.app.vault.on('delete', file => numberCache.delete(file.path)));
    this.registerEvent(this.app.vault.on('rename', (_, oldPath) => numberCache.delete(oldPath)));

  }
  setupOutlineDefaults() {
    const ws = this.app.workspace;
    const views = new Map();
    let stopped = false, frame = null;
    const sync = (view, state) => {
      const tree = view.tree, file = view.file;
      if (!file || !tree) { state.file = null; return; }
      if ('cachedFile' in view && view.cachedFile !== file) return;
      const close = this.numberData.outlineCollapsed;
      if (state.tree === tree && state.file === file && state.close === close) return;
      const top = tree.root?.vChildren?.children;
      if (!Array.isArray(top) || !top.length) return;
      // Obsidian virtualizes rows. Apply the initial state to the model,
      // including items outside the viewport. Never synthesize row clicks.
      const todo = [...top], branches = [];
      while (todo.length) {
        const node = todo.pop(), children = node.vChildren?.children;
        if (!Array.isArray(children) || !children.length) continue;
        todo.push(...children);
        if (typeof node.setCollapsed === 'function') branches.push(node);
      }
      if (!branches.length) return;

      if (tree.isAllCollapsed !== close && typeof tree.setCollapseAll === 'function') {
        tree.setCollapseAll(close);
      }
      // The global flag can carry over from the previous document even
      // when the newly constructed nodes are all expanded.
      for (const node of branches) if (node.collapsed !== close) node.setCollapsed(close, false);
      if (tree.isAllCollapsed !== close) view.handleCollapseAll?.(close);
      Object.assign(state, {tree, file, close});
      tree.infinityScroll?.invalidateAll?.();
    };
    const schedule = () => {
      if (stopped || frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        const live = new Set();
        for (const leaf of ws.getLeavesOfType('outline')) {
          const view = leaf.view, root = view?.containerEl;
          if (!root || leaf.isDeferred) continue;
          live.add(view);
          if (!views.has(view)) {
            const observer = new MutationObserver(schedule);
            observer.observe(root, {subtree:true,childList:true});
            views.set(view, {observer});
          }
          try { sync(view, views.get(view)); }
          catch (error) { console.warn('Eduba Note: outline defaults', error); }
        }
        for (const [view,state] of views) if (!live.has(view)) {
          state.observer.disconnect();
          views.delete(view);
        }
      });
    };
    this.scheduleOutlineDefaults = schedule;
    this.register(() => {
      this.scheduleOutlineDefaults = null;
      stopped = true;
      if (frame !== null) window.cancelAnimationFrame(frame);
      for (const state of views.values()) state.observer.disconnect();
      views.clear();
    });
    for (const event of ['file-open','layout-change','active-leaf-change','css-change'])
      this.registerEvent(ws.on(event, schedule));
    this.registerEvent(this.app.metadataCache.on('changed',schedule));
    schedule();
  }
  setupOutlineText() {
    const doc = document,
      ws = this.app.workspace;
    const outlineView = () => ws.getLeavesOfType('outline').find(leaf =>
      leaf.view?.containerEl?.ownerDocument === doc)?.view;
    const formattedTitles = new Set();
    const formatTitle = (el,track=false) => {
      if (!el || el.childElementCount || !el.textContent) return;
      const source = el.textContent;
      // Check opening boundaries in JS so older WebKit can parse the plugin.
      const pattern = /\x60+[^\x60]*\x60+|\*\*(?![\s*])(.*?[^\s\\])\*\*(?!\*)|__(?![\s_])(.*?[^\s\\])__(?![\w_])/gu;
      let start = 0;
      const fragment = doc.createDocumentFragment();
      let match;
      while ((match = pattern.exec(source))) {
        if (!match[1] && !match[2]) continue;
        const previous = source.charAt(match.index - 1);
        if (match[1] ? /[\\*]/.test(previous) : /[\\_\w]/.test(previous)) {
          pattern.lastIndex = match.index + 1;
          continue;
        }
        fragment.append(source.slice(start,match.index));
        const strong = doc.createElement('strong');
        strong.className = 'ed-outline-bold';
        strong.textContent = match[1] || match[2];
        strong.dataset.original = match[0];
        fragment.append(strong);
        if(track)formattedTitles.add(strong);
        start = match.index + match[0].length;
      }
      if (start) {
        fragment.append(source.slice(start));
        el.replaceChildren(fragment);
      }
    };
    // Keep native title transformations reversible, even on theme switch or
    // if Obsidian replaces the outline or its search results.
    let outlineRoot;

    const restoreTitles = root => {
      // Some cached virtual rows may currently be detached from the DOM.
      const all=new Set([...formattedTitles,...(root?.querySelectorAll('.ed-outline-bold')||[])]);
      for(const el of all)if(el.parentNode)el.replaceWith(el.dataset.original||el.textContent);
      formattedTitles.clear();
    };
    const themeActive = () => {
      const css = doc.defaultView.getComputedStyle(doc.body);
      return [css.getPropertyValue('--ed-note-theme'),css.getPropertyValue('--eduba-note-theme')].some(x=>x.trim()==='1');
    };
    const syncOutline = () => {
      if(this.disposed)return;
      if(!themeActive()){
        nativeOutlineObserver.disconnect();
        restoreTitles(outlineRoot);
        outlineRoot=null;

        return;
      }
      const view=outlineView(),root=view?.containerEl;
      if(root!==outlineRoot){
        nativeOutlineObserver.disconnect();
        restoreTitles(outlineRoot);
        outlineRoot=root;
        if(root)nativeOutlineObserver.observe(root,{childList:true,subtree:true,characterData:true});
      }
      if(!root)return;
      const tree=root.querySelector('.outline')||root.querySelector('.view-content')||root;
      for(const el of formattedTitles)if(!el.parentNode)formattedTitles.delete(el);
      tree.querySelectorAll('.tree-item-inner,.tree-item-inner-text').forEach(el=>formatTitle(el,true));
    };
    let outlineSyncFrame=null;
    const queueOutlineSync=()=>{
      if(this.disposed||outlineSyncFrame!==null)return;
      outlineSyncFrame=doc.defaultView.requestAnimationFrame(()=>{
        outlineSyncFrame=null;
        syncOutline();
      });
    };
    const nativeOutlineObserver=new doc.defaultView.MutationObserver(queueOutlineSync);
    syncOutline();
    this.register(()=>{
      nativeOutlineObserver.disconnect();

      if(outlineSyncFrame!==null)doc.defaultView.cancelAnimationFrame(outlineSyncFrame);
      restoreTitles(outlineRoot);
    });
    const themeObserver=new doc.defaultView.MutationObserver(syncOutline);
    themeObserver.observe(doc.body,{attributes:true,attributeFilter:['class','style']});
    this.register(()=>themeObserver.disconnect());
    for(const event of ['layout-change','file-open','css-change'])
      this.registerEvent(ws.on(event,syncOutline));
  }
  onunload() {
    this.disposed = true;
    document.querySelectorAll('.ed-heading-number:not(.ed-editor-number)').forEach(e => e.remove());
  }
};
module.exports.labels = labels;
module.exports.parseHeadings = parseHeadings;
module.exports.parseText = parseText;
module.exports.displayLabels = displayLabels;
module.exports.annotateHeadings = annotateHeadings;
module.exports.verifiedNativeHeadings = verifiedNativeHeadings;

module.exports.numberSettings = numberSettings;
