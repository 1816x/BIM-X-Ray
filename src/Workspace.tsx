import {useEffect,useRef,useState} from 'react'
import {Box,Boxes,Building2,MapPin,Layers,ChevronRight,PanelLeft,PanelRight,Search,BrickWall,DoorOpen,Square,Columns2,Component,X,Scan,EyeOff,Eye,Ghost,Focus} from 'lucide-react'
import {Viewer} from './Viewer'
import type {Item,Model} from './parse'
function icon(i:Item){return ({IfcWall:BrickWall,IfcSlab:Layers,IfcDoor:DoorOpen,IfcColumn:Columns2,IfcWindow:Square} as Record<string,typeof Box>)[i.cls]||Box}
function Tree({items,selected,pick,level=0}:{items:Item[];selected?:Item;pick:(i:Item)=>void;level?:number}){
const groups=Map.groupBy(items,i=>i.path[level])
return [...groups].map(([label,list])=>label===undefined?list.map(i=>{
const Icon=icon(i)
return <button key={i.guid} className={'leaf '+(selected===i?'active':'')} onClick={()=>pick(i)} title={i.name+' #'+i.id}><Icon/><span>{i.name}</span></button>
}):<Branch key={label} {...{label,list,level,selected,pick}}/>)
}
function Branch({label,list,level,selected,pick}:{label:string;list:Item[];level:number;selected?:Item;pick:(i:Item)=>void}){
const [open,toggle]=useState(level<3)
const Icon=[Boxes,MapPin,Building2,Layers][level]||Box
useEffect(()=>{if(selected&&list.includes(selected))toggle(true)},[selected])
return <div><button className="branch" onClick={()=>toggle(!open)} aria-expanded={open}><ChevronRight className={open?'down':''}/><Icon/><span>{label}</span><small>{list.length}</small></button>
{open&&<div className="indent"><Tree items={list} level={level+1} {...{selected,pick}}/></div>}</div>
}
export function Details({item:i}:{item:Item}){
return <><h4>Element details</h4>{Object.entries({'GlobalId':i.guid,'IFC class':i.cls,'Type':i.type||'—',Storey:i.storey,Material:i.material||'—',Location:i.path.join(' / ')}).map(([k,v])=><div className="pair" key={k}><span>{k}</span><b>{v}</b></div>)}
{[...Map.groupBy(Object.entries(i.props),([k])=>k.slice(0,k.lastIndexOf('.')))].map(([set,rows])=><section key={set}><h4>{set}</h4>{rows.map(([k,v])=><div key={k} className="pair"><span>{k.split('.').pop()}</span><b>{v}</b></div>)}</section>)}</>
}
export function Workspace({model}:{model:Model}){
const items=model.items
const [selected,select]=useState<Item>(),[focus,setFocus]=useState<Item>()
const [query,search]=useState(''),[storey,floor]=useState(''),[cls,kind]=useState('')
const [left,L]=useState(innerWidth>760),[right,R]=useState(innerWidth>1020)
const tree=useRef<HTMLDivElement>(null)
const [hidden,hide]=useState<Item[]>([]),[only,isolate]=useState<Item>(),[ghost,fade]=useState(false)
function reset(){hide([]);isolate(undefined);fade(false);search('');floor('');kind('')}
useEffect(()=>{function key(e:KeyboardEvent){if(e.target instanceof HTMLInputElement||e.ctrlKey||e.metaKey)return
if(e.key==='Escape')reset()
if(e.key==='i')isolate(selected)
if(e.key==='h'&&selected)hide([...hidden,selected])
if(e.key==='g')fade(!ghost)}
window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)})
const visible=items.filter(i=>!hidden.includes(i)&&(!only||i===only)).filter(i=>(!storey||i.storey===storey)&&(!cls||i.cls===cls)&&[i.name,i.guid,i.cls,i.material,i.type,...Object.values(i.props)].join(' ').toLowerCase().includes(query.toLowerCase()))
function pick(i?:Item){select(i);if(i){R(true);if(innerWidth<=760)L(false)}}
useEffect(()=>{requestAnimationFrame(()=>tree.current?.querySelector('.active')?.scrollIntoView({block:'nearest'}))},[selected,left])
function filter(field:'storey'|'cls',value:string,set:(x:string)=>void,label:string){
return <select aria-label={label} value={value} onChange={e=>set(e.target.value)}><option value="">{label}</option>{[...new Set(items.map(i=>i[field]))].sort().map(x=><option key={x}>{x}</option>)}</select>
}
return <><div className="work">
{left?<nav><h2>Model explorer<button title="Collapse explorer" onClick={()=>L(false)}><PanelLeft/></button></h2>
<div className="search"><Search/><input placeholder="Search elements…" value={query} onChange={e=>search(e.target.value)}/></div>
<div className="filters">{filter('storey',storey,floor,'All storeys')}{filter('cls',cls,kind,'All classes')}</div>
<div className="scroll tree" ref={tree}><Tree items={visible} selected={selected} pick={pick}/>{!visible.length&&<p>No matching elements</p>}</div></nav>:<button className="opener" title="Model explorer" onClick={()=>L(true)}><PanelLeft/></button>}
<Viewer unit={model.length} {...{ghost,items,visible,selected,select:pick,focus}}/>
{right?<article><h2>Inspector<button title="Close inspector" onClick={()=>R(false)}><X/></button></h2>
<div className="scroll">{selected?<><div className="identity"><Component/><div><strong>{selected.name}</strong><small>{selected.cls} · #{selected.id}</small></div><button title="Focus" onClick={()=>setFocus(selected)}><Scan/></button></div>
<div className="actions"><button title="Isolate (I)" onClick={()=>isolate(selected)}><Focus/>Isolate</button><button title="Hide (H)" onClick={()=>hide([...hidden,selected])}><EyeOff/>Hide</button><button className={ghost?'active':''} title="Ghost (G)" onClick={()=>fade(!ghost)}><Ghost/>Ghost</button></div><Details item={selected}/></>:<p>Choose an element in the model or tree to inspect it.</p>}</div>
</article>:<button className="opener end" title="Inspector" onClick={()=>R(true)}><PanelRight/></button>}
</div><footer><button title="Show all (Esc)" onClick={reset}><Eye/>Show all</button>{model.schema} · {model.length?.label||'Unknown units'} · {visible.length} elements {model.warnings.length>0&&<details><summary>{model.warnings.length} warnings</summary><aside>{model.warnings.join(' · ')}</aside></details>}</footer></>
}
