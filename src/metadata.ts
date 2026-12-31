import type {IfcAPI} from 'web-ifc'
// Dynamic STEP attributes are confined to this adapter.
type Ref={value:number}
type Unit={label:string;scale?:number}
export function si(name:string,prefix=''):Unit{
const prefixes:Record<string,[string,number]>={MILLI:['m',.001],CENTI:['c',.01],DECI:['d',.1],KILO:['k',1000],MICRO:['µ',.000001], '':['',1]}
const p=prefixes[prefix]
if(p&&name.endsWith('METRE'))return {label:p[0]+'m'+(name.startsWith('SQUARE')?'²':name.startsWith('CUBIC')?'³':''),scale:p[1]}
return {label:prefix+name}
}
export type Meta={path:string[];storey:string;type:string;material:string;props:Record<string,string>}
export function metadata(api:IfcAPI,mid:number,warnings:Set<string>){
const get=(r?:Ref)=>r?.value?api.GetLine(mid,r.value):undefined
function lines(cls:string){
const ids=api.GetLineIDsWithType(mid,api.GetTypeCodeFromName(cls))
return Array.from({length:ids.size()},(_,i)=>api.GetLine(mid,ids.get(i)))
}
const project=lines('IFCPROJECT')[0]
const units=new Map<string,Unit>()
function unit(r:Ref,depth=0):Unit{
const u=get(r)
if(!u||depth>8)return {label:'unknown unit'}
if(u.ConversionFactor){
 const factor=get(u.ConversionFactor),base=unit(factor.UnitComponent,depth+1)
 return {label:u.Name.value,scale:base.scale&&base.scale*factor.ValueComponent.value}
}
return si(u.Name?.value||u.UserDefinedType?.value||'unknown unit',u.Prefix?.value)
}
for(const ref of get(project?.UnitsInContext)?.Units||[])units.set(get(ref).UnitType.value,unit(ref))
const length=units.get('LENGTHUNIT')
if(!length?.scale)warnings.add('Unknown length unit. Measurements unavailable.')
const parents=new Map<number,number>(),sets=new Map<number,Ref[]>(),mats=new Map<number,Ref[]>(),types=new Map<number,Ref>()
for(const r of [...lines('IFCRELAGGREGATES'),...lines('IFCRELCONTAINEDINSPATIALSTRUCTURE')])
for(const obj of r.RelatedObjects||r.RelatedElements)parents.set(obj.value,(r.RelatingObject||r.RelatingStructure).value)
for(const [cls,field,index] of [['IFCRELDEFINESBYPROPERTIES','RelatingPropertyDefinition',sets],['IFCRELASSOCIATESMATERIAL','RelatingMaterial',mats]] as const)
for(const r of lines(cls))for(const obj of r.RelatedObjects)index.set(obj.value,[...index.get(obj.value)||[],...[r[field]].flat()])
for(const r of lines('IFCRELDEFINESBYTYPE'))for(const obj of r.RelatedObjects)types.set(obj.value,r.RelatingType)
function material(ref:Ref,depth=0):string{
 if(depth>12)return '?'
 const m=get(ref)
 const children=m.Materials||m.MaterialLayers||m.MaterialConstituents||m.MaterialProfiles||m.ForLayerSet||m.ForProfileSet||m.Material
 return [m.Name?.value||m.LayerSetName?.value,children&&[children].flat().map(c=>material(c,depth+1)).join(' / '),m.LayerThickness&&m.LayerThickness.value+' '+(length?.label||'?')].filter(Boolean).join(' ')
}
function describe(id:number):Meta{
const e=api.GetLine(mid,id),t=get(types.get(id)),path:string[]=[]
let storey='Unassigned'
for(let k=parents.get(id);k;k=parents.get(k)){
 if(path.length>64)throw Error('Cyclic or excessively deep hierarchy')
 const node=api.GetLine(mid,k),cls=api.GetNameFromTypeCode(node.type),label=String(node.Name?.value||cls+' #'+k)
 path.unshift(label)
 if(cls==='IfcBuildingStorey')storey=label
}
if(!path.length)path.push('Unassigned')
const props:Record<string,string>={}
function visit(ref:Ref,key:string,depth=0){
 if(depth>12)throw Error('Invalid property nesting')
 const p=get(ref)
 const part=key+p.Name?.value
 const children=p.HasProperties||p.Quantities||p.HasQuantities
 if(children){for(const child of children)visit(child,part+'.',depth+1);return}
 const values=Object.keys(p).filter(k=>/(Value|Values)$/.test(k)&&p[k]!=null)
 if(!values.length){warnings.add('No readable value: '+part);return}
 for(const k of values){
 const label=part+(values.length>1?' '+k:'')
 props[label]=[p[k]].flat().map(v=>{
 const kind=v.name?.replace(/^IFC(POSITIVE|NONNEGATIVE)?/,'').replace(/MEASURE$/,'UNIT')
 const u=p.Unit?unit(p.Unit):units.get(kind)
 return String(v.value)+(u?' '+u.label:'')
 }).join(', ')
 }
}
for(const ref of t?.HasPropertySets||[])visit(ref,'Type.')
for(const ref of sets.get(id)||[])visit(ref,'')
return {path,storey,props,type:t?.Name?.value||e.ObjectType?.value||e.PredefinedType?.value||'',material:(mats.get(id)||mats.get(t?.expressID)||[]).map(r=>material(r)).join(', ')}
}
return {length,describe}
}
