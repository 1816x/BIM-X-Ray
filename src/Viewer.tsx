import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {useEffect,useRef,useState} from 'react'
import {Ruler,Slice,Hand,Scan,MousePointer2,Rotate3D} from 'lucide-react'
import type {Item} from './parse'
import {distance,snap} from './measure'
const directions={Isometric:[.72,.69,1],Top:[0,1,.00001],Front:[0,0,1],Right:[1,0,0],Left:[-1,0,0],Back:[0,0,-1]}
function setup(el:HTMLDivElement,items:Item[]){
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
const canvas=renderer.domElement
el.append(canvas)
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const scene=new T.Scene(),camera=new T.OrthographicCamera(),controls=new OrbitControls(camera,canvas)
scene.add(new T.HemisphereLight(0xffffff,0xb9c2d5,1.84))
const sun=new T.DirectionalLight(0xfffcf5,2.1)
sun.position.set(-5,10,4);scene.add(sun)
const bounds=new T.Box3()
for(const item of items)for(let i=0;i<item.xyz.length;i+=3)bounds.expandByPoint(new T.Vector3().fromArray(item.xyz,i))
const center=bounds.getCenter(new T.Vector3())
const objects=items.filter(i=>i.indices.length).map(item=>{
const g=new T.BufferGeometry()
const local=item.xyz.slice()
for(let i=0;i<local.length;i+=3){local[i]-=center.x;local[i+1]-=center.y;local[i+2]-=center.z}
g.setAttribute('position',new T.Float32BufferAttribute(local,3));g.setIndex(new T.BufferAttribute(item.indices,1))
g.computeVertexNormals()
const mesh=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}))
const edge=new T.LineSegments(new T.EdgesGeometry(g,25),new T.LineBasicMaterial({transparent:true,opacity:.55,color:0x526177}))
mesh.add(edge);scene.add(mesh)
const color=({IfcWindow:0xa5bfd4,IfcMember:0x606f83,IfcDoor:0x94a5ba,IfcSlab:0xe1e6ed} as Record<string,number>)[item.cls]||0xdce2ea
mesh.material.color.set(color)
return {mesh,edge,item,color}
})
const span=bounds.getSize(new T.Vector3()).length()||1
camera.near=span*.001;camera.far=span*100
function render(){renderer.render(scene,camera)}
function fit(dir?:number[],box=bounds.clone().translate(center.clone().negate())){
const look=dir?new T.Vector3().fromArray(dir):camera.position.clone().sub(controls.target)
box.getCenter(controls.target);camera.position.copy(controls.target).addScaledVector(look.normalize(),span*3)
camera.lookAt(controls.target);camera.updateMatrixWorld()
const size=box.applyMatrix4(camera.matrixWorldInverse).getSize(new T.Vector3())
camera.zoom=.89*Math.min((camera.right-camera.left)/size.x,2/size.y)
camera.updateProjectionMatrix();controls.update();render()
}
function resize(){
const w=el.clientWidth,h=el.clientHeight
if(!h||!w)return
renderer.setSize(w,h)
camera.left=-w/h;camera.right=w/h;camera.top=1;camera.bottom=-1
fit(camera.position.length()?undefined:directions.Isometric)
}
resize()
const observer=new ResizeObserver(resize);observer.observe(el)
controls.addEventListener('change',render)
const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x064aff,depthTest:false,transparent:true}))
const dots=new T.Points(line.geometry,new T.PointsMaterial({size:9,sizeAttenuation:false,color:0x064aff,depthTest:false,transparent:true}))
line.renderOrder=dots.renderOrder=100;scene.add(line,dots)
function measure(points:T.Vector3[]){
line.geometry.dispose();line.geometry=dots.geometry=new T.BufferGeometry().setFromPoints(points)
render()
}
const ray=new T.Raycaster()
function hit(x:number,y:number){
 const rect=canvas.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height),camera)
 const hit=ray.intersectObjects(objects.filter(o=>o.mesh.visible).map(o=>o.mesh),false).find(h=>renderer.clippingPlanes.every(p=>p.distanceToPoint(h.point)>=0))
 if(!hit?.face)return
