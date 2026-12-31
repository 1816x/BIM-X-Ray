import {createRoot} from 'react-dom/client'
import {useRef,useState,useEffect} from 'react'
import type {Model} from './parse'
import {Workspace} from './Workspace'
import './style.css'
async function sample(version:string){
const name='Atlas_'+version+'.ifc'
const res=await fetch('/'+name)
if(!res.ok)throw Error('Sample unavailable')
return new File([await res.blob()],name)
}
function read(file:File,signal:AbortSignal,onProgress:(n:number)=>void):Promise<Model>{
return new Promise((resolve,reject)=>{
signal.throwIfAborted()
const worker=new Worker(new URL('./parser.worker.ts',import.meta.url),{type:'module'})
function end(){worker.terminate();signal.removeEventListener('abort',cancel)}
function cancel(){end();reject(Error('Cancelled'))}
signal.addEventListener('abort',cancel)
worker.onmessage=({data})=>{
if(data.progress!==undefined)return onProgress(data.progress)
end()
if(data.error)reject(Error(data.error))
else resolve(data.model)
}
worker.onerror=e=>{end();reject(Error(e.message||'IFC worker failed. Check the file and available memory.'))}
worker.postMessage(file)
})
}
function App(){
const [model,setModel]=useState<Model>(),[error,setError]=useState(''),[progress,setProgress]=useState('')
const task=useRef<AbortController|null>(null)
async function load(file:File|Promise<File>){
task.current?.abort();const control=task.current=new AbortController()
setError('');setProgress('Opening…')
try{const f=await file;const result=await read(f,control.signal,n=>setProgress(f.name+' '+n+'%'))
setModel(result)
}catch(e){if(!control.signal.aborted)setError(String(e))}
finally{if(task.current===control)setProgress('')}
}
useEffect(()=>{void load(sample('A'))},[])
return <div id="app" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(e.dataTransfer.files.length)void load(e.dataTransfer.files[0])}}>
<header>BIM X-Ray {model?.name}<label>Open IFC<input type="file" accept=".ifc" onChange={e=>{if(e.target.files?.length)void load(e.target.files[0]);e.target.value=''}}/></label>
<button onClick={()=>load(sample('A'))}>Sample</button><button onClick={()=>setModel(undefined)}>Close</button></header>
{model?<Workspace key={model.hash} model={model}/>:<main>Drop IFC here</main>}
{progress&&<aside>{progress}<button onClick={()=>task.current?.abort()}>Cancel</button></aside>}
{error&&<aside role="alert">{error}<button onClick={()=>setError('')}>Dismiss</button></aside>}
</div>}
createRoot(document.getElementById('root')!).render(<App/>)