const vertices=[hit.face.a,hit.face.b,hit.face.c].map(i=>new T.Vector3().fromBufferAttribute((hit.object as T.Mesh).geometry.attributes.position,i)).filter(v=>renderer.clippingPlanes.every(p=>p.distanceToPoint(v)>=0))
return {item:objects.find(o=>o.mesh===hit.object)?.item,point:vertices.length?snap(hit.point,vertices):undefined}
}
return {measure,renderer,bounds,hit,center,controls,fit,render,objects,dispose(){
observer.disconnect();controls.dispose()
for(const {mesh,edge} of objects){mesh.geometry.dispose();mesh.material.dispose();edge.geometry.dispose();edge.material.dispose()}
line.geometry.dispose();line.material.dispose();dots.material.dispose();renderer.dispose();canvas.remove()
}}
}
export function Viewer({ghost,unit,items,visible,selected,select,focus}:{ghost:boolean;unit?:{label:string;scale?:number};items:Item[];visible:Item[];selected?:Item;select:(i?:Item)=>void;focus?:Item}){
const el=useRef<HTMLDivElement>(null),view=useRef<ReturnType<typeof setup>|null>(null)
const [mode,setMode]=useState('Select'),[error,setError]=useState('')
useEffect(()=>{try{view.current=setup(el.current!,items)}catch(e){setError('Cannot render model. Check WebGL 2 support. '+e)}
return ()=>view.current?.dispose()},[items])
useEffect(()=>{if(view.current)view.current.controls.mouseButtons.LEFT=mode==='Pan'?T.MOUSE.PAN:T.MOUSE.ROTATE},[mode,items])
const [cut,section]=useState(false),[height,slide]=useState(60),[points,mark]=useState<T.Vector3[]>([])
useEffect(()=>{view.current?.measure(points)},[points])
useEffect(()=>{function key(e:KeyboardEvent){if(e.target instanceof HTMLInputElement)return
if(e.key==='f')view.current?.fit()
if(e.key==='Escape'){setMode('Select');section(false);mark([])}
}
window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)},[])
const start=useRef([0,0])
useEffect(()=>{const v=view.current;if(!v)return
const set=new Set(visible)
for(const {mesh,item,edge,color} of v.objects){
mesh.visible=set.has(item)
const dim=ghost&&!!selected&&item!==selected
mesh.material.transparent=dim;mesh.material.opacity=dim?.095:1;mesh.material.depthWrite=!dim
edge.material.opacity=dim?.09:.55
mesh.material.color.set(item===selected?0x448aff:color)
edge.material.color.set(item===selected?0x054bda:0x526177)
}
v.renderer.clippingPlanes=cut?[new T.Plane(new T.Vector3(0,-1,0),v.bounds.getSize(new T.Vector3()).y*(height/100-.5))]:[]
v.render()},[visible,items,selected,ghost,cut,height])
useEffect(()=>{const v=view.current,o=v?.objects.find(o=>o.item===focus)
if(v&&o){const box=new T.Box3().setFromObject(o.mesh);v.fit(undefined,box.expandByScalar(box.getSize(new T.Vector3()).length()*.25))}},[focus])
return <main><div className="scene" ref={el} onPointerDown={e=>start.current=[e.clientX,e.clientY]} onClick={e=>{if(Math.hypot(start.current[0]-e.clientX,start.current[1]-e.clientY)<5){const hit=view.current?.hit(e.clientX,e.clientY);if(mode==='Select')select(hit?.item)
if(mode==='Measure'&&hit?.point)mark(points.length===1?[...points,hit.point]:[hit.point])}}}/>{error&&<p role="alert">{error}</p>}
<div className="toolbar">
{[['Select',MousePointer2],['Pan',Hand],['Orbit',Rotate3D],['Fit',Scan],['Section',Slice],['Measure',Ruler]].map(([name,Icon])=><button key={String(name)} title={String(name)} className={(name==='Section'?cut:mode===name)?'active':''} disabled={name==='Measure'&&!unit?.scale} onClick={()=>{if(name==='Fit')return view.current?.fit()
if(name==='Section')return section(!cut)
mark([]);setMode(name===mode?'Select':String(name))}}><Icon/></button>)}
<select aria-label="Standard view" value="" onChange={e=>view.current?.fit(directions[e.target.value as keyof typeof directions])}><option disabled value="">Views</option>{Object.keys(directions).map(d=><option key={d}>{d}</option>)}</select></div>
{(cut||mode==='Measure')&&<div className="toolbox">{cut&&<><select aria-label="Section storey" value="" onChange={e=>{
const v=view.current!
const box=new T.Box3()
for(const o of v.objects)if(o.item.storey===e.target.value)box.expandByObject(o.mesh)
if(!box.isEmpty())slide(50+100*box.getCenter(new T.Vector3()).y/v.bounds.getSize(new T.Vector3()).y)
}}><option disabled value="">Section</option>{[...new Set(items.map(i=>i.storey))].sort().map(s=><option key={s}>{s}</option>)}</select><input aria-label="Section height" type="range" value={height} onChange={e=>slide(+e.target.value)}/></>}
{mode==='Measure'&&(points.length===2?distance(points[0],points[1],unit!.scale!).toFixed(2)+' '+unit!.label:'Pick '+(points.length?'second':'first')+' vertex')}</div>}</main>
}
